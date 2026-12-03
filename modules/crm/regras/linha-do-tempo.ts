/**
 * Linha do tempo do painel de detalhe (Fase 2, Etapa 5). Regras puras:
 * rotulos, filtros e validacao do registro manual de contato ou nota.
 */
import { situacaoImoveis } from './leads'
import type { Interacao } from './interacoes'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function ehUuid(v: unknown): v is string {
  return typeof v === 'string' && UUID.test(v)
}

export const ROTULO_INTERACAO: Record<string, string> = {
  contato: 'Contato',
  mensagem_auto: 'Mensagem automática',
  follow_up: 'Follow-up',
  imovel_enviado: 'Imóvel enviado',
  imovel_recusado: 'Imóvel recusado',
  visita: 'Visita',
  proposta: 'Proposta',
  mudanca_etapa: 'Mudança de etapa',
  nota: 'Nota',
  perda: 'Lead perdido',
  reativacao: 'Lead reativado',
}

export const CANAIS_CONTATO = {
  whatsapp: 'WhatsApp',
  telefone: 'Telefone',
  email: 'E-mail',
  presencial: 'Presencial',
} as const
export type CanalContato = keyof typeof CANAIS_CONTATO

/** O que o corretor pode registrar a mao pelo painel. */
export const TIPOS_MANUAIS = ['contato', 'nota'] as const
export type TipoManual = (typeof TIPOS_MANUAIS)[number]

export function validarNovaInteracao(e: { tipo: unknown; canal: unknown; detalhe: unknown }): string | null {
  if (!TIPOS_MANUAIS.includes(e.tipo as TipoManual)) return 'Tipo de registro inválido.'
  const detalhe = typeof e.detalhe === 'string' ? e.detalhe.trim() : ''
  if (e.tipo === 'contato') {
    if (!(typeof e.canal === 'string' && e.canal in CANAIS_CONTATO)) return 'Escolha o canal do contato.'
  } else if (!detalhe) {
    return 'Escreva a nota.'
  }
  if (detalhe.length > 1000) return 'Texto muito longo (máximo 1000 caracteres).'
  return null
}

/** Texto curto de uma linha do historico. */
export function descreverInteracao(i: Pick<Interacao, 'tipo' | 'canal' | 'resultado' | 'detalhe'>): string {
  const rotulo = ROTULO_INTERACAO[i.tipo] || i.tipo
  const canal = i.canal && i.canal in CANAIS_CONTATO ? CANAIS_CONTATO[i.canal as CanalContato] : i.canal
  const partes = [rotulo]
  if (canal) partes.push(`por ${canal}`)
  if (i.resultado === 'falhou') partes.push('(falhou)')
  return partes.join(' ')
}

/** Contagem de imoveis enviados e recusados (recusa desfeita nao conta). */
export function resumoImoveis(lista: Pick<Interacao, 'tipo' | 'imovel_id' | 'resultado' | 'ocorreu_em'>[]) {
  const mapa = situacaoImoveis(lista)
  let enviados = 0
  let recusados = 0
  for (const s of mapa.values()) {
    if (s.enviado) enviados++
    if (s.recusado) recusados++
  }
  return { enviados, recusados, mapa }
}
