/**
 * Regras puras de visitas (Fase 2, Etapa 2). Sem acesso a banco: usadas pela
 * API, pela Agenda e pelo consumidor do evento visita.agendada.
 */

export const STATUS_VISITA = ['agendada', 'realizada', 'cancelada', 'nao_compareceu'] as const
export type StatusVisita = (typeof STATUS_VISITA)[number]

export const ROTULO_STATUS: Record<StatusVisita, string> = {
  agendada: 'Agendada',
  realizada: 'Realizada',
  cancelada: 'Cancelada',
  nao_compareceu: 'Cliente não compareceu',
}

export interface NovaVisita {
  imovel_id?: string | null
  agendada_para?: string | null
  duracao_min?: number | null
  solicitacao_id?: string | null
  negociacao_id?: string | null
}

/** Valida o pedido de agendamento. Devolve a mensagem de erro ou null. */
export function validarNovaVisita(v: NovaVisita, agora: Date = new Date()): string | null {
  if (!v.imovel_id) return 'Escolha o imóvel da visita.'
  if (!v.solicitacao_id && !v.negociacao_id) return 'A visita precisa estar ligada a um lead ou a uma negociação.'
  if (!v.agendada_para) return 'Informe a data e a hora da visita.'
  const quando = new Date(v.agendada_para)
  if (Number.isNaN(quando.getTime())) return 'Data da visita inválida.'
  // Aceita registrar visita de hoje que ja aconteceu, mas nao datas antigas
  if (quando.getTime() < agora.getTime() - 24 * 3600 * 1000) return 'A data da visita já passou.'
  if (quando.getTime() > agora.getTime() + 366 * 24 * 3600 * 1000) return 'Agende com no máximo um ano de antecedência.'
  const dur = v.duracao_min ?? 60
  if (!Number.isInteger(dur) || dur < 10 || dur > 480) return 'Duração deve ficar entre 10 e 480 minutos.'
  return null
}

export interface MudancaVisita {
  status?: StatusVisita
  agendada_para?: string
  interesse?: number | null
  feedback_cliente?: string | null
  motivo_cancelamento?: string | null
}

/**
 * Valida a mudanca pedida a partir do status atual. So visita agendada muda:
 * concluida (realizada / cancelada / nao compareceu) fica como historico.
 */
export function validarMudanca(atual: StatusVisita, m: MudancaVisita, agora: Date = new Date()): string | null {
  if (atual !== 'agendada') return 'Esta visita já foi concluída.'
  if (m.status && !STATUS_VISITA.includes(m.status)) return 'Status inválido.'
  if (m.status === 'agendada' && !m.agendada_para) return 'Nada a alterar.'
  if (!m.status && !m.agendada_para) return 'Nada a alterar.'
  if (m.agendada_para) {
    const erro = validarNovaVisita({ imovel_id: 'x', solicitacao_id: 'x', agendada_para: m.agendada_para }, agora)
    if (erro) return erro
  }
  if (m.interesse != null && (!Number.isInteger(m.interesse) || m.interesse < 1 || m.interesse > 5)) {
    return 'Interesse vai de 1 a 5.'
  }
  if (m.status === 'cancelada' && !m.motivo_cancelamento?.trim()) return 'Informe o motivo do cancelamento.'
  return null
}

export type SituacaoAgenda = 'proxima' | 'aguardando_resultado' | 'concluida'

/** Onde a visita aparece na Agenda. */
export function situacaoNaAgenda(v: { status: string; agendada_para: string }, agora: Date = new Date()): SituacaoAgenda {
  if (v.status !== 'agendada') return 'concluida'
  return new Date(v.agendada_para).getTime() >= agora.getTime() ? 'proxima' : 'aguardando_resultado'
}

/**
 * Quem recebe o aviso de visita agendada: o responsavel (se outra pessoa
 * agendou por ele) e o outro lado da parceria. Nunca quem agendou.
 */
export function destinatariosAvisoVisita(v: {
  corretor_id: string | null
  created_by: string | null
  parceria?: { corretor_proponente_id: string | null; corretor_receptor_id: string | null; dados_liberados: boolean | null } | null
}): string[] {
  const ids = new Set<string>()
  if (v.corretor_id) ids.add(v.corretor_id)
  if (v.parceria?.dados_liberados) {
    if (v.parceria.corretor_proponente_id) ids.add(v.parceria.corretor_proponente_id)
    if (v.parceria.corretor_receptor_id) ids.add(v.parceria.corretor_receptor_id)
  }
  if (v.created_by) ids.delete(v.created_by)
  return [...ids]
}

/** "qui., 03/12 às 14:30" no fuso de Sao Paulo. */
export function formatarQuando(iso: string): string {
  const d = new Date(iso)
  const dia = d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'short', day: '2-digit', month: '2-digit' })
  const hora = d.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })
  return `${dia} às ${hora}`
}
