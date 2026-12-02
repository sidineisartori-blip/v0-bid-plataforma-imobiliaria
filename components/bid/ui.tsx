/**
 * BID Design System — componentes base.
 *
 * Todos usam os tokens --bid-* de app/globals.css. Use estes componentes em
 * telas novas e ao refatorar as antigas, em vez de style={{...}} com cor fixa.
 */
import * as React from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'

/* ── Botao ───────────────────────────────────────────────────────── */
type Variante = 'primario' | 'secundario' | 'fantasma' | 'perigo'
type Tamanho = 'sm' | 'md' | 'lg'

const VAR: Record<Variante, string> = {
  primario: 'bg-[var(--bid-primary)] text-white hover:bg-[var(--bid-primary-hover)] shadow-[var(--bid-shadow-sm)]',
  secundario: 'bg-[var(--bid-surface)] text-[var(--bid-text)] border border-[var(--bid-border-strong)] hover:bg-[var(--bid-surface-3)]',
  fantasma: 'text-[var(--bid-primary)] hover:bg-[var(--bid-primary-soft)]',
  perigo: 'bg-[var(--bid-danger)] text-white hover:brightness-95',
}
const TAM: Record<Tamanho, string> = {
  sm: 'min-h-[36px] px-3 text-[13px]',
  md: 'min-h-[42px] px-4 text-[14px]',
  lg: 'min-h-[48px] px-5 text-[15px]',
}
export function classesBotao(variante: Variante = 'primario', tamanho: Tamanho = 'md', extra?: string) {
  return cn(
    'inline-flex items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-55',
    VAR[variante], TAM[tamanho], extra,
  )
}

export function Botao({ variante, tamanho, className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; tamanho?: Tamanho }) {
  return <button {...p} className={classesBotao(variante, tamanho, className)} />
}

export function BotaoLink({ variante, tamanho, className, ...p }: React.ComponentProps<typeof Link> & { variante?: Variante; tamanho?: Tamanho }) {
  return <Link {...p} className={classesBotao(variante, tamanho, className)} />
}

/* ── Card ────────────────────────────────────────────────────────── */
export function Card({ className, ...p }: React.HTMLAttributes<HTMLElement>) {
  return <section {...p} className={cn('rounded-xl border border-[var(--bid-border)] bg-[var(--bid-surface)] shadow-[var(--bid-shadow-sm)]', className)} />
}

export function CardCabecalho({ titulo, descricao, acao, className }: { titulo: React.ReactNode; descricao?: React.ReactNode; acao?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start justify-between gap-3 border-b border-[var(--bid-border)] px-5 py-4', className)}>
      <div className="min-w-0">
        <h2 className="text-[16px] font-semibold text-[var(--bid-text)]">{titulo}</h2>
        {descricao && <p className="mt-0.5 text-[13px] text-[var(--bid-muted)]">{descricao}</p>}
      </div>
      {acao && <div className="shrink-0">{acao}</div>}
    </div>
  )
}

