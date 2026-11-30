import { calcularMatch, type ImovelMatch, type SolicitacaoMatch } from "./matching"
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value)
}

export function timeAgo(date: string): string {
  const diff = Date.now() - new Date(date).getTime()
  const min = Math.floor(diff / 60000)
  const h   = Math.floor(diff / 3600000)
  const d   = Math.floor(diff / 86400000)
  if (min < 1)  return 'agora'
  if (min < 60) return `${min}min`
  if (h < 24)   return `${h}h`
  if (d < 7)    return `${d}d`
  return new Date(date).toLocaleDateString('pt-BR')
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim()
}

export function getSelo(nota: number, negocios: number): string {
  if (nota >= 4.5 && negocios >= 20) return 'Platinum'
  if (nota >= 4.0 && negocios >= 10) return 'Gold'
  if (nota >= 3.5 && negocios >= 5)  return 'Silver'
  return 'Standard'
}

export function getImovelIcon(tipo: string): string {
  const map: Record<string, string> = {
    Apartamento: 'Apt',
    Casa:        'Casa',
    Comercial:   'Com',
    Terreno:     'Ter',
    Rural:       'Rur',
  }
  return map[tipo] || 'Apt'
}

/** Score de match do PRD 4.1.1 (0-100). Ver lib/matching.ts. */
export function calcularScore(imovel: ImovelMatch, solicitacao: SolicitacaoMatch): number {
  return calcularMatch(imovel, solicitacao).score
}
