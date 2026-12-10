/**
 * Fase 5, Etapa 5: regras puras de "Preco e mercado" e da previsao de caixa (sem IA).
 * Os numeros vem das funcoes mercado_comparaveis / mercado_demanda / financeiro_previsao (0037),
 * que so devolvem agregados e so com 5+ na amostra (D6).
 */

export const MINIMO_AMOSTRA = 5
export const PERIODOS_PREVISAO = ['30 dias', '60 dias', '90 dias'] as const
export type PeriodoPrevisao = (typeof PERIODOS_PREVISAO)[number]
export const diasDoPeriodo = (p: string): 30 | 60 | 90 => (p === '30 dias' ? 30 : p === '60 dias' ? 60 : 90)

export interface Comparaveis {
  nivel: 'bairro' | 'cidade_quartos' | 'cidade'
  quantidade: number
  mediana: number | null
  q1: number | null
  q3: number | null
  m2Mediana: number | null
  m2Quantidade: number
}

export interface Demanda {
  pedidos: number
  comValor: number
  valorMaxMediana: number | null
  valorMaxQ1: number | null
  valorMaxQ3: number | null
  cabemNoValor: number | null
}

const num = (v: unknown): number | null => (v === null || v === undefined || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null)

export function lerComparaveis(r: Record<string, unknown> | null | undefined): Comparaveis {
  const nivel = r?.nivel === 'bairro' || r?.nivel === 'cidade_quartos' ? r.nivel : 'cidade'
  const quantidade = num(r?.quantidade) ?? 0
  const suficiente = quantidade >= MINIMO_AMOSTRA
  return {
    nivel,
    quantidade,
    // defesa extra: com menos de 5 nunca mostra valor, mesmo que viesse
    mediana: suficiente ? num(r?.mediana) : null,
    q1: suficiente ? num(r?.q1) : null,
    q3: suficiente ? num(r?.q3) : null,
    m2Mediana: suficiente && (num(r?.m2_quantidade) ?? 0) >= MINIMO_AMOSTRA ? num(r?.m2_mediana) : null,
    m2Quantidade: num(r?.m2_quantidade) ?? 0,
  }
}

export function lerDemanda(r: Record<string, unknown> | null | undefined): Demanda {
  const comValor = num(r?.com_valor) ?? 0
  const suficiente = comValor >= MINIMO_AMOSTRA
  return {
    pedidos: num(r?.pedidos) ?? 0,
    comValor,
    valorMaxMediana: suficiente ? num(r?.valor_max_mediana) : null,
    valorMaxQ1: suficiente ? num(r?.valor_max_q1) : null,
    valorMaxQ3: suficiente ? num(r?.valor_max_q3) : null,
    cabemNoValor: suficiente ? num(r?.cabem_no_valor) : null,
  }
}

export const ROTULO_NIVEL: Record<Comparaveis['nivel'], string> = {
  bairro: 'no mesmo bairro, com quartos parecidos',
  cidade_quartos: 'na mesma cidade, com quartos parecidos',
  cidade: 'na mesma cidade',
}

export type Posicao = 'abaixo' | 'na_faixa' | 'acima'

/** Onde o valor pedido fica em relacao a faixa do meio (25% a 75%) dos parecidos. */
export function posicaoDoValor(valor: number | null | undefined, c: Comparaveis): Posicao | null {
  if (!valor || valor <= 0 || c.q1 === null || c.q3 === null) return null
  if (valor < c.q1) return 'abaixo'
  if (valor > c.q3) return 'acima'
  return 'na_faixa'
}

export const TEXTO_POSICAO: Record<Posicao, string> = {
  abaixo: 'O valor pedido está abaixo da faixa dos imóveis parecidos.',
  na_faixa: 'O valor pedido está dentro da faixa dos imóveis parecidos.',
  acima: 'O valor pedido está acima da faixa dos imóveis parecidos.',
}

// ---- previsao de caixa ------------------------------------------------------------------------

export interface SemanaPrevisao {
  semana: number
  inicio: string | null
  fim: string
  entradas: number
  saidas: number
  saldoProjetado: number
}

export function lerPrevisao(linhas: Record<string, unknown>[] | null | undefined): SemanaPrevisao[] {
  return (linhas || []).map((r) => ({
    semana: num(r.semana) ?? 0,
    inicio: (r.inicio as string | null) ?? null,
    fim: String(r.fim),
    entradas: num(r.entradas) ?? 0,
    saidas: num(r.saidas) ?? 0,
    saldoProjetado: num(r.saldo_projetado) ?? 0,
  })).sort((a, b) => a.semana - b.semana)
}

export interface ResumoPrevisao {
  saldoHoje: number
  entradas: number
  saidas: number
  saldoFinal: number
  menorSaldo: number
  /** primeira semana (>=1) em que o saldo projetado fica negativo */
  primeiraNegativa: SemanaPrevisao | null
  atrasadas: { entradas: number; saidas: number }
}

export function resumirPrevisao(semanas: SemanaPrevisao[]): ResumoPrevisao | null {
  if (semanas.length === 0) return null
  const zero = semanas.find((s) => s.semana === 0)
  const atrasadas = { entradas: zero?.entradas ?? 0, saidas: zero?.saidas ?? 0 }
  const primeira = semanas[0]
  const saldoHoje = primeira.saldoProjetado - (primeira.entradas - primeira.saidas)
  const entradas = semanas.reduce((s, x) => s + x.entradas, 0)
  const saidas = semanas.reduce((s, x) => s + x.saidas, 0)
  const ultimo = semanas[semanas.length - 1]
  return {
    saldoHoje,
    entradas,
    saidas,
    saldoFinal: ultimo.saldoProjetado,
    menorSaldo: Math.min(saldoHoje, ...semanas.map((s) => s.saldoProjetado)),
    primeiraNegativa: semanas.find((s) => s.semana >= 1 && s.saldoProjetado < 0) ?? null,
    atrasadas,
  }
}
