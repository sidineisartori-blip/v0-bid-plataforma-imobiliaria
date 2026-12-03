/** Tipos e configuracoes de tela compartilhados pelo CRM (Fase 2, Etapa 5). */

export const COLUNAS_LEAD = [
  { key: 'novo',            label: 'Novo Lead',      cor: '#0369A1', dica: 'Lead acabou de chegar' },
  { key: 'em_contato',      label: 'Em Contato',     cor: '#1D4ED8', dica: 'Contato iniciado' },
  { key: 'imovel_enviado',  label: 'Imóvel Enviado', cor: '#7C3AED', dica: 'Opções enviadas ao cliente' },
  { key: 'visita_agendada', label: 'Visita',          cor: '#15803D', dica: 'Visita marcada' },
  { key: 'proposta',        label: 'Proposta',        cor: '#B45309', dica: 'Negociação em andamento' },
  { key: 'fechado',         label: 'Fechado',         cor: '#15803D', dica: 'Negócio concluído!' },
] as const

export type ColunaLead = typeof COLUNAS_LEAD[number]['key']

export interface Lead {
  id: string
  cliente_nome: string
  cliente_phone: string | null
  cliente_email: string | null
  tipo_negocio: string | null
  tipo_imovel: string | null
  cidade: string | null
  bairro_desejado: string | null
  valor_min: number | null
  valor_max: number | null
  status: string | null
  kanban_coluna: string | null
  created_at: string
  updated_at?: string | null
  // Fase 2, Etapa 4
  perdida_em?: string | null
  motivo_perda?: string | null
  reativada_em?: string | null
  ultima_interacao_em?: string | null
}

/** Negociacao do kanban (card), com a parceria e o match */
export interface Negociacao {
  id: string
  coluna: string
  titulo?: string | null
  detalhe?: string | null
  updated_at?: string
  parceria?: {
    id?: string
    comissao_split?: string
    status?: string
    dados_liberados?: boolean
    corretor_proponente_id?: string
    corretor_receptor_id?: string
    match?: {
      score?: number
      tipo?: string
      imovel?: { id?: string; titulo?: string; bairro?: string; cidade?: string; valor?: number }
      solicitacao?: { cliente_nome?: string; cidade?: string }
    }
  } | null
}

export function formatarMoeda(v: number | null | undefined) {
  if (!v) return null
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
}
