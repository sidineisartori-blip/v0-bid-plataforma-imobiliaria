'use client'

import { ETAPAS } from '@/lib/kanban'
import { SecaoPainel } from './PainelDetalhe'

interface Props {
  etapaAtual: string
  etapa: string
  onEtapa: (etapa: string) => void
  onMover: () => void
  carregando: boolean
}

/** Mudar a etapa da negociacao (vale para os dois corretores da parceria). */
export default function EtapaNegociacao({ etapaAtual, etapa, onEtapa, onMover, carregando }: Props) {
  return (
    <SecaoPainel titulo="Etapa (vale para os dois corretores)">
      <div className="flex items-center gap-2">
        <select
          aria-label="Etapa da negociação"
          value={etapa}
          onChange={(e) => onEtapa(e.target.value)}
          className="min-h-[40px] flex-1 rounded-md border border-[var(--bid-border)] bg-[var(--bid-surface)] px-3 text-[14px] text-[var(--bid-text)]"
        >
          {ETAPAS.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <button
          type="button"
          onClick={onMover}
          disabled={carregando || etapa === etapaAtual}
          className="min-h-[40px] rounded-md bg-[var(--bid-primary)] px-4 text-[13px] font-semibold text-white disabled:opacity-40"
        >
          Mover
        </button>
      </div>
    </SecaoPainel>
  )
}
