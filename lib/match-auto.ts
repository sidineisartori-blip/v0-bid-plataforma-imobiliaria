import type { clienteAdmin } from '@/lib/supabase/rota'
import { calcularMatch, LIMIAR_NOTIFICAR_CLIENTE, type ImovelMatch, type SolicitacaoMatch } from '@/lib/matching'
import { notificarWhatsApp } from '@/lib/whatsapp-envio'

type Admin = ReturnType<typeof clienteAdmin>

/**
 * Instant Match (PRD 4 / 5.3 / 5.4): cruza pedidos e imoveis novos com o
 * inventario ativo, grava os matches a partir de LIMIAR_GRAVAR, avisa os
 * corretores no app e, acima de 70%, avisa proprietario e solicitante por
 * WhatsApp (so quem deu consentimento e nao respondeu SAIR).
 *
 * Os dados pessoais continuam em sigilo: o aviso ao cliente fala do corretor
 * dele, nunca do cliente/proprietario do outro lado.
 */
export const LIMIAR_GRAVAR = 70

const ATIVO_IMOVEL = ['disponivel', 'ativo']

// Linhas cruas (select *) de imoveis/solicitacoes: tipa so o que este modulo le
type Linha = Record<string, unknown> & {
  id: string
  corretor_id: string
  cidade: string | null
  bairro?: string | null
  whatsapp_optin?: boolean | null
  cliente_nome?: string | null
  cliente_phone?: string | null
  prop_nome?: string | null
  prop_whatsapp?: string | null
}

interface Par { im: Linha; sol: Linha; score: number; detalhe: object }

