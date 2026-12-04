/**
 * ERP -> A pagar e receber (Fase 4, Etapa 4): regras puras da tela.
 * O que vence (previstos do razao + parcelas de venda em aberto), resumo do mes,
 * de onde veio cada previsto e as datas prontas de vencimento ("Dia 5", "Dia 10").
 */

export type TipoConta = 'entrada' | 'saida'

export interface ContaPrevista {
  id: string
  tipo: TipoConta
  categoria: string
  descricao: string
  valor: number
  vencimento: string
  origem: string | null
  /** serie "Todo mes" (lancamento_criar mensal) */
  grupoId: string | null
}

export interface ParcelaVendaTela {
  id: string
  contratoId: string
  cliente: string
  rotulo: string
  valor: number
  vencimento: string
}

/** Previsto que nao e manual se resolve na tela de origem (cobranca, repasse, despesa). */
export function origemDoPrevisto(origem: string | null): { aba: string; rotulo: string } | null {
  if (!origem || origem === 'manual') return null
  const base = origem.split(':')[0]
  if (base.startsWith('contrato_parcelas')) return { aba: 'Cobranças', rotulo: 'Cobrança de aluguel' }
  if (base === 'repasses') return { aba: 'Repasses', rotulo: 'Repasse ao proprietário' }
  if (base === 'despesas_proprietario') return { aba: 'Repasses', rotulo: 'Despesa do proprietário' }
  return { aba: 'Extrato', rotulo: 'Lançamento automático' }
}

export function estaAtrasado(vencimento: string, hoje: string): boolean {
  return vencimento < hoje
}

/** Rotulo da parcela de venda a partir do tipo da parcela. */
export function rotuloParcelaVenda(tipo: string, numero: number | null, total: number | null): string {
  if (tipo === 'entrada') return 'Entrada'
  if (tipo === 'balao') return 'Parcela intermediária'
  if (numero && total) return `Parcela ${numero}/${total}`
  if (numero) return `Parcela ${numero}`
  return 'Parcela'
}

export interface ResumoContas { aReceber: number; aPagar: number; atrasados: number; qtdAtrasados: number }

export function resumoContas(previstos: ContaPrevista[], parcelas: ParcelaVendaTela[], hoje: string): ResumoContas {
  let aReceber = 0, aPagar = 0, atrasados = 0, qtdAtrasados = 0
  for (const p of previstos) {
    if (p.tipo === 'entrada') aReceber += p.valor
    else aPagar += p.valor
    if (estaAtrasado(p.vencimento, hoje)) { atrasados += p.valor; qtdAtrasados++ }
  }
  for (const p of parcelas) {
    aReceber += p.valor
    if (estaAtrasado(p.vencimento, hoje)) { atrasados += p.valor; qtdAtrasados++ }
  }
  const r = (n: number) => Math.round(n * 100) / 100
  return { aReceber: r(aReceber), aPagar: r(aPagar), atrasados: r(atrasados), qtdAtrasados }
}

const iso = (a: number, m: number, d: number) => `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`

/** Proximo dia N do mes a partir de hoje (hoje conta): "Dia 5" em 12/03 -> 05/04. */
export function proximoDia(dia: number, hoje: string): string {
  const [a, m, d] = hoje.split('-').map(Number)
  if (d <= dia) return iso(a, m, dia)
  return m === 12 ? iso(a + 1, 1, dia) : iso(a, m + 1, dia)
}

export const OPCOES_VENCIMENTO = ['Hoje', 'Dia 5', 'Dia 10', 'Escolher'] as const
export type OpcaoVencimento = (typeof OPCOES_VENCIMENTO)[number]

export function dataDoVencimento(op: OpcaoVencimento, hoje: string, escolhida: string): string {
  if (op === 'Hoje') return hoje
  if (op === 'Dia 5') return proximoDia(5, hoje)
  if (op === 'Dia 10') return proximoDia(10, hoje)
  return escolhida
}

/** Lista unica ordenada por vencimento (atrasados primeiro, naturalmente). */
export type ItemConta =
  | { tipo: 'previsto'; vencimento: string; previsto: ContaPrevista }
  | { tipo: 'parcela'; vencimento: string; parcela: ParcelaVendaTela }

export function listaDeContas(previstos: ContaPrevista[], parcelas: ParcelaVendaTela[]): ItemConta[] {
  const itens: ItemConta[] = [
    ...previstos.map((p) => ({ tipo: 'previsto' as const, vencimento: p.vencimento, previsto: p })),
    ...parcelas.map((p) => ({ tipo: 'parcela' as const, vencimento: p.vencimento, parcela: p })),
  ]
  return itens.sort((a, b) => a.vencimento.localeCompare(b.vencimento))
}
