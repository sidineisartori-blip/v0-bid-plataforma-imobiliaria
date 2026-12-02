import type { ImovelStatus } from '@/types/bid'

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value)
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('pt-BR')
}

export const STATUS_LABELS: Record<ImovelStatus, string> = {
  aguardando_assinatura: 'Aguardando Assinatura',
  disponivel: 'Disponível',
  ativo: 'Ativo',
  pausado: 'Pausado',
  negociacao: 'Negociação',
  concluido: 'Concluído',
}

export const STATUS_COLORS: Record<ImovelStatus, { bg: string; text: string }> = {
  ativo: { bg: 'rgba(21,128,61,0.15)', text: '#15803D' },
  disponivel: { bg: 'rgba(21,128,61,0.15)', text: '#15803D' },
  negociacao: { bg: 'rgba(3,105,161,0.15)', text: '#0369A1' },
  aguardando_assinatura: { bg: 'rgba(29,78,216,0.15)', text: '#1D4ED8' },
  pausado: { bg: 'rgba(100,116,139,0.15)', text: '#64748B' },
  concluido: { bg: 'rgba(21,128,61,0.1)', text: '#15803D' },
}

// Fallback seguro para status desconhecidos vindos do banco
export const STATUS_COLOR_FALLBACK = { bg: 'rgba(100,116,139,0.15)', text: '#64748B' }

export const TIPO_IMOVEL_OPTIONS = [
  'Apartamento',
  'Casa',
  'Casa em Condomínio',
  'Terreno',
  'Sala Comercial',
  'Loja',
  'Galpão',
  'Chácara / Sítio',
  'Flat',
  'Studio',
]

// Etapas do kanban (PRD 7.1) — fonte unica em lib/kanban.ts
export { ETAPAS as KANBAN_COLUNAS } from './kanban'

export function getImovelEmoji(tipo: string): string {
  if (tipo.toLowerCase().includes('apart') || tipo.toLowerCase().includes('flat') || tipo.toLowerCase().includes('studio')) return '🏢'
  if (tipo.toLowerCase().includes('terreno')) return '🌳'
  if (tipo.toLowerCase().includes('comercial') || tipo.toLowerCase().includes('sala') || tipo.toLowerCase().includes('loja') || tipo.toLowerCase().includes('galpão')) return '🏗'
  if (tipo.toLowerCase().includes('chácara') || tipo.toLowerCase().includes('sítio')) return '🌿'
  return '🏠'
}