export async function gerarMatchesAutomaticos(
  admin: Admin,
  alvo: { solicitacaoIds?: string[]; imovelIds?: string[] }
) {
  const solIds = alvo.solicitacaoIds || []
  const imIds = alvo.imovelIds || []
  if (!solIds.length && !imIds.length) return { criados: 0, avisos: 0 }

  const [{ data: imoveis }, { data: sols }] = await Promise.all([
    admin.from('imoveis').select('*').in('status', ATIVO_IMOVEL).eq('matching_ativo', true),
    admin.from('solicitacoes').select('*').eq('status', 'ativa'),
  ])
  const ims = (imoveis || []) as Linha[]
  const ss = (sols || []) as Linha[]

  const pares: Par[] = []
  const visto = new Set<string>()
  const cruzar = (im: Linha, sol: Linha) => {
    const k = `${im.id}:${sol.id}`
    if (visto.has(k) || !im.corretor_id || !sol.corretor_id) return
    visto.add(k)
    const { score, detalhe } = calcularMatch(im as unknown as ImovelMatch, sol as unknown as SolicitacaoMatch)
    if (score >= LIMIAR_GRAVAR) pares.push({ im, sol, score, detalhe })
  }
  for (const sol of ss.filter((s) => solIds.includes(s.id))) for (const im of ims) cruzar(im, sol)
  for (const im of ims.filter((i) => imIds.includes(i.id))) for (const sol of ss) cruzar(im, sol)
  if (!pares.length) return { criados: 0, avisos: 0 }

  // Nao recria match que ja existe (em qualquer status)
  const { data: existentes } = await admin
    .from('matches')
    .select('imovel_id, solicitacao_id')
    .in('imovel_id', [...new Set(pares.map((p) => p.im.id))])
  const ja = new Set((existentes || []).map((m) => `${m.imovel_id}:${m.solicitacao_id}`))
  const novos = pares.filter((p) => !ja.has(`${p.im.id}:${p.sol.id}`))
  if (!novos.length) return { criados: 0, avisos: 0 }

  const { data: inseridos } = await admin
    .from('matches')
    .insert(novos.map((p) => ({
      imovel_id: p.im.id,
      solicitacao_id: p.sol.id,
      score: p.score,
      score_detalhado: p.detalhe,
      tipo: p.im.corretor_id === p.sol.corretor_id ? 'interno' : 'externo',
      status: 'pendente',
    })))
    .select('id, imovel_id, solicitacao_id')
  const idDe = new Map((inseridos || []).map((m) => [`${m.imovel_id}:${m.solicitacao_id}`, m.id]))

  // Corretores no app (os dois lados; interno = um aviso so)
  const notifs = []
  for (const p of novos) {
    for (const cid of new Set([p.im.corretor_id, p.sol.corretor_id])) {
      notifs.push({
        corretor_id: cid,
        tipo: p.im.corretor_id === p.sol.corretor_id ? 'match_interno' : 'match_externo',
        titulo: `Novo match de ${p.score}%`,
        mensagem: cid === p.im.corretor_id
          ? `Seu imóvel "${p.im.titulo || p.im.tipo_imovel}" combina com um pedido em ${p.sol.cidade}.`
          : `Um imóvel em ${p.im.bairro || p.im.cidade || ''} combina com o pedido do seu cliente.`,
        imovel_id: p.im.id,
        solicitacao_id: p.sol.id,
        rota: '/matches',
        lida: false,
        metadata: { score: p.score, matchId: idDe.get(`${p.im.id}:${p.sol.id}`) },
      })
    }
  }
  if (notifs.length) await admin.from('notificacoes').insert(notifs)

  // PRD 5.4: WhatsApp ao proprietario e ao solicitante acima de 70%
  const corretores = new Map<string, string>()
  const { data: cors } = await admin.from('corretores').select('id, full_name')
    .in('id', [...new Set(novos.flatMap((p) => [p.im.corretor_id, p.sol.corretor_id]))])
  for (const c of cors || []) corretores.set(c.id, c.full_name || 'seu corretor')

  let avisos = 0
  const avisados = new Set<string>()
  for (const p of novos.filter((x) => x.score > LIMIAR_NOTIFICAR_CLIENTE).sort((a, b) => b.score - a.score)) {
    const matchId = idDe.get(`${p.im.id}:${p.sol.id}`) || null
    // Um aviso por pessoa por rodada (o melhor match), para nao inundar o cliente
    if (p.sol.whatsapp_optin && p.sol.cliente_phone && !avisados.has(`s:${p.sol.id}`)) {
      avisados.add(`s:${p.sol.id}`)
      const r = await notificarWhatsApp(admin, p.sol.cliente_phone, 'match_cliente',
        [primeiroNome(p.sol.cliente_nome), String(p.score), p.im.bairro || p.im.cidade || '', corretores.get(p.sol.corretor_id) || 'seu corretor'],
        { solicitacao_id: p.sol.id, imovel_id: p.im.id, match_id: matchId })
      if (r.ok) avisos++
    }
    if (p.im.whatsapp_optin && p.im.prop_whatsapp && !avisados.has(`i:${p.im.id}`)) {
      avisados.add(`i:${p.im.id}`)
      const r = await notificarWhatsApp(admin, p.im.prop_whatsapp, 'match_proprietario',
        [primeiroNome(p.im.prop_nome), p.im.bairro || p.im.cidade || '', String(p.score), corretores.get(p.im.corretor_id) || 'seu corretor'],
        { solicitacao_id: p.sol.id, imovel_id: p.im.id, match_id: matchId })
      if (r.ok) avisos++
    }
  }

  // match_count dos imoveis envolvidos
  for (const imId of new Set(novos.map((p) => p.im.id))) {
    const { count } = await admin.from('matches').select('id', { count: 'exact', head: true }).eq('imovel_id', imId)
    await admin.from('imoveis').update({ match_count: count ?? 0 }).eq('id', imId)
  }

  return { criados: inseridos?.length || 0, avisos }
}

function primeiroNome(nome: string | null | undefined) {
  return (nome || '').trim().split(/\s+/)[0] || 'tudo bem'
}
