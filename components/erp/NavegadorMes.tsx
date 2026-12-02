'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { formatarMes, mesAnterior, mesSeguinte, mesAtual } from '@/lib/vencimento'

/** Navegacao por mes comum a Cobrancas, Repasses e Extrato. */
export default function NavegadorMes({ mes, onChange }: { mes: string; onChange: (m: string) => void }) {
  const btn = 'flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--bid-border-strong)] bg-[var(--bid-surface)] text-[var(--bid-text-2)] transition-colors hover:bg-[var(--bid-surface-3)]'
  return (
    <div className="mb-5 flex items-center gap-2">
      <button type="button" className={btn} aria-label="Mês anterior" onClick={() => onChange(mesAnterior(mes))}>
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span className="min-w-[140px] text-center text-[15px] font-semibold capitalize text-[var(--bid-text)]" aria-live="polite">
        {formatarMes(mes)}
      </span>
      <button type="button" className={btn} aria-label="Mês seguinte" onClick={() => onChange(mesSeguinte(mes))}>
        <ChevronRight className="h-4 w-4" />
      </button>
      {mes !== mesAtual() && (
        <button type="button" onClick={() => onChange(mesAtual())} className="ml-1 text-[13px] font-semibold text-[var(--bid-primary)] hover:underline">
          Voltar ao mês atual
        </button>
      )}
    </div>
  )
}

/** Linhas cinza enquanto a lista carrega. */
export function ListaCarregando({ linhas = 3 }: { linhas?: number }) {
  return (
    <div className="flex flex-col gap-2" aria-busy="true" aria-label="Carregando">
      {Array.from({ length: linhas }, (_, i) => <div key={i} className="bid-skeleton h-[68px]" />)}
    </div>
  )
}
