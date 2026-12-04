/**
 * Comissoes (0028/0028b): regras puras usadas pelas telas e pelos avisos.
 * O calculo fica no banco (privado.comissao_recalcular); aqui so rotulos,
 * opcoes padronizadas e conferencias de entrada.
 */

export type Modelo = 'corretor_100' | 'corretor_50' | 'captador_vendedor' | 'personalizado'
export type StatusComissao = 'prevista' | 'conferida' | 'paga' | 'cancelada'
export type Papel = 'captador' | 'vendedor' | 'imobiliaria'
export type Acao = 'informar' | 'conferir' | 'pagar' | 'reabrir' | 'cancelar' | 'desfazer'

export interface Divisao { captador: number; vendedor: number; imobiliaria: number }

/** Modelos prontos (D2). "Personalizar" so aparece para o dono. */
export const MODELOS: { chave: Exclude<Modelo, 'personalizado'>; rotulo: string; divisao: Divisao; descricao: string }[] = [
  { chave: 'corretor_100', rotulo: 'Corretor 100%', divisao: { captador: 0, vendedor: 100, imobiliaria: 0 }, descricao: 'Quem fechou recebe tudo' },
  { chave: 'corretor_50', rotulo: 'Corretor 50% · Imobiliária 50%', divisao: { captador: 0, vendedor: 50, imobiliaria: 50 }, descricao: 'Metade para quem fechou' },
  { chave: 'captador_vendedor', rotulo: 'Captador 30% · Vendedor 40% · Imobiliária 30%', divisao: { captador: 30, vendedor: 40, imobiliaria: 30 }, descricao: 'Sem captador diferente, a parte dele vai para o vendedor' },
]

export const ROTULO_MODELO: Record<Modelo, string> = {
  corretor_100: 'Corretor 100%',
  corretor_50: 'Corretor 50% · Imobiliária 50%',
  captador_vendedor: 'Captador 30% · Vendedor 40% · Imobiliária 30%',
  personalizado: 'Personalizado',
}

export const ROTULO_STATUS: Record<StatusComissao, string> = {
  prevista: 'Prevista', conferida: 'Conferida', paga: 'Paga', cancelada: 'Cancelada',
}

/** Filtros da tela ERP -> Comissoes, na ordem do fluxo. */
export const FILTROS_STATUS: StatusComissao[] = ['prevista', 'conferida', 'paga', 'cancelada']

export const ROTULO_PAPEL: Record<Papel, string> = {
  captador: 'Captador', vendedor: 'Vendedor', imobiliaria: 'Imobiliária',
}

export const ROTULO_ORIGEM: Record<string, string> = {
  proposta: 'proposta aceita', contrato: 'contrato', anuncio: 'valor do anúncio', manual: 'valor digitado',
}

/** Percentuais de honorarios mais usados (botoes); "Outro" abre o campo. */
export const PERCENTUAIS_PADRAO = [5, 6, 8, 10] as const

export function ehModelo(v: unknown): v is Modelo {
  return v === 'corretor_100' || v === 'corretor_50' || v === 'captador_vendedor' || v === 'personalizado'
}

export function ehAcao(v: unknown): v is Acao {
  return v === 'informar' || v === 'conferir' || v === 'pagar' || v === 'reabrir' || v === 'cancelar' || v === 'desfazer'
}

/** Confere a divisao personalizada antes de mandar ao banco (o banco confere de novo). */
export function validarDivisao(d: Partial<Divisao>): string | null {
  const vals = [d.captador ?? 0, d.vendedor ?? 0, d.imobiliaria ?? 0]
  if (vals.some((v) => !Number.isFinite(v) || v < 0 || v > 100)) return 'Use percentuais entre 0 e 100.'
  if (!(d.vendedor && d.vendedor > 0)) return 'O vendedor precisa receber alguma parte.'
  const soma = Math.round(vals.reduce((a, b) => a + b, 0) * 100) / 100
  if (soma !== 100) return `Os percentuais somam ${soma.toLocaleString('pt-BR')}%: precisam somar 100%.`
  return null
}

/** "300.000,50" / "300000" / "R$ 1.234,5" -> numero; invalido -> null */
export function lerValor(txt: string): number | null {
  const limpo = txt.replace(/[^\d,.-]/g, '')
  if (!limpo) return null
  const normal = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo.replace(/\.(?=\d{3}(\D|$))/g, '')
  const n = Number(normal)
  if (!Number.isFinite(n) || n <= 0 || n > 1_000_000_000) return null
  return Math.round(n * 100) / 100
}

/** Percentual digitado ("6", "6,5") -> numero em (0, 100]; invalido -> null */
export function lerPercentual(txt: string): number | null {
  const n = Number(txt.replace('%', '').replace(',', '.').trim())
  if (!Number.isFinite(n) || n <= 0 || n > 100) return null
  return Math.round(n * 100) / 100
}

/** O que falta para a comissao poder ser conferida, em texto para o corretor. */
export function textoPendencia(p: string | null | undefined): string | null {
  if (p === 'valor') return 'Falta informar o valor do negócio'
  if (p === 'percentual') return 'Falta informar o percentual de honorários'
  return null
}

/**
 * Acoes que cada pessoa ve para uma comissao (o banco confere de novo).
 * Pagar e desfazer o pagamento mexem no caixa: so dono ou financeiro (0033).
 */
export function acoesPermitidas(status: StatusComissao, pendencia: string | null, gestao: boolean, financeiro = false): Acao[] {
  if (!gestao) return []
  if (status === 'prevista') return pendencia ? ['cancelar'] : ['conferir', 'cancelar']
  if (status === 'conferida') return financeiro ? ['pagar', 'reabrir', 'cancelar'] : ['reabrir', 'cancelar']
  if (status === 'paga') return financeiro ? ['desfazer'] : []
  return []
}

export const ROTULO_ACAO: Record<Acao, string> = {
  informar: 'Salvar', conferir: 'Conferir', pagar: 'Marcar como paga', reabrir: 'Reabrir', cancelar: 'Cancelar comissão', desfazer: 'Desfazer pagamento',
}

export function brl(v: number | null | undefined): string {
  if (v === null || v === undefined) return '—'
  return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
