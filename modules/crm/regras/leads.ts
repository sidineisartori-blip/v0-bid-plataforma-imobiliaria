/**
 * Regras puras de leads perdidos, reativacao e imoveis recusados (Fase 2,
 * Etapa 4). O banco garante a perda/reativacao em gatilho; aqui ficam a
 * validacao com mensagem clara e os filtros da tela.
 */

export const MOTIVOS_PERDA = {
  preco: 'Preço',
  desistiu: 'Cliente desistiu',
  comprou_com_outro: 'Fechou com outro',
  sem_retorno: 'Sem retorno',
  outro: 'Outro',
} as const
export type MotivoPerda = keyof typeof MOTIVOS_PERDA

export const MOTIVOS_RECUSA = {
  preco: 'Preço',
  localizacao: 'Localização',
  tamanho: 'Tamanho / planta',
  estado: 'Estado de conservação',
  outro: 'Outro',
} as const
export type MotivoRecusa = keyof typeof MOTIVOS_RECUSA

/** Janela de "Para reativar" (PRD da Fase 2, 1.4) */
export const REATIVAR_PERDIDO_MIN_DIAS = 30
export const REATIVAR_PERDIDO_MAX_DIAS = 180
export const REATIVAR_SEM_INTERACAO_DIAS = 30

const DIA = 86400000

export function validarPerda(motivo: string | null | undefined, detalhe?: string | null): string | null {
  if (!motivo || !(motivo in MOTIVOS_PERDA)) return 'Escolha o motivo da perda.'
  if (motivo === 'outro' && !detalhe?.trim()) return 'Descreva o motivo.'
  return null
}

export function validarRecusa(motivo: string | null | undefined, detalhe?: string | null): string | null {
  if (!motivo || !(motivo in MOTIVOS_RECUSA)) return 'Escolha o motivo da recusa.'
  if (motivo === 'outro' && !detalhe?.trim()) return 'Descreva o motivo.'
  return null
}

export interface LeadEstado {
  status: string | null
  kanban_coluna?: string | null
  perdida_em?: string | null
  ultima_interacao_em?: string | null
  created_at: string
}

export type MotivoReativar = 'perdido' | 'sem_interacao'

/**
 * Por que o lead esta em "Para reativar" (ou null):
 * - perdido ha 30 a 180 dias;
 * - ativo (fora de "fechado") sem interacao feita por gente ha mais de 30 dias
 *   (sem nenhuma interacao, conta a data de criacao).
 */
export function motivoParaReativar(l: LeadEstado, agora: Date = new Date()): MotivoReativar | null {
  const t = agora.getTime()
  if (l.status === 'perdida') {
    if (!l.perdida_em) return null
    const dias = (t - new Date(l.perdida_em).getTime()) / DIA
    return dias >= REATIVAR_PERDIDO_MIN_DIAS && dias <= REATIVAR_PERDIDO_MAX_DIAS ? 'perdido' : null
  }
  if (l.status !== 'ativa' || l.kanban_coluna === 'fechado') return null
  const ultima = new Date(l.ultima_interacao_em || l.created_at).getTime()
  return (t - ultima) / DIA > REATIVAR_SEM_INTERACAO_DIAS ? 'sem_interacao' : null
}

export interface InteracaoImovel {
  tipo: string
  imovel_id: string | null
  resultado?: string | null
  ocorreu_em: string
}

/**
 * Situacao de cada imovel para um pedido, pela ultima interacao dele:
 * enviado e/ou recusado. "Reconsiderado" (resultado do imovel_recusado)
 * desfaz a recusa. So filtro de tela: o score nao muda (decisao D3).
 */
export function situacaoImoveis(lista: InteracaoImovel[]): Map<string, { enviado: boolean; recusado: boolean; motivo?: string | null }> {
  const mapa = new Map<string, { enviado: boolean; recusado: boolean; motivo?: string | null }>()
  const ordenada = [...lista].filter((i) => i.imovel_id).sort((a, b) => a.ocorreu_em.localeCompare(b.ocorreu_em))
  for (const i of ordenada) {
    const atual = mapa.get(i.imovel_id!) || { enviado: false, recusado: false }
    if (i.tipo === 'imovel_enviado') atual.enviado = true
    if (i.tipo === 'imovel_recusado') {
      atual.recusado = i.resultado !== 'reconsiderado'
      atual.motivo = atual.recusado ? i.resultado : null
    }
    mapa.set(i.imovel_id!, atual)
  }
  return mapa
}
