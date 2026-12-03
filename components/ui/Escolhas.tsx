'use client'

import { useState } from 'react'

/**
 * Escolhas padronizadas em botoes (principio do BID: opcoes prontas em vez de
 * texto livre). Escolha unica (role=radio) ou varias (role=checkbox).
 */
export function Escolhas({ opcoes, marcadas, onChange, multipla = false, rotulo }: {
  opcoes: readonly string[]
  marcadas: readonly string[]
  onChange: (marcadas: string[]) => void
  multipla?: boolean
  rotulo: string
}) {
  return (
    <div className="flex flex-wrap gap-2" role={multipla ? 'group' : 'radiogroup'} aria-label={rotulo}>
      {opcoes.map((o) => {
        const on = marcadas.includes(o)
        return (
          <button
            key={o}
            type="button"
            role={multipla ? 'checkbox' : 'radio'}
            aria-checked={on}
            onClick={() => onChange(multipla ? (on ? marcadas.filter((m) => m !== o) : [...marcadas, o]) : [o])}
            className={`min-h-[36px] rounded-full border px-3 text-[13px] font-medium ${on
              ? 'border-[var(--bid-primary)] bg-[var(--bid-primary)] text-white'
              : 'border-[var(--bid-border)] bg-[var(--bid-surface)] text-[var(--bid-text)] hover:border-[var(--bid-primary)]'}`}
          >
            {o}
          </button>
        )
      })}
    </div>
  )
}

/** Detalhe opcional escondido atras de um link (texto livre so se o corretor quiser). */
export function DetalheOpcional({ valor, onChange, rotulo = 'Adicionar detalhe (opcional)', max = 500, abertoInicial = false }: {
  valor: string
  onChange: (v: string) => void
  rotulo?: string
  max?: number
  abertoInicial?: boolean
}) {
  const [aberto, setAberto] = useState(abertoInicial || !!valor)
  if (!aberto) {
    return (
      <button type="button" onClick={() => setAberto(true)} className="self-start text-[12px] font-medium text-[var(--bid-primary)] underline-offset-2 hover:underline">
        + {rotulo}
      </button>
    )
  }
  return (
    <input
      type="text"
      value={valor}
      maxLength={max}
      onChange={(e) => onChange(e.target.value)}
      aria-label={rotulo}
      placeholder="Detalhe (opcional)"
      className="w-full rounded-md border border-[var(--bid-border)] bg-[var(--bid-surface)] px-3 py-2 text-[13px] text-[var(--bid-text)] outline-none focus:border-[var(--bid-primary)]"
    />
  )
}
