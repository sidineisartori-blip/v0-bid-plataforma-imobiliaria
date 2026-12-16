'use client'

import { useCallback, useEffect, useState } from 'react'
import Image from 'next/image'
import { ChevronLeft, ChevronRight, Grid2x2, Home, Play, X } from 'lucide-react'

export function GaleriaImovel({ fotos, titulo, video }: { fotos: string[]; titulo: string; video?: string | null }) {
  const [aberta, setAberta] = useState<number | null>(null)

  const fechar = useCallback(() => setAberta(null), [])
  const passo = useCallback((d: number) => setAberta((a) => (a === null ? a : (a + d + fotos.length) % fotos.length)), [fotos.length])

  useEffect(() => {
    if (aberta === null) return
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fechar()
      if (e.key === 'ArrowRight') passo(1)
      if (e.key === 'ArrowLeft') passo(-1)
    }
    document.addEventListener('keydown', tecla)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', tecla)
      document.body.style.overflow = ''
    }
  }, [aberta, fechar, passo])

  if (fotos.length === 0) {
    return (
      <div className="aspect-[16/7] rounded-3xl bg-[var(--im-bg-2)] grid place-items-center text-[var(--im-muted)]">
        <div className="text-center">
          <Home className="w-10 h-10 mx-auto" aria-hidden />
          <p className="mt-2 text-sm">Fotos em breve</p>
        </div>
      </div>
    )
  }

  const laterais = fotos.slice(1, 5)

  return (
    <>
      <div className="relative grid grid-cols-1 md:grid-cols-4 md:grid-rows-2 gap-2 h-[300px] sm:h-[420px] md:h-[460px] rounded-3xl overflow-hidden">
        <button type="button" onClick={() => setAberta(0)} className={`relative md:row-span-2 bg-[var(--im-bg-2)] ${laterais.length ? "md:col-span-2" : "md:col-span-4"}`} aria-label="Abrir fotos">
          <Image src={fotos[0]} alt={titulo} fill priority sizes="(max-width: 768px) 100vw, 50vw" className="object-cover hover:brightness-95 transition" />
        </button>
        {laterais.map((f, k) => (
          <button
            key={f}
            type="button"
            onClick={() => setAberta(k + 1)}
            className={`relative hidden md:block bg-[var(--im-bg-2)] ${encaixe(laterais.length, k)}`}
            aria-label={`Abrir foto ${k + 2}`}
          >
            <Image src={f} alt={`${titulo} — foto ${k + 2}`} fill sizes="25vw" className="object-cover hover:brightness-95 transition" />
          </button>
        ))}
        <div className="absolute bottom-4 left-4 flex gap-2">
          <button
            type="button"
            onClick={() => setAberta(0)}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-white text-sm font-semibold text-[var(--im-ink)] shadow"
          >
            <Grid2x2 className="w-4 h-4" aria-hidden /> {fotos.length} {fotos.length === 1 ? 'foto' : 'fotos'}
          </button>
          {video && (
            <a
              href={video}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-white text-sm font-semibold text-[var(--im-ink)] shadow"
            >
              <Play className="w-4 h-4" aria-hidden /> Vídeo
            </a>
          )}
        </div>
      </div>

      {aberta !== null && (
        <div role="dialog" aria-modal="true" aria-label="Fotos do imóvel" className="fixed inset-0 z-50 bg-black/95 flex flex-col">
          <div className="flex items-center justify-between px-4 h-14 text-white/90 text-sm">
            <span>
              {aberta + 1} / {fotos.length}
            </span>
            <button type="button" onClick={fechar} aria-label="Fechar" className="w-10 h-10 grid place-items-center rounded-full hover:bg-white/10">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="relative flex-1">
            <Image src={fotos[aberta]} alt={`${titulo} — foto ${aberta + 1}`} fill sizes="100vw" className="object-contain" />
            {fotos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => passo(-1)}
                  aria-label="Foto anterior"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-12 h-12 grid place-items-center rounded-full bg-white/15 hover:bg-white/25 text-white"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={() => passo(1)}
                  aria-label="Próxima foto"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-12 h-12 grid place-items-center rounded-full bg-white/15 hover:bg-white/25 text-white"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}
          </div>
          <div className="flex gap-2 overflow-x-auto sem-barra px-4 py-3">
            {fotos.map((f, k) => (
              <button
                key={f}
                type="button"
                onClick={() => setAberta(k)}
                className={`relative shrink-0 w-20 h-14 rounded-md overflow-hidden ${k === aberta ? 'ring-2 ring-white' : 'opacity-60 hover:opacity-100'}`}
                aria-label={`Ver foto ${k + 1}`}
              >
                <Image src={f} alt="" fill sizes="80px" className="object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

/** Preenche a grade 2x2 ao lado da foto principal quando há menos de 4 fotos extras. */
function encaixe(total: number, k: number): string {
  if (total === 1) return 'md:col-span-2 md:row-span-2'
  if (total === 2) return 'md:row-span-2'
  if (total === 3 && k === 2) return 'md:col-span-2'
  return ''
}
