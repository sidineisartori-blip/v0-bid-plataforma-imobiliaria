/**
 * Prazo dos chamados de manutenção (benchmark Superlógica, P2). O prazo sai da urgência que o
 * corretor já escolhe (sem campo novo para preencher): urgente 1 dia, alta 3, média 7, baixa 15.
 */
import { diaSP, diasEntre } from '@/lib/vencimento'

export type Urgencia = 'baixa' | 'media' | 'alta' | 'urgente'

export const PRAZO_DIAS: Record<Urgencia, number> = { urgente: 1, alta: 3, media: 7, baixa: 15 }

/** Situações em que o chamado ainda corre contra o prazo. */
const EM_ANDAMENTO = new Set(['aberto', 'aprovado_corretor', 'aprovado_proprietario', 'em_execucao'])

export interface PrazoChamado {
  /** Dia limite (AAAA-MM-DD, São Paulo). */
  ate: string
  /** Dias até o prazo; negativo = atrasado. null quando o chamado já terminou. */
  dias: number | null
  atrasado: boolean
  rotulo: string
}

const dataBR = (iso: string) => iso.split('-').reverse().slice(0, 2).join('/')

function somarDias(dia: string, n: number): string {
  const d = new Date(`${dia}T12:00:00Z`)
  return new Date(d.getTime() + n * 86_400_000).toISOString().slice(0, 10)
}

export function prazoChamado(c: { urgencia: string; status: string; created_at: string }, agora: Date = new Date()): PrazoChamado {
  const urg = (c.urgencia in PRAZO_DIAS ? c.urgencia : 'media') as Urgencia
  const ate = somarDias(diaSP(new Date(c.created_at)), PRAZO_DIAS[urg])
  if (!EM_ANDAMENTO.has(c.status)) return { ate, dias: null, atrasado: false, rotulo: '' }
  const dias = diasEntre(diaSP(agora), ate)
  const rotulo = dias < 0
    ? `Atrasado há ${-dias === 1 ? '1 dia' : `${-dias} dias`}`
    : dias === 0 ? 'Prazo: hoje' : dias === 1 ? 'Prazo: amanhã' : `Prazo: ${dataBR(ate)}`
  return { ate, dias, atrasado: dias < 0, rotulo }
}

/** Ordem da lista: atrasados primeiro, depois o prazo mais perto; terminados por último. */
export function ordenarPorPrazo<T extends { urgencia: string; status: string; created_at: string }>(lista: T[], agora: Date = new Date()): T[] {
  const chave = (c: T) => { const p = prazoChamado(c, agora); return p.dias === null ? Infinity : p.dias }
  return [...lista].sort((a, b) => chave(a) - chave(b) || b.created_at.localeCompare(a.created_at))
}
