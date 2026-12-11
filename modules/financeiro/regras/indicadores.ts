/**
 * Indicadores do topo do ERP (N-18). Antes vinham dos campos do contrato
 * (aluguel de toda locacao ativa, comissao so de contrato aguardando assinatura)
 * e mostravam numero errado. Agora vem do livro-razao e das comissoes.
 */

/** Primeiro dia do mes e primeiro dia do mes seguinte (AAAA-MM-DD) de uma data AAAA-MM-DD. */
export function intervaloDoMes(dia: string): { inicio: string; fim: string } {
  const [a, m] = dia.split('-').map(Number)
  const proxA = m === 12 ? a + 1 : a
  const proxM = m === 12 ? 1 : m + 1
  const p = (n: number) => String(n).padStart(2, '0')
  return { inicio: `${a}-${p(m)}-01`, fim: `${proxA}-${p(proxM)}-01` }
}

/** Soma das entradas realizadas (valor positivo). */
export function somarEntradas(linhas: { valor: number | string | null }[]): number {
  return linhas.reduce((s, l) => s + (Number(l.valor) || 0), 0)
}

const PENDENTE = new Set(['prevista', 'conferida'])

/** Comissao ainda nao paga: prevista ou conferida (cancelada e paga ficam de fora). */
export function somarComissaoPendente(linhas: { status: string | null; valor_lado: number | string | null }[]): number {
  return linhas.filter((l) => PENDENTE.has(l.status || '')).reduce((s, l) => s + (Number(l.valor_lado) || 0), 0)
}
