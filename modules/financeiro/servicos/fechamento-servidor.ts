import type { SupabaseClient } from '@supabase/supabase-js'
import { acentuar } from '@/modules/core/equipe/regras/equipe'
import { fimDoMes, type ContaSaldo } from '../regras/razao'
import { periodosComparados, resumirGanhos, type LancamentoGanho, type ResumoGanhos } from '../regras/ganhos'
import { inicioDoFluxo, podeFecharMes, type Inadimplente, type LinhaCsv, type LinhaResumo, type MesFluxo } from '../regras/fechamento'
import { SemAcesso, saldosDasContas } from './razao-servidor'

/**
 * Leitura do Fechamento (Fase 4, Etapa 5). Tudo pelo cliente do usuario: as funcoes
 * financeiro_resumo/fluxo/inadimplencia conferem o papel (dono/gestor/financeiro) e a
 * RLS de fechamentos tambem. Nada aqui usa o cliente admin.
 */

export interface SaldoFechado { contaId: string; nome: string; saldo: number }
export interface EventoFechamento { acao: 'fechado' | 'reaberto'; em: string; motivo: string | null }

export interface DadosFechamento {
  mes: string
  hoje: string
  fechado: boolean
  fechadoEm: string | null
  saldosFechados: SaldoFechado[]
  historico: EventoFechamento[]
  saldosFim: ContaSaldo[]
  resumo: LinhaResumo[]
  fluxo: MesFluxo[]
  inadimplencia: Inadimplente[]
  /** Quanto a imobiliária ganhou: período escolhido x mesmo período do mês anterior (P2). */
  ganhos: { atual: ResumoGanhos; anterior: ResumoGanhos; ateDia: number | null }
  podeFechar: boolean
  podeReabrir: boolean
}

function erroDoBanco(error: { code?: string; message: string }): never {
  if (error.code === '42501') throw new SemAcesso(error.message)
  throw new Error(error.message)
}

async function papelAtivo(sb: SupabaseClient, userId: string): Promise<{ org: string; papel: string }> {
  const { data: m } = await sb.from('membros').select('org_id, papel').eq('usuario_id', userId).eq('status', 'ativo').maybeSingle()
  if (!m?.org_id || !['dono', 'gestor', 'financeiro'].includes(m.papel as string)) throw new SemAcesso('Sem acesso ao caixa.')
  return { org: m.org_id as string, papel: m.papel as string }
}

