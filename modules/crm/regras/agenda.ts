/**
 * Agenda do CRM (Fase 2, Etapa 5): follow-ups pendentes de hoje e da semana.
 * Datas pelo dia de Sao Paulo (o servidor pode estar em UTC).
 */
import { hojeSP } from './propostas'

export interface FollowUpAgenda {
  id: string
  solicitacao_id: string | null
  cliente_nome: string | null
  cliente_phone: string | null
  tipo_negocio: string | null
  cidade: string | null
  agendado_para: string
  status: string
  contador: number | null
}

export interface GruposFollowUp {
  /** Pendentes cujo horario ja passou (o envio automatico ainda nao rodou) */
  atrasados: FollowUpAgenda[]
  hoje: FollowUpAgenda[]
  semana: FollowUpAgenda[]
}

/** Separa os follow-ups pendentes em atrasados, hoje e proximos 7 dias. */
export function agruparFollowUps(lista: FollowUpAgenda[], agora: Date = new Date()): GruposFollowUp {
  const hoje = hojeSP(agora)
  const limite = hojeSP(new Date(agora.getTime() + 7 * 86400000))
  const g: GruposFollowUp = { atrasados: [], hoje: [], semana: [] }
  const ordenada = [...lista]
    .filter((f) => f.status === 'pendente')
    .sort((a, b) => a.agendado_para.localeCompare(b.agendado_para))
  for (const f of ordenada) {
    const quando = new Date(f.agendado_para)
    const dia = hojeSP(quando)
    if (quando < agora) g.atrasados.push(f)
    else if (dia === hoje) g.hoje.push(f)
    else if (dia <= limite) g.semana.push(f)
  }
  return g
}

/** Link de WhatsApp (Brasil) a partir do telefone salvo; null se nao der. */
export function linkWhatsApp(telefone: string | null | undefined, texto?: string): string | null {
  const d = (telefone || '').replace(/\D/g, '')
  if (d.length < 10) return null
  const numero = d.startsWith('55') && d.length >= 12 ? d : `55${d}`
  return `https://wa.me/${numero}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`
}
