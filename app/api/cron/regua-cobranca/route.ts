import { NextRequest, NextResponse } from 'next/server'
import { cronAutorizado } from '@/lib/cron-auth'
import { sendEmail, emailCobrancaAluguel } from '@/lib/email'
import { notificarWhatsApp } from '@/lib/whatsapp-envio'
import { SITE_URL } from '@/lib/site-url'
import { clienteAdmin } from '@/shared/supabase/admin'
import { valorDoDia } from '@/modules/financeiro/regras/cobrancas'
import {
  DIAS_ETAPA, LIMITE_POR_EXECUCAO, agoraSP, avaliarCobranca, emHorarioComercial, ehModeloRegua, janelaDeVencimentos,
} from '@/modules/financeiro/regras/regua'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

type Contrato = {
  status: string; cliente_nome: string | null; cliente_whatsapp: string | null; cliente_email: string | null
  multa_pct: number | null; juros_mes_pct: number | null; portal_token: string | null
}
type Parcela = {
  id: string; created_at: string; data_vencimento: string; status: string; competencia: string; valor: number
  tipo: string; numero_parcela: number | null; total_parcelas: number | null
  contrato: Contrato | null
}

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const dataBR = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`

/**
 * Régua de cobrança (0042). O pg_cron chama uma vez por dia (seg–sáb, 10h de Brasília).
 * Só envia para imobiliárias que escolheram um modelo; cada etapa de cada cobrança sai
 * no máximo uma vez (a linha em regua_cobranca_envios é gravada ANTES do envio).
 * A resposta traz só contagens, nunca nomes ou telefones.
 */
export async function GET(req: NextRequest) {
  if (!cronAutorizado(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!emHorarioComercial()) return NextResponse.json({ pulado: 'fora_do_horario_comercial' })

  const admin = clienteAdmin()
  const { data: reguas, error } = await admin.from('regua_cobranca').select('org_id, modelo, organizacao:organizacoes(nome)')
  if (error) return NextResponse.json({ error: 'Falha ao ler a régua' }, { status: 500 })
  if (!reguas?.length) return NextResponse.json({ imobiliarias: 0, enviados: 0 })

  const hoje = agoraSP().dia
  const { de, ate } = janelaDeVencimentos(hoje)
  const cont = { imobiliarias: reguas.length, avaliadas: 0, enviados: 0, whatsapp: 0, email: 0, optout: 0, semContato: 0, erros: 0, jaEnviados: 0 }

  for (const r of reguas as unknown as { org_id: string; modelo: string; organizacao: { nome: string } | null }[]) {
    if (!ehModeloRegua(r.modelo)) continue
    if (cont.enviados + cont.erros >= LIMITE_POR_EXECUCAO) break
    const imobiliaria = r.organizacao?.nome || 'imobiliária'

    const { data: parcelas } = await admin.from('contrato_parcelas')
      .select('id, created_at, data_vencimento, status, competencia, valor, tipo, numero_parcela, total_parcelas, contrato:contratos(status, cliente_nome, cliente_whatsapp, cliente_email, multa_pct, juros_mes_pct, portal_token)')
      .eq('org_id', r.org_id).in('tipo', ['aluguel', 'acordo']).in('status', ['aberto', 'atrasado'])
      .gte('data_vencimento', de).lte('data_vencimento', ate)
      .limit(2000)

    for (const p of (parcelas || []) as unknown as Parcela[]) {
      if (cont.enviados + cont.erros >= LIMITE_POR_EXECUCAO) break
      cont.avaliadas++
      const c = p.contrato
      const av = avaliarCobranca(r.modelo, {
        parcelaId: p.id, criadaEm: p.created_at, vencimento: p.data_vencimento, status: p.status, contratoAtivo: c?.status === 'ativo',
      }, hoje)
      if (!av.etapa || !c) continue

      // Trava contra envio duplo: grava a etapa antes de enviar
      const { data: envio, error: errClaim } = await admin.from('regua_cobranca_envios')
        .insert({ parcela_id: p.id, etapa: av.etapa }).select('id').single()
      if (errClaim || !envio) { cont.jaEnviados++; continue }

      const atrasado = DIAS_ETAPA[av.etapa] > 0
      const dia = valorDoDia({
        valor: Number(p.valor), vencimento: p.data_vencimento,
        multaPct: Number(c.multa_pct ?? 2), jurosMesPct: Number(c.juros_mes_pct ?? 1),
      }, hoje)
      const nome = (c.cliente_nome || '').trim().split(/\s+/)[0] || 'cliente'
      const mes = `${p.competencia.slice(5, 7)}/${p.competencia.slice(0, 4)}`
      const link = c.portal_token ? `${SITE_URL}/portal/inquilino/${c.portal_token}` : null
      const linkTxt = link || 'responda esta mensagem'
      // 0043: parcela de acordo tem texto próprio ("parcela 2 de 3 do seu acordo")
      const acordo = p.tipo === 'acordo' ? `${p.numero_parcela ?? 1} de ${p.total_parcelas ?? 1}` : null

      let status: 'enviada' | 'erro' | 'sem_contato' | 'optout' = 'sem_contato'
      let canal: 'whatsapp' | 'email' | null = null
      let erro: string | null = null

      if (c.cliente_whatsapp) {
        const w = await notificarWhatsApp(admin, c.cliente_whatsapp,
          acordo ? (atrasado ? 'cobranca_acordo_atraso' : 'cobranca_acordo_lembrete') : atrasado ? 'cobranca_atraso' : 'cobranca_lembrete',
          atrasado
            ? [nome, imobiliaria, acordo ?? mes, dataBR(p.data_vencimento), brl(dia.total), linkTxt]
            : [nome, imobiliaria, acordo ?? mes, brl(Number(p.valor)), dataBR(p.data_vencimento), linkTxt])
        if (w.ok) { status = 'enviada'; canal = 'whatsapp' }
        else if (w.motivo === 'optout') status = 'optout'
        else { status = 'erro'; erro = String(w.motivo).slice(0, 300) }
      }
      // Sem WhatsApp (ou falhou, mas não por SAIR): tenta o e-mail
      if (status !== 'enviada' && status !== 'optout' && c.cliente_email) {
        const ok = await sendEmail({
          to: c.cliente_email,
          subject: acordo
            ? (atrasado ? `Parcela ${acordo} do acordo em aberto` : `Lembrete: parcela ${acordo} do acordo`)
            : atrasado ? `Aluguel de ${mes} em aberto` : `Lembrete: aluguel de ${mes}`,
          html: emailCobrancaAluguel({
            nome, imobiliaria, competencia: mes, vencimento: dataBR(p.data_vencimento),
            valorDoDia: brl(atrasado ? dia.total : Number(p.valor)), atrasado, link, parcelaAcordo: acordo,
          }),
        })
        if (ok) { status = 'enviada'; canal = 'email'; erro = null }
        else { status = 'erro'; erro = erro || 'e-mail recusado' }
      }

      await admin.from('regua_cobranca_envios').update({ status, canal, erro }).eq('id', envio.id)
      if (status === 'enviada') { cont.enviados++; if (canal === 'whatsapp') cont.whatsapp++; else cont.email++ }
      else if (status === 'optout') cont.optout++
      else if (status === 'sem_contato') cont.semContato++
      else cont.erros++
    }
  }

  return NextResponse.json(cont)
}
