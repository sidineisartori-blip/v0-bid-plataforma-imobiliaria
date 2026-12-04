import type { SupabaseClient } from '@supabase/supabase-js'
import { acentuar } from '@/modules/core/equipe/regras/equipe'
import { fimDoMes, fimDoMesAnterior, type ContaSaldo, type LancamentoRazao } from '../regras/razao'

/**
 * Leitura do livro-razao para o Extrato. Tudo pelo cliente do usuario: a funcao
 * financeiro_contas confere o papel (dono/gestor/financeiro) e a RLS da tabela
 * lancamentos tambem (razao_ler_so_gestao). Nada aqui usa o cliente admin.
 */

export class SemAcesso extends Error {}

interface LinhaConta {
  id: string; nome: string; tipo: string; principal: boolean; ativa: boolean
  saldo_inicial: number | string; saldo_inicial_em: string; saldo: number | string
}

function contaTela(c: LinhaConta): ContaSaldo {
  return {
    id: c.id, nome: c.nome, tipo: c.tipo === 'caixa' ? 'caixa' : 'banco', principal: !!c.principal, ativa: !!c.ativa,
    saldoInicial: Number(c.saldo_inicial), saldoInicialEm: c.saldo_inicial_em, saldo: Number(c.saldo),
  }
}

export async function saldosDasContas(sb: SupabaseClient, ate: string | null): Promise<ContaSaldo[]> {
  const { data, error } = await sb.rpc('financeiro_contas', ate ? { p_ate: ate } : {})
  if (error) {
    if (error.code === '42501') throw new SemAcesso(error.message)
    throw new Error(error.message)
  }
  return ((data || []) as LinhaConta[]).map(contaTela)
}

export interface DadosExtrato {
  mes: string
  contas: ContaSaldo[]
  contasAntes: ContaSaldo[]
  lancamentos: LancamentoRazao[]
  podeLancar: boolean
}

export async function dadosDoExtrato(sb: SupabaseClient, userId: string, mes: string): Promise<DadosExtrato> {
  const { data: m } = await sb.from('membros').select('org_id, papel').eq('usuario_id', userId).eq('status', 'ativo').maybeSingle()
  if (!m?.org_id) throw new SemAcesso('Sem imobiliária ativa.')
  // Saldos de hoje (cartoes) e do fim do mes anterior (saldo anterior do extrato).
  const contas = await saldosDasContas(sb, null)
  const contasAntes = await saldosDasContas(sb, fimDoMesAnterior(mes))
  const { data, error } = await sb.from('lancamentos')
    .select('id, tipo, categoria, descricao, valor, realizado_em, conta_id, estorno_de, estornado_em, origem_tabela, created_at')
    .eq('org_id', m.org_id as string).eq('status', 'realizado')
    .gte('realizado_em', `${mes}-01`).lte('realizado_em', fimDoMes(mes))
    .order('realizado_em', { ascending: true }).order('created_at', { ascending: true })
    .order('tipo', { ascending: true }) // mesmo instante (ex.: recebimento com taxa e repasse): entradas antes das saidas
    .limit(2000)
  if (error) throw new Error(error.message)
  const inicio = new Map(contas.map((c) => [c.id, c.saldoInicialEm]))
  // mesmo dia e mesmo instante: o que soma vem antes do que subtrai (estorno de entrada conta
  // como saida), para o saldo corrente nao ficar negativo no meio de uma operacao (ex.: desfazer pagamento)
  const efeito = (l: { tipo: unknown; estorno_de: unknown }) => (l.tipo === 'entrada' ? 1 : -1) * (l.estorno_de ? -1 : 1)
  const ordenados = [...(data || [])].sort((a, b) =>
    (a.realizado_em as string).localeCompare(b.realizado_em as string)
    || String(a.created_at).localeCompare(String(b.created_at))
    || efeito(b) - efeito(a))
  const lancamentos: LancamentoRazao[] = ordenados
    .filter((l) => !l.conta_id || !inicio.has(l.conta_id as string) || (l.realizado_em as string) >= (inicio.get(l.conta_id as string) as string))
    .map((l) => ({
      id: l.id as string,
      tipo: l.tipo === 'saida' ? 'saida' : 'entrada',
      categoria: l.categoria as string,
      // estorno: a descricao vem do banco sem acento ('lancado em dobro')
      descricao: l.origem_tabela === 'estorno' ? acentuar(l.descricao as string) : (l.descricao as string),
      valor: Number(l.valor),
      realizadoEm: l.realizado_em as string,
      contaId: (l.conta_id as string) || null,
      estornoDe: (l.estorno_de as string) || null,
      estornadoEm: (l.estornado_em as string) || null,
      origem: (l.origem_tabela as string) || null,
    }))
  return { mes, contas, contasAntes, lancamentos, podeLancar: m.papel === 'dono' || m.papel === 'financeiro' }
}
