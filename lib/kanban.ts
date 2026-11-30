/**
 * Etapas do Kanban de Negociacao compartilhado — PRD 7.1:
 *   Match -> Contato -> Visita -> Proposta -> Fechamento
 *
 * negociacoes.coluna guarda o rotulo; matches.kanban_stage guarda a chave
 * (enum do PRD 9.3). Fonte unica: nao repetir esta lista em outro lugar.
 */
export const ETAPAS = ['Match', 'Contato', 'Visita', 'Proposta', 'Fechamento'] as const
export type Etapa = (typeof ETAPAS)[number]
export type EtapaChave = 'match' | 'contato' | 'visita' | 'proposta' | 'fechamento'

export const ETAPA_INICIAL: Etapa = 'Match'
export const ETAPA_FINAL: Etapa = 'Fechamento'

export const ETAPA_DICA: Record<Etapa, string> = {
  Match: 'Parceria aceita pelos dois corretores',
  Contato: 'Cliente contatado',
  Visita: 'Visita agendada ou realizada',
  Proposta: 'Proposta, negociação e documentação',
  Fechamento: 'Negócio fechado — imóvel inativado',
}

// Rotulos antigos (antes do PRD) e variacoes de grafia
const LEGADO: Record<string, Etapa> = {
  'parceria ativa': 'Match',
  'visita agendada': 'Visita',
  'proposta enviada': 'Proposta',
  negociacao: 'Proposta',
  'doc & juridico': 'Proposta',
  concluido: 'Fechamento',
}

function semAcento(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim()
}

/** Converte qualquer valor salvo (novo ou legado) para a etapa do PRD. */
export function normalizarEtapa(valor: string | null | undefined): Etapa {
  const n = semAcento(valor || '')
  const exata = ETAPAS.find((e) => semAcento(e) === n)
  return exata || LEGADO[n] || ETAPA_INICIAL
}

export function chaveEtapa(e: Etapa): EtapaChave {
  return semAcento(e) as EtapaChave
}

export function isEtapa(v: unknown): v is Etapa {
  return typeof v === 'string' && (ETAPAS as readonly string[]).includes(v)
}
