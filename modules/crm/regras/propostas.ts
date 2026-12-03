/**
 * Regras puras de propostas (Fase 2, Etapa 3). O banco garante as mesmas
 * regras no gatilho (privado.tg_proposta_validar); aqui elas servem para dar
 * mensagem clara antes de gravar e para montar a tela.
 */

export const STATUS_PROPOSTA = ['enviada', 'contraproposta', 'aceita', 'recusada', 'expirada', 'retirada'] as const
export type StatusProposta = (typeof STATUS_PROPOSTA)[number]
export type AutorProposta = 'cliente' | 'proprietario'

/** Respostas que o corretor registra (contraproposta e expirada vem de outro caminho). */
export const RESPOSTAS = ['aceita', 'recusada', 'retirada'] as const
export type RespostaProposta = (typeof RESPOSTAS)[number]

export const ROTULO_STATUS_PROPOSTA: Record<StatusProposta, string> = {
  enviada: 'Em aberto',
  contraproposta: 'Contraproposta feita',
  aceita: 'Aceita',
  recusada: 'Recusada',
  expirada: 'Expirada',
  retirada: 'Retirada',
}

export const FORMAS_PAGAMENTO = {
  a_vista: 'À vista',
  financiamento: 'Financiamento',
  fgts: 'FGTS',
  permuta: 'Permuta',
  consorcio: 'Consórcio',
  misto: 'Misto',
  outro: 'Outro',
} as const
export type FormaPagamento = keyof typeof FORMAS_PAGAMENTO

export const ROTULO_AUTOR: Record<AutorProposta, string> = { cliente: 'Cliente', proprietario: 'Proprietário' }

export interface NovaProposta {
  imovel_id?: string | null
  valor?: number | null
  autor?: string | null
  forma_pagamento?: string | null
  validade?: string | null // AAAA-MM-DD
  solicitacao_id?: string | null
  negociacao_id?: string | null
  proposta_anterior_id?: string | null
}

const VALOR_MAX = 999_999_999_999

/** Data de hoje (AAAA-MM-DD) no fuso de Sao Paulo. */
export function hojeSP(agora: Date = new Date()): string {
  return agora.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
}

/** Valida a proposta (ou contraproposta). Devolve a mensagem de erro ou null. */
export function validarNovaProposta(p: NovaProposta, agora: Date = new Date()): string | null {
  const contra = !!p.proposta_anterior_id
  if (!contra && !p.imovel_id) return 'Escolha o imóvel da proposta.'
  if (!contra && !p.solicitacao_id && !p.negociacao_id) return 'A proposta precisa estar ligada a um lead ou a uma negociação.'
  if (p.valor == null || !Number.isFinite(p.valor) || p.valor <= 0) return 'Informe o valor da proposta.'
  if (p.valor > VALOR_MAX) return 'Valor alto demais.'
  if (Math.round(p.valor * 100) !== p.valor * 100) return 'Use no máximo duas casas decimais.'
  if (p.autor && p.autor !== 'cliente' && p.autor !== 'proprietario') return 'Autor inválido.'
  if (p.forma_pagamento && !(p.forma_pagamento in FORMAS_PAGAMENTO)) return 'Forma de pagamento inválida.'
  if (p.validade) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.validade) || Number.isNaN(new Date(`${p.validade}T12:00:00Z`).getTime())) {
      return 'Validade inválida.'
    }
    if (p.validade < hojeSP(agora)) return 'A validade já passou.'
  }
  return null
}

/** Lado que faz a contraproposta: o oposto de quem fez a anterior. */
export function ladoDaContraproposta(anterior: AutorProposta): AutorProposta {
  return anterior === 'cliente' ? 'proprietario' : 'cliente'
}

/** So proposta em aberto recebe resposta ou contraproposta. */
export function validarResposta(atual: StatusProposta, resposta: string, motivo?: string | null): string | null {
  if (atual !== 'enviada') return 'Esta proposta já foi respondida.'
  if (!(RESPOSTAS as readonly string[]).includes(resposta)) return 'Resposta inválida.'
  if (resposta === 'recusada' && !motivo?.trim()) return 'Informe o motivo da recusa.'
  return null
}

export interface PropostaCadeia {
  id: string
  proposta_anterior_id: string | null
  created_at: string
}

/**
 * Agrupa as propostas em cadeias (proposta -> contraproposta -> ...), cada
 * cadeia em ordem de criacao; as cadeias mais recentes primeiro.
 */
export function montarCadeias<T extends PropostaCadeia>(lista: T[]): T[][] {
  const porId = new Map(lista.map((p) => [p.id, p]))
  const raizDe = (p: T): string => {
    let atual = p
    const vistos = new Set<string>()
    while (atual.proposta_anterior_id && porId.has(atual.proposta_anterior_id) && !vistos.has(atual.id)) {
      vistos.add(atual.id)
      atual = porId.get(atual.proposta_anterior_id)!
    }
    return atual.id
  }
  const grupos = new Map<string, T[]>()
  for (const p of lista) {
    const r = raizDe(p)
    grupos.set(r, [...(grupos.get(r) || []), p])
  }
  const cadeias = [...grupos.values()].map((g) => g.sort((a, b) => a.created_at.localeCompare(b.created_at)))
  return cadeias.sort((a, b) => b[b.length - 1].created_at.localeCompare(a[a.length - 1].created_at))
}

/** Proposta em aberto que vence em ate `dias` dias (para a Agenda). */
export function venceEmBreve(p: { status: string; validade: string | null }, dias = 3, agora: Date = new Date()): boolean {
  if (p.status !== 'enviada' || !p.validade) return false
  const hoje = hojeSP(agora)
  const limite = hojeSP(new Date(agora.getTime() + dias * 86400000))
  return p.validade >= hoje && p.validade <= limite
}

export function formatarValor(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 })
}
