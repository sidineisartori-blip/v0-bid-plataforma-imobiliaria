/**
 * Contraproposta de parceria (requisitos v2, modulo 07; FASE-2-PLANO 1.8).
 * Regras puras, sem banco.
 *
 * Os termos sao propostos por quem aceita o match primeiro (rodada 0). O outro
 * lado pode aceitar, recusar ou contrapropor (rodada 1); quem propos pode
 * aceitar, recusar ou contrapropor de volta (rodada 2); na rodada 2 so resta
 * aceitar ou recusar. A divisao e o que os corretores combinam: nenhum calculo
 * de comissao muda.
 */

export const MAX_RODADAS = 2

export const DIVISOES = ['50/50', '60/40', '70/30', '40/60', '30/70'] as const
export const RESPONSAVEIS = ['Proponente', 'Receptor', 'Ambos'] as const
export const PRAZOS = [30, 60, 90] as const
export const MAX_OBSERVACOES = 500

/** Combinados comuns, marcados em botoes (gravados em observacoes, separados por "; "). */
export const COMBINADOS_PARCERIA = [
  'Visitas só com o captador',
  'Divulgação do imóvel liberada',
  'Propostas passam pelos dois corretores',
  'Documentação por conta do captador',
] as const

export interface Termos {
  comissao_split: string
  responsavel_atendimento: string
  prazo_dias: number
  observacoes: string | null
}

export const TERMOS_PADRAO: Termos = { comissao_split: '50/50', responsavel_atendimento: 'Proponente', prazo_dias: 30, observacoes: null }

/** Valores antigos da tela ("Proponente (eu)") viram o nome estavel. */
function normalizarResponsavel(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const t = v.trim().toLowerCase()
  if (t.startsWith('proponente')) return 'Proponente'
  if (t.startsWith('receptor')) return 'Receptor'
  if (t.startsWith('ambos')) return 'Ambos'
  return null
}

/** Valida os termos enviados pela tela. Devolve os termos ou a mensagem de erro. */
export function validarTermos(v: unknown): { termos: Termos } | { erro: string } {
  const b = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const comissao = typeof b.comissao_split === 'string' ? b.comissao_split.trim() : ''
  if (!(DIVISOES as readonly string[]).includes(comissao)) return { erro: 'Divisão de comissão inválida.' }
  const responsavel = normalizarResponsavel(b.responsavel_atendimento)
  if (!responsavel) return { erro: 'Responsável pelo atendimento inválido.' }
  const prazo = Number(b.prazo_dias)
  if (!(PRAZOS as readonly number[]).includes(prazo)) return { erro: 'Prazo inválido.' }
  const obs = typeof b.observacoes === 'string' ? b.observacoes.trim() : ''
  if (obs.length > MAX_OBSERVACOES) return { erro: `Observações com mais de ${MAX_OBSERVACOES} caracteres.` }
  return { termos: { comissao_split: comissao, responsavel_atendimento: responsavel, prazo_dias: prazo, observacoes: obs || null } }
}

/** Termos da 1a proposta: aceita o que veio valido, senao o padrao (o aceite nunca falha por isso). */
export function termosIniciais(v: unknown): Termos {
  const r = validarTermos(v)
  return 'termos' in r ? r.termos : TERMOS_PADRAO
}

export type AcaoHistorico = 'proposta' | 'contraproposta' | 'aceita' | 'recusada'

export interface EntradaHistorico extends Partial<Termos> {
  rodada: number
  acao: AcaoHistorico
  por: string
  em: string
}

export interface MatchTermos {
  aceite_imovel_em?: string | null
  aceite_solicitacao_em?: string | null
  termos_rodada?: number | null
  termos_por?: string | null
  termos_historico?: unknown
  imovel_corretor_id?: string | null
  solicitacao_corretor_id?: string | null
}

export function lerHistorico(v: unknown): EntradaHistorico[] {
  return Array.isArray(v)
    ? (v as EntradaHistorico[]).filter((e) => e && typeof e === 'object' && typeof e.por === 'string')
    : []
}

/** Autor dos termos em mesa: termos_por; em match antigo, o unico lado que ja aceitou. */
export function autorDosTermos(m: MatchTermos): string | null {
  if (m.termos_por) return m.termos_por
  const im = !!m.aceite_imovel_em
  const so = !!m.aceite_solicitacao_em
  if (im && !so) return m.imovel_corretor_id ?? null
  if (so && !im) return m.solicitacao_corretor_id ?? null
  return null
}

/**
 * Proponente da parceria (o "primeiro numero" da divisao): quem fez a proposta
 * da rodada 0. Sem historico, quem aceitou primeiro.
 */
export function proponenteDoMatch(m: MatchTermos): string | null {
  const h = lerHistorico(m.termos_historico)
  const inicial = h.find((e) => e.rodada === 0)
  if (inicial) return inicial.por
  const ti = m.aceite_imovel_em ? Date.parse(m.aceite_imovel_em) : NaN
  const ts = m.aceite_solicitacao_em ? Date.parse(m.aceite_solicitacao_em) : NaN
  if (!Number.isNaN(ti) && (Number.isNaN(ts) || ti <= ts)) return m.imovel_corretor_id ?? null
  if (!Number.isNaN(ts)) return m.solicitacao_corretor_id ?? null
  return null
}

export type EstadoTermos =
  | { tipo: 'propor' }
  | { tipo: 'aguardando'; rodada: number }
  | { tipo: 'responder'; rodada: number; podeContrapropor: boolean }

/** O que o corretor pode fazer agora num match externo pendente. */
export function estadoTermos(m: MatchTermos, corretorId: string): EstadoTermos {
  const rodada = Math.max(0, Math.min(MAX_RODADAS, Number(m.termos_rodada) || 0))
  const autor = autorDosTermos(m)
  if (!autor) return { tipo: 'propor' }
  if (autor === corretorId) return { tipo: 'aguardando', rodada }
  return { tipo: 'responder', rodada, podeContrapropor: rodada < MAX_RODADAS }
}

/** Texto curto da rodada para a tela. */
export function rotuloRodada(rodada: number): string {
  return rodada <= 0 ? 'Proposta inicial' : `Contraproposta ${rodada} de ${MAX_RODADAS}`
}

/** Nome do responsavel com o corretor entre parenteses, para a tela. */
export function rotuloResponsavel(valor: string, nomeProponente: string, nomeReceptor: string): string {
  const r = normalizarResponsavel(valor) || valor
  if (r === 'Proponente') return `Proponente (${nomeProponente})`
  if (r === 'Receptor') return `Receptor (${nomeReceptor})`
  return r
}
