/**
 * "Quanto a imobiliária ganhou" (benchmark Superlógica, P2). Separa o que é da imobiliária
 * (taxa de administração, honorários) do dinheiro de terceiros que só passa pela conta
 * (aluguel e encargos do proprietário, repasses). Regra D2: multa e juros são do proprietário.
 * Compara com o mês anterior no mesmo período (até o mesmo dia, se o mês ainda não acabou).
 */

export type Grupo = 'receita_propria' | 'despesa_propria' | 'entrada_terceiros' | 'saida_terceiros'

const DE_TERCEIROS_ENTRADA = new Set(['aluguel_recebido', 'multa_juros'])
const DE_TERCEIROS_SAIDA = new Set(['repasse_proprietario', 'despesa_proprietario'])

export function grupoDaCategoria(tipo: 'entrada' | 'saida', categoria: string): Grupo {
  if (tipo === 'entrada') return DE_TERCEIROS_ENTRADA.has(categoria) ? 'entrada_terceiros' : 'receita_propria'
  return DE_TERCEIROS_SAIDA.has(categoria) ? 'saida_terceiros' : 'despesa_propria'
}

export interface LancamentoGanho {
  tipo: 'entrada' | 'saida'
  categoria: string
  valor: number
  realizadoEm: string // AAAA-MM-DD
  estorno: boolean
}

export interface ResumoGanhos {
  receitaPropria: number
  despesaPropria: number
  resultado: number
  entradaTerceiros: number
  saidaTerceiros: number
  /** Receita própria por categoria (maior primeiro). */
  receitas: { categoria: string; valor: number }[]
}

const cent = (n: number) => Math.round(n * 100) / 100

export function resumirGanhos(ls: readonly LancamentoGanho[]): ResumoGanhos {
  const soma: Record<Grupo, number> = { receita_propria: 0, despesa_propria: 0, entrada_terceiros: 0, saida_terceiros: 0 }
  const porCat = new Map<string, number>()
  for (const l of ls) {
    const v = l.estorno ? -l.valor : l.valor // estorno anula o original (= financeiro_resumo)
    const g = grupoDaCategoria(l.tipo, l.categoria)
    soma[g] += v
    if (g === 'receita_propria') porCat.set(l.categoria, (porCat.get(l.categoria) || 0) + v)
  }
  return {
    receitaPropria: cent(soma.receita_propria),
    despesaPropria: cent(soma.despesa_propria),
    resultado: cent(soma.receita_propria - soma.despesa_propria),
    entradaTerceiros: cent(soma.entrada_terceiros),
    saidaTerceiros: cent(soma.saida_terceiros),
    receitas: [...porCat].map(([categoria, valor]) => ({ categoria, valor: cent(valor) }))
      .filter((r) => r.valor !== 0).sort((a, b) => b.valor - a.valor),
  }
}

const ultimoDia = (ano: number, mes1a12: number) => new Date(Date.UTC(ano, mes1a12, 0)).getUTCDate()
const pad = (n: number) => String(n).padStart(2, '0')

/**
 * Os dois períodos comparados. Mês em andamento: do dia 1 até hoje, contra o mês anterior
 * do dia 1 até o mesmo dia (ou o último dia, se o anterior for mais curto). Mês encerrado: inteiro.
 */
export function periodosComparados(mes: string, hoje: string): {
  atual: { de: string; ate: string }; anterior: { de: string; ate: string }; ateDia: number | null
} {
  const [a, m] = mes.split('-').map(Number)
  const [pa, pm] = m === 1 ? [a - 1, 12] : [a, m - 1]
  const emAndamento = hoje.slice(0, 7) === mes
  const dia = emAndamento ? Number(hoje.slice(8, 10)) : ultimoDia(a, m)
  const diaAnt = emAndamento ? Math.min(dia, ultimoDia(pa, pm)) : ultimoDia(pa, pm)
  return {
    atual: { de: `${mes}-01`, ate: `${mes}-${pad(dia)}` },
    anterior: { de: `${pa}-${pad(pm)}-01`, ate: `${pa}-${pad(pm)}-${pad(diaAnt)}` },
    ateDia: emAndamento ? dia : null,
  }
}

/** Variação em % (null se não há base para comparar). */
export function variacao(atual: number, anterior: number): number | null {
  if (!anterior) return null
  return Math.round(((atual - anterior) / Math.abs(anterior)) * 1000) / 10
}
