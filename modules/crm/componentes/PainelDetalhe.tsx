'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { cliqueFora } from '@/components/ui/clique-fora'

interface Props {
  /** Linha pequena acima do titulo (etapa, coluna, status) */
  sobretitulo?: ReactNode
  titulo: string
  subtitulo?: ReactNode
  onClose: () => void
  children: ReactNode
  /** Rodape fixo (acoes de fechar, remover) */
  rodape?: ReactNode
}

/**
 * Painel lateral de detalhe, o mesmo para lead e negociacao (Fase 2, Etapa 5).
 * Desktop: gaveta a direita. Celular: tela cheia. Esc ou clique fora fecha.
 */
export default function PainelDetalhe({ sobretitulo, titulo, subtitulo, onClose, children, rodape }: Props) {
  const tituloRef = useRef<HTMLHeadingElement>(null)
  // onClose costuma vir como funcao nova a cada render: guarda a ultima
  const fecharRef = useRef(onClose)
  useEffect(() => { fecharRef.current = onClose })

  useEffect(() => {
    tituloRef.current?.focus()
    const anterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function tecla(e: KeyboardEvent) {
      if (e.key === 'Escape') fecharRef.current()
    }
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('keydown', tecla)
      document.body.style.overflow = anterior
    }
  }, [])

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50"
      {...cliqueFora(onClose)}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="painel-detalhe-titulo"
        className="flex h-full w-full flex-col bg-[var(--bid-surface)] shadow-xl sm:max-w-[560px]"
      >
        <header className="flex items-start justify-between gap-4 border-b border-[var(--bid-border)] px-5 py-4">
          <div className="min-w-0">
            {sobretitulo && <div className="mb-1 text-[12px] font-medium">{sobretitulo}</div>}
            <h2
              id="painel-detalhe-titulo"
              ref={tituloRef}
              tabIndex={-1}
              className="truncate text-[18px] font-bold text-[var(--bid-text)] outline-none"
            >
              {titulo}
            </h2>
            {subtitulo && <div className="mt-0.5 text-[13px] text-[var(--bid-muted)]">{subtitulo}</div>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-[22px] text-[var(--bid-muted)] hover:bg-[var(--bid-surface-3)]"
          >
            ×
          </button>
        </header>
        <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-5">{children}</div>
        {rodape && <footer className="border-t border-[var(--bid-border)] px-5 py-3">{rodape}</footer>}
      </aside>
    </div>
  )
}

/** Bloco com titulo dentro do painel */
export function SecaoPainel({ titulo, acao, children }: { titulo: string; acao?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[12px] font-semibold uppercase tracking-wide text-[var(--bid-muted)]">{titulo}</h3>
        {acao}
      </div>
      {children}
    </section>
  )
}

/** Grade de dados "rotulo: valor" */
export function DadosPainel({ itens }: { itens: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 rounded-md border border-[var(--bid-border)] p-3">
      {itens.map(([rotulo, valor]) => (
        <div key={rotulo} className="min-w-0">
          <dt className="text-[12px] text-[var(--bid-muted)]">{rotulo}</dt>
          <dd className="break-words text-[14px] text-[var(--bid-text)]">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}
