/**
 * Histórico do contrato (0046). Notas escritas no BID e registros importados da Superlógica.
 * Para o corretor, notas rápidas em botões; o texto livre é opcional.
 */

export const TAMANHO_MAXIMO_NOTA = 2000

export const NOTAS_RAPIDAS = [
  'Liguei para o inquilino',
  'Inquilino pediu 2ª via do boleto',
  'Inquilino avisou atraso no pagamento',
  'Proprietário avisado',
  'Visita ao imóvel',
  'Pedido de manutenção recebido',
] as const

export type OrigemHistorico = 'manual' | 'superlogica'

export interface RegistroHistorico {
  id: string
  ocorrido_em: string
  texto: string
  origem: OrigemHistorico
  autor: string | null
}

/** Junta a nota rápida e o complemento: "Visita ao imóvel — trocar chuveiro". */
export function montarNota(rapida: string | null, complemento: string): string {
  const extra = complemento.replace(/\s+/g, ' ').trim()
  if (rapida && extra) return `${rapida} — ${extra}`
  return rapida || extra
}

/** Erro para mostrar ao corretor, ou null se a nota pode ser gravada. */
export function validarNota(texto: string): string | null {
  const t = texto.trim()
  if (!t) return 'Escolha uma nota rápida ou escreva o que aconteceu.'
  if (t.length > TAMANHO_MAXIMO_NOTA) return `A nota pode ter até ${TAMANHO_MAXIMO_NOTA} caracteres.`
  return null
}

export function rotuloOrigem(origem: OrigemHistorico): string {
  return origem === 'superlogica' ? 'Importado da Superlógica' : 'BID'
}
