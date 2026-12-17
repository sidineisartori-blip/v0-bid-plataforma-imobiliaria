'use client'

import { useEffect } from 'react'
import { X } from 'lucide-react'
import { cliqueFora } from '@/components/ui/clique-fora'
import ArteImovel from './ArteImovel'

/** Janela com a arte do post de um imóvel (lista de imóveis e logo depois do cadastro). */
export default function PainelArte({ imovelId, titulo = 'Arte do post', descricao, onClose }: {
  imovelId: string
  titulo?: string
  descricao?: string
  onClose: () => void
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])

  return (
    <div
      {...cliqueFora(onClose)}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-3 sm:p-6"
      style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)' }}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="titulo-arte-post" className="w-full max-w-[880px] rounded-xl bg-[var(--bid-surface)] shadow-[var(--bid-shadow-lg)]">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--bid-border)] px-5 py-4">
          <div className="min-w-0">
            <h2 id="titulo-arte-post" className="text-[16px] font-semibold text-[var(--bid-text)]">{titulo}</h2>
            <p className="mt-0.5 text-[13px] text-[var(--bid-muted)]">
              {descricao ?? 'Feita com os dados do cadastro. Se quiser, troque o selo ou as fotos; depois é só baixar.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[var(--bid-muted)] hover:bg-[var(--bid-surface-3)]"
          >
            <X size={18} aria-hidden />
          </button>
        </div>
        <div className="p-4 sm:p-5">
          <ArteImovel imovelId={imovelId} />
        </div>
      </div>
    </div>
  )
}