export async function dadosDoFechamento(sb: SupabaseClient, userId: string, mes: string, hoje: string): Promise<DadosFechamento> {
  const { org, papel } = await papelAtivo(sb, userId)
  const ate = fimDoMes(mes) < hoje ? fimDoMes(mes) : hoje
  const per = periodosComparados(mes, hoje)
  const [res, flu, ina, fec, saldosAte, lanc] = await Promise.all([
    sb.rpc('financeiro_resumo', { p_mes: `${mes}-01` }),
    sb.rpc('financeiro_fluxo', { p_inicio: `${inicioDoFluxo(mes)}-01`, p_meses: 6 }),
    sb.rpc('financeiro_inadimplencia'),
    sb.from('fechamentos').select('fechado, fechado_em, saldos, historico').eq('org_id', org).eq('competencia', `${mes}-01`).maybeSingle(),
    saldosDasContas(sb, ate),
    // Lançamentos realizados dos dois períodos (a RLS já limita à imobiliária de quem lê)
    sb.from('lancamentos').select('tipo, categoria, valor, realizado_em, estorno_de')
      .eq('org_id', org).eq('status', 'realizado')
      .gte('realizado_em', per.anterior.de).lte('realizado_em', per.atual.ate).limit(20000),
  ])
  if (lanc.error) throw new Error(lanc.error.message)
  const doPeriodo = (p: { de: string; ate: string }): LancamentoGanho[] => ((lanc.data || []) as Record<string, unknown>[])
    .map((r) => ({
      tipo: (r.tipo === 'saida' ? 'saida' : 'entrada') as 'entrada' | 'saida',
      categoria: r.categoria as string,
      valor: Number(r.valor),
      realizadoEm: String(r.realizado_em).slice(0, 10),
      estorno: r.estorno_de != null,
    }))
    .filter((x) => x.realizadoEm >= p.de && x.realizadoEm <= p.ate)
  const ganhos = { atual: resumirGanhos(doPeriodo(per.atual)), anterior: resumirGanhos(doPeriodo(per.anterior)), ateDia: per.ateDia }
  // financeiro_contas soma o saldo inicial de conta que so comeca depois: ela fica fora (como no fechamento)
  const saldosFim = saldosAte.filter((c) => c.saldoInicialEm <= ate)
  if (res.error) erroDoBanco(res.error)
  if (flu.error) erroDoBanco(flu.error)
  if (ina.error) erroDoBanco(ina.error)
  if (fec.error) throw new Error(fec.error.message)

  const resumo: LinhaResumo[] = ((res.data || []) as Record<string, unknown>[]).map((r) => ({
    tipo: r.tipo === 'saida' ? 'saida' : 'entrada',
    categoria: r.categoria as string,
    realizado: Number(r.realizado),
    emAberto: Number(r.em_aberto),
    qtd: Number(r.qtd),
  }))
  const fluxo: MesFluxo[] = ((flu.data || []) as Record<string, unknown>[]).map((r) => ({
    mes: String(r.mes).slice(0, 7),
    entradas: Number(r.entradas),
    saidas: Number(r.saidas),
    entradasPrevistas: Number(r.entradas_previstas),
    saidasPrevistas: Number(r.saidas_previstas),
  }))
  const inadimplencia: Inadimplente[] = ((ina.data || []) as Record<string, unknown>[]).map((r) => ({
    parcelaId: r.parcela_id as string,
    contratoId: r.contrato_id as string,
    tipo: r.tipo as string,
    cliente: (r.cliente as string) || 'Cliente',
    competencia: (r.competencia as string) || null,
    vencimento: r.vencimento as string,
    dias: Number(r.dias),
    valor: Number(r.valor),
    multa: Number(r.multa),
    juros: Number(r.juros),
    total: Number(r.total),
  }))
  const f = fec.data as { fechado: boolean; fechado_em: string | null; saldos: unknown; historico: unknown } | null
  const fechado = !!f?.fechado
  const saldosFechados: SaldoFechado[] = (Array.isArray(f?.saldos) ? f.saldos as Record<string, unknown>[] : [])
    .map((s) => ({ contaId: s.conta_id as string, nome: s.nome as string, saldo: Number(s.saldo) }))
  const historico: EventoFechamento[] = (Array.isArray(f?.historico) ? f.historico as Record<string, unknown>[] : [])
    .map((h) => ({ acao: h.acao === 'reaberto' ? 'reaberto' : 'fechado', em: h.em as string, motivo: (h.motivo as string) || null }))
  const escreve = papel === 'dono' || papel === 'financeiro'
  return {
    mes, hoje, fechado, fechadoEm: fechado ? f?.fechado_em ?? null : null, saldosFechados, historico, saldosFim,
    resumo, fluxo, inadimplencia, ganhos,
    podeFechar: escreve && !fechado && podeFecharMes(mes, hoje),
    podeReabrir: papel === 'dono' && fechado,
  }
}

/** Lancamentos realizados do mes (pelo realizado_em), para o CSV do contador. */
export async function linhasDoCsv(sb: SupabaseClient, userId: string, mes: string): Promise<LinhaCsv[]> {
  const { org } = await papelAtivo(sb, userId)
  const [{ data, error }, { data: contas }] = await Promise.all([
    sb.from('lancamentos')
      .select('realizado_em, tipo, categoria, descricao, valor, conta_id, estorno_de, created_at')
      .eq('org_id', org).eq('status', 'realizado')
      .gte('realizado_em', `${mes}-01`).lte('realizado_em', fimDoMes(mes))
      .order('realizado_em', { ascending: true }).order('created_at', { ascending: true })
      .limit(5000),
    sb.from('contas_financeiras').select('id, nome').eq('org_id', org),
  ])
  if (error) throw new Error(error.message)
  const nome = new Map((contas || []).map((c) => [c.id as string, c.nome as string]))
  return (data || []).map((l) => ({
    data: l.realizado_em as string,
    tipo: l.tipo === 'saida' ? 'saida' : 'entrada',
    categoria: l.categoria as string,
    // estorno: a descricao vem do banco sem acento ('lancado em dobro')
    descricao: l.estorno_de ? acentuar((l.descricao as string) || '') : ((l.descricao as string) || ''),
    valor: Number(l.valor),
    conta: nome.get(l.conta_id as string) || '',
    estorno: !!l.estorno_de,
  }))
}
