/**
 * Interacoes (Fase 2): a linha do tempo unica do cliente. Regras puras.
 *
 * As telas antigas ainda esperam o formato de solicitacao_eventos; estas
 * funcoes convertem sem perder nada (canal e tipo originais ficam em metadata).
 */

export const TIPOS_INTERACAO = [
  'contato', 'mensagem_auto', 'follow_up', 'imovel_enviado', 'imovel_recusado',
  'visita', 'proposta', 'mudanca_etapa', 'nota', 'perda', 'reativacao',
] as const
export type TipoInteracao = (typeof TIPOS_INTERACAO)[number]

export interface Interacao {
  id: string
  corretor_id: string | null
  created_by: string | null
  solicitacao_id: string | null
  imovel_id: string | null
  tipo: string
  canal: string | null
  resultado: string | null
  detalhe: string | null
  metadata: Record<string, unknown> | null
  ocorreu_em: string
}

/** Formato antigo (solicitacao_eventos), usado pela linha do tempo de Solicitacoes. */
export interface EventoLegado {
  id: string
  solicitacao_id: string
  corretor_id: string | null
  tipo: string
  canal: string | null
  sucesso: boolean | null
  imovel_id: string | null
  detalhe: string | null
  metadata: Record<string, unknown>
  created_at: string
}

export function paraEventoLegado(i: Interacao): EventoLegado {
  const meta = i.metadata || {}
  const legado = meta.legado as { tabela?: string; id?: string } | undefined
  return {
    // Mantem o id original de solicitacao_eventos quando existir (chave estavel para a tela)
    id: legado?.tabela === 'solicitacao_eventos' && legado.id ? legado.id : i.id,
    solicitacao_id: i.solicitacao_id || '',
    // Na tabela antiga, corretor_id nulo significa "automatico" (cron)
    corretor_id: i.created_by,
    tipo: (meta.tipo_original as string) || i.tipo,
    canal: (meta.canal_original as string) || i.canal,
    sucesso: i.resultado === 'ok' ? true : i.resultado === 'falhou' ? false : null,
    imovel_id: i.imovel_id,
    detalhe: i.detalhe,
    metadata: meta,
    created_at: i.ocorreu_em,
  }
}
