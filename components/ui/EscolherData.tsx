'use client'

import { useState } from 'react'
import { Escolhas } from './Escolhas'

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const hojeIso = () => iso(new Date())
export const ontemIso = () => { const d = new Date(); d.setDate(d.getDate() - 1); return iso(d) }

type Quando = 'Hoje' | 'Ontem' | 'Escolher'

/**
 * Data em botoes (Hoje / Ontem / Escolher): o calendario so aparece em "Escolher".
 * Devolve a data escolhida (AAAA-MM-DD) pelo hook; datas futuras nao sao oferecidas.
 */
export function useEscolherData(): { data: string; campo: React.ReactNode } {
  const [quando, setQuando] = useState<Quando>('Hoje')
  const [escolhida, setEscolhida] = useState(hojeIso())
  const data = quando === 'Hoje' ? hojeIso() : quando === 'Ontem' ? ontemIso() : escolhida
  const campo = (
    <div className="flex flex-wrap items-center gap-2">
      <Escolhas rotulo="Data" opcoes={['Hoje', 'Ontem', 'Escolher']} marcadas={[quando]} onChange={(m) => setQuando((m[0] as Quando) || quando)} />
      {quando === 'Escolher' && (
        <input type="date" value={escolhida} max={hojeIso()} onChange={(e) => setEscolhida(e.target.value)} aria-label="Data"
          className="h-[36px] rounded-md border border-[var(--bid-border)] bg-[var(--bid-surface)] px-2 text-[13px]" />
      )}
    </div>
  )
  return { data, campo }
}