/* ── Cabecalho de pagina ─────────────────────────────────────────── */
export function CabecalhoPagina({ titulo, descricao, acoes }: { titulo: React.ReactNode; descricao?: React.ReactNode; acoes?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[24px] font-bold leading-tight tracking-tight text-[var(--bid-text)] sm:text-[28px]">{titulo}</h1>
        {descricao && <p className="mt-1 text-[14px] text-[var(--bid-muted)]">{descricao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
    </header>
  )
}

/* ── Badge / status ──────────────────────────────────────────────── */
export type Tom = 'neutro' | 'primario' | 'sucesso' | 'perigo' | 'aviso' | 'info' | 'roxo'
const TOM: Record<Tom, string> = {
  neutro: 'bg-[var(--bid-surface-3)] text-[var(--bid-text-2)] ring-[var(--bid-border-strong)]',
  primario: 'bg-[var(--bid-primary-soft)] text-[var(--bid-primary)] ring-[rgba(29,78,216,.25)]',
  sucesso: 'bg-[var(--bid-success-soft)] text-[var(--bid-success)] ring-[rgba(21,128,61,.25)]',
  perigo: 'bg-[var(--bid-danger-soft)] text-[var(--bid-danger)] ring-[rgba(220,38,38,.25)]',
  aviso: 'bg-[var(--bid-warning-soft)] text-[var(--bid-warning)] ring-[rgba(180,83,9,.25)]',
  info: 'bg-[var(--bid-info-soft)] text-[var(--bid-info)] ring-[rgba(3,105,161,.25)]',
  roxo: 'bg-[#F5F3FF] text-[var(--bid-purple)] ring-[rgba(124,58,237,.25)]',
}
export function Badge({ tom = 'neutro', className, ...p }: React.HTMLAttributes<HTMLSpanElement> & { tom?: Tom }) {
  return <span {...p} className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ring-1 ring-inset whitespace-nowrap', TOM[tom], className)} />
}

/* ── Indicador (KPI) ─────────────────────────────────────────────── */
export function Indicador({ rotulo, valor, apoio, icone, href, tom = 'primario' }: {
  rotulo: string; valor: React.ReactNode; apoio?: React.ReactNode; icone?: React.ReactNode; href?: string; tom?: Tom
}) {
  const corpo = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-[var(--bid-muted)]">{rotulo}</p>
        {icone && <span className={cn('flex h-9 w-9 items-center justify-center rounded-lg ring-1 ring-inset', TOM[tom])} aria-hidden>{icone}</span>}
      </div>
      <p className="mt-2 text-[28px] font-bold leading-none tracking-tight text-[var(--bid-text)] tabular-nums">{valor}</p>
      {apoio && <p className="mt-2 text-[12px] text-[var(--bid-muted)]">{apoio}</p>}
    </>
  )
  const cls = 'block rounded-xl border border-[var(--bid-border)] bg-[var(--bid-surface)] p-4 shadow-[var(--bid-shadow-sm)] transition-colors sm:p-5'
  return href
    ? <Link href={href} className={cn(cls, 'hover:border-[var(--bid-border-strong)] hover:shadow-[var(--bid-shadow-md)]')}>{corpo}</Link>
    : <div className={cls}>{corpo}</div>
}

/* ── Alerta ──────────────────────────────────────────────────────── */
export function Alerta({ tom = 'info', titulo, children, acao }: { tom?: Tom; titulo?: React.ReactNode; children?: React.ReactNode; acao?: React.ReactNode }) {
  return (
    <div role={tom === 'perigo' ? 'alert' : 'status'} className={cn('flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 ring-1 ring-inset', TOM[tom])}>
      <div className="min-w-0 flex-1 text-[14px]">
        {titulo && <p className="font-semibold">{titulo}</p>}
        {children && <div className={cn(titulo && 'mt-0.5', 'text-[var(--bid-text-2)]')}>{children}</div>}
      </div>
      {acao}
    </div>
  )
}

/* ── Estado vazio ────────────────────────────────────────────────── */
export function EstadoVazio({ icone, titulo, descricao, acao, compacto }: { icone?: React.ReactNode; titulo: string; descricao?: string; acao?: React.ReactNode; compacto?: boolean }) {
  return (
    <div className={cn('flex flex-col items-center text-center', compacto ? 'px-4 py-8' : 'px-6 py-14')}>
      {icone && <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--bid-surface-3)] text-[var(--bid-muted)]" aria-hidden>{icone}</span>}
      <p className="text-[15px] font-semibold text-[var(--bid-text)]">{titulo}</p>
      {descricao && <p className="mt-1 max-w-sm text-[14px] text-[var(--bid-muted)]">{descricao}</p>}
      {acao && <div className="mt-4 flex flex-wrap justify-center gap-2">{acao}</div>}
    </div>
  )
}

/* ── Skeleton ────────────────────────────────────────────────────── */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('bid-skeleton', className)} aria-hidden />
}

/* ── Container padrao das paginas do painel ─────────────────────── */
export function Pagina({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={cn('mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8', className)} />
}
