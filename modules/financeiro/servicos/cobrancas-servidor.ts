import type { SupabaseClient } from '@supabase/supabase-js'
import { fimDoMes } from '../regras/razao'
import type { CobrancaTela, StatusCobranca } from '../regras/cobrancas'

/**
 * Cobrancas de aluguel do mes, pelo cliente do usuario. A RLS decide o que aparece:
 * o corretor ve as dos seus contratos; dono, gestor e financeiro veem as da imobiliaria.
 * Receber, isentar e desfazer: so dono e financeiro (o banco confere de novo).
 */

export interface DadosCobrancas {
  mes: string
  cobrancas: CobrancaTela[]
  podeReceber: boolean
}

type Linha = Record<string, unknown> & {
  contrato?: (Record<string, unknown> & { imovel?: { titulo?: string } | null }) | null
}

const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v))

export async function dadosDasCobrancas(sb: SupabaseClient, userId: string, mes: string): Promise<DadosCobrancas> {
  const { data: m } = await sb.from('membros').select('papel').eq('usuario_id', userId).eq('status', 'ativo').maybeSingle()
  const { data, error } = await sb.from('contrato_parcelas')
    .select(`id, contrato_id, tipo, acordo_id, numero_parcela, total_parcelas, competencia, data_vencimento, valor, status, data_pagamento, valor_pago, valor_multa,
      valor_juros, valor_desconto, forma_recebimento, isencao_motivo,
      contrato:contratos(cliente_nome, cliente_whatsapp, multa_pct, juros_mes_pct, portal_token, imovel:imoveis(titulo))`)
    .in('tipo', ['aluguel', 'acordo'])
    .gte('competencia', `${mes}-01`).lte('competencia', fimDoMes(mes))
    .order('data_vencimento', { ascending: true })
    .limit(1000)
  if (error) throw new Error(error.message)
  const cobrancas: CobrancaTela[] = ((data || []) as unknown as Linha[]).map((p) => ({
    id: p.id as string,
    contratoId: p.contrato_id as string,
    tipo: p.tipo === 'acordo' ? 'acordo' : 'aluguel',
    acordoId: (p.acordo_id as string) || null,
    parcelaNumero: (p.numero_parcela as number) ?? null,
    totalParcelas: (p.total_parcelas as number) ?? null,
    competencia: p.competencia as string,
    vencimento: (p.data_vencimento as string) || null,
    valor: num(p.valor),
    status: p.status as StatusCobranca,
    dataPagamento: (p.data_pagamento as string) || null,
    valorPago: p.valor_pago === null || p.valor_pago === undefined ? null : num(p.valor_pago),
    multa: num(p.valor_multa),
    juros: num(p.valor_juros),
    desconto: num(p.valor_desconto),
    forma: (p.forma_recebimento as string) || null,
    isencaoMotivo: (p.isencao_motivo as string) || null,
    cliente: (p.contrato?.cliente_nome as string) || '—',
    whatsapp: (p.contrato?.cliente_whatsapp as string) || null,
    imovel: p.contrato?.imovel?.titulo || null,
    multaPct: p.contrato ? num(p.contrato.multa_pct) : 2,
    jurosMesPct: p.contrato ? num(p.contrato.juros_mes_pct) : 1,
    portalToken: (p.contrato?.portal_token as string) || null,
  }))
  // 0041: histórico dos lembretes (quantos, quando foi o último e se fui eu)
  const ids = cobrancas.map((c) => c.id)
  if (ids.length) {
    const { data: lembs } = await sb.from('cobranca_lembretes').select('parcela_id, enviado_em, enviado_por')
      .in('parcela_id', ids).order('enviado_em', { ascending: false }).limit(5000)
    const porParcela = new Map<string, { total: number; ultimoEm: string | null; porMim: boolean }>()
    for (const l of (lembs || []) as { parcela_id: string; enviado_em: string; enviado_por: string }[]) {
      const atual = porParcela.get(l.parcela_id)
      if (atual) atual.total += 1
      else porParcela.set(l.parcela_id, { total: 1, ultimoEm: l.enviado_em, porMim: l.enviado_por === userId })
    }
    for (const c of cobrancas) c.lembretes = porParcela.get(c.id) ?? { total: 0, ultimoEm: null, porMim: false }
    // 0042: último aviso automático da régua que saiu de fato
    const { data: autos } = await sb.from('regua_cobranca_envios').select('parcela_id, etapa, canal, criado_em')
      .in('parcela_id', ids).eq('status', 'enviada').order('criado_em', { ascending: false }).limit(5000)
    const ultimo = new Map<string, { etapa: string; em: string; canal: string | null }>()
    for (const a of (autos || []) as { parcela_id: string; etapa: string; canal: string | null; criado_em: string }[]) {
      if (!ultimo.has(a.parcela_id)) ultimo.set(a.parcela_id, { etapa: a.etapa, em: a.criado_em, canal: a.canal })
    }
    for (const c of cobrancas) c.automatico = ultimo.get(c.id) ?? null
  }
  return { mes, cobrancas, podeReceber: m?.papel === 'dono' || m?.papel === 'financeiro' }
}
