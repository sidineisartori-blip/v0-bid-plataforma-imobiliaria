import * as React from 'react'
import { cn } from '@/lib/utils'

type Tom = 'neutro' | 'positivo' | 'atencao' | 'critico'

const COR_VALOR: Record<Tom, string> = {
  neutro:   'text-foreground',
  positivo: 'text-[var(--color-green)]',
  atencao:  'text-[var(--color-gold)]',
  critico:  'text-[var(--color-red)]',
}

/**
 * Indicador numérico do topo das telas.
 * Numeral tabular para os valores alinharem quando ficam lado a lado.
 */
export function StatCard({
  rotulo,
  valor,
  apoio,
  tom = 'neutro',
  icone,
  className,
}: {
  rotulo: string
  valor: React.ReactNode
  apoio?: string
  tom?: Tom
  icone?: React.ReactNode
  className?: string
}) {
  return (
    <div
      data-slot="stat-card"
      className={cn(
        'rounded-xl border border-[var(--bid-border)] bg-[var(--bid-surface)] p-4 shadow-[var(--bid-shadow-sm)] transition-colors sm:p-5',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-[var(--bid-muted)]">
          {rotulo}
        </p>
        {icone && <span className="shrink-0 text-muted-foreground">{icone}</span>}
      </div>
      <p
        className={cn(
          'mt-2 text-[26px] font-bold leading-none tabular-nums tracking-tight',
          COR_VALOR[tom],
        )}
      >
        {valor}
      </p>
      {apoio && <p className="mt-2 text-[12px] text-[var(--bid-muted)]">{apoio}</p>}
    </div>
  )
}
