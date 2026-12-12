'use client'

/**
 * Capa do site: passa os banners/vídeos cadastrados no painel e depois os imóveis em destaque,
 * com a busca fixa por cima (à esquerda) e um cartão com o resumo do slide (à direita).
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Bath, BedDouble, Car, ChevronLeft, ChevronRight, Pause, Play, Ruler } from 'lucide-react'

export type Slide =
  | {
      tipo: 'imovel'
      id: string
      foto: string
      href: string
      rotulo: string
      local: string
      preco: string
      quartos: number | null
      banheiros: number | null
      vagas: number | null
      area: string | null
    }
  | {
      tipo: 'banner'
      id: string
      midia: 'imagem' | 'video'
      url: string
      titulo: string | null
      subtitulo: string | null
      botao: { rotulo: string; href: string; externo: boolean } | null
    }

const TEMPO_FOTO = 6500
const TEMPO_MAX_VIDEO = 30000

export function CapaRotativa({ slides, children }: { slides: Slide[]; children: React.ReactNode }) {
  const [atual, setAtual] = useState(0)
  const [pausado, setPausado] = useState(false)
  const movimentoReduzido = useSyncExternalStore(assinarMovimento, lerMovimento, () => false)
  const videos = useRef<Record<string, HTMLVideoElement | null>>({})
  const total = slides.length

  const ir = useCallback((n: number) => setAtual(((n % total) + total) % total), [total])

  // Avanço automático: foto por tempo fixo; vídeo até terminar (com teto)
  const slide = slides[atual]
  useEffect(() => {
    if (total < 2 || pausado || movimentoReduzido) return
    const ehVideo = slide?.tipo === 'banner' && slide.midia === 'video'
    const t = setTimeout(() => ir(atual + 1), ehVideo ? TEMPO_MAX_VIDEO : TEMPO_FOTO)
    return () => clearTimeout(t)
  }, [atual, pausado, movimentoReduzido, total, slide, ir])

  // Só o vídeo do slide atual toca
  useEffect(() => {
    for (const [id, v] of Object.entries(videos.current)) {
      if (!v) continue
      if (slide?.id === id && !pausado) {
        v.currentTime = 0
        v.play().catch(() => {})
      } else v.pause()
    }
  }, [slide, pausado])

  if (total === 0) {
    return (
      <section className="relative bg-[var(--im-ink)]">
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-16 min-h-[560px] flex items-center">{children}</div>
      </section>
    )
  }

  return (
    <section className="relative overflow-hidden" aria-roledescription="carrossel" aria-label="Destaques">
      {/* Fundo: todas as mídias empilhadas, só a atual visível */}
      <div className="absolute inset-0 bg-[var(--im-ink)]">
        {slides.map((s, k) => {
          const visivel = k === atual
          const classe = `absolute inset-0 transition-opacity duration-1000 ${visivel ? 'opacity-100' : 'opacity-0'}`
          if (s.tipo === 'banner' && s.midia === 'video') {
            return (
              <video
                key={s.id}
                ref={(el) => {
                  videos.current[s.id] = el
                }}
                src={s.url}
                muted
                playsInline
                preload={k === 0 ? 'auto' : 'metadata'}
                onEnded={() => ir(atual + 1)}
                className={`${classe} w-full h-full object-cover`}
                aria-hidden={!visivel}
              />
            )
          }
          const src = s.tipo === 'imovel' ? s.foto : s.url
          return (
            <div key={s.id} className={classe} aria-hidden={!visivel}>
              <Image
                src={src}
                alt=""
                fill
                priority={k === 0}
                sizes="100vw"
                className={`object-cover ${visivel && !movimentoReduzido ? 'scale-105 transition-transform duration-[7000ms] ease-out' : 'scale-100'}`}
              />
            </div>
          )
        })}
        <div className="absolute inset-0 bg-gradient-to-r from-black/45 via-black/15 to-black/30" />
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-16 min-h-[600px] flex flex-col md:flex-row md:items-center gap-6">
        <div className="md:flex-1">{children}</div>

        {/* Cartão do slide atual */}
        <div className="md:self-end md:w-[360px]" aria-live="polite">
          <CartaoSlide slide={slide} />
          {total > 1 && (
            <div className="mt-3 flex items-center justify-between gap-3">
              <div className="flex gap-1.5" role="tablist" aria-label="Escolher destaque">
                {slides.map((s, k) => (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={k === atual}
                    aria-label={`Destaque ${k + 1} de ${total}`}
                    onClick={() => ir(k)}
                    className={`h-1.5 rounded-full transition-all ${k === atual ? 'w-7 bg-white' : 'w-3 bg-white/50 hover:bg-white/80'}`}
                  />
                ))}
              </div>
              <div className="flex gap-1.5">
                <BotaoRedondo rotulo={pausado ? 'Continuar' : 'Pausar'} onClick={() => setPausado((p) => !p)}>
                  {pausado ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </BotaoRedondo>
                <BotaoRedondo rotulo="Anterior" onClick={() => ir(atual - 1)}>
                  <ChevronLeft className="w-4 h-4" />
                </BotaoRedondo>
                <BotaoRedondo rotulo="Próximo" onClick={() => ir(atual + 1)}>
                  <ChevronRight className="w-4 h-4" />
                </BotaoRedondo>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

function BotaoRedondo({ rotulo, onClick, children }: { rotulo: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      onClick={onClick}
      className="w-9 h-9 grid place-items-center rounded-full bg-white/90 hover:bg-white text-[var(--im-ink)] shadow"
    >
      {children}
    </button>
  )
}

function CartaoSlide({ slide }: { slide: Slide }) {
  if (slide.tipo === 'banner') {
    if (!slide.titulo && !slide.subtitulo && !slide.botao) return null
    const botao = slide.botao
    return (
      <div className="rounded-2xl bg-white/95 backdrop-blur p-5 shadow-xl">
        {slide.titulo && <p className="text-xl font-bold text-[var(--im-ink)] leading-tight">{slide.titulo}</p>}
        {slide.subtitulo && <p className="mt-1.5 text-[15px] text-[var(--im-txt)] leading-snug">{slide.subtitulo}</p>}
        {botao &&
          (botao.externo ? (
            <a
              href={botao.href}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--im-pri)] hover:underline"
            >
              {botao.rotulo} <ArrowRight className="w-4 h-4" aria-hidden />
            </a>
          ) : (
            <Link href={botao.href} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--im-pri)] hover:underline">
              {botao.rotulo} <ArrowRight className="w-4 h-4" aria-hidden />
            </Link>
          ))}
      </div>
    )
  }

  const itens = [
    slide.quartos ? { icone: BedDouble, texto: `${slide.quartos} ${slide.quartos === 1 ? 'quarto' : 'quartos'}` } : null,
    slide.banheiros ? { icone: Bath, texto: `${slide.banheiros} ${slide.banheiros === 1 ? 'banheiro' : 'banheiros'}` } : null,
    slide.vagas ? { icone: Car, texto: `${slide.vagas} ${slide.vagas === 1 ? 'vaga' : 'vagas'}` } : null,
    slide.area ? { icone: Ruler, texto: slide.area } : null,
  ].filter(Boolean) as { icone: typeof Ruler; texto: string }[]

  return (
    <Link href={slide.href} className="group block rounded-2xl bg-white/95 backdrop-blur p-5 shadow-xl hover:bg-white transition-colors">
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--im-pri)]">{slide.rotulo}</p>
      <p className="mt-1 text-lg font-bold text-[var(--im-ink)] leading-tight">{slide.local}</p>
      {itens.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-[var(--im-txt)]">
          {itens.map(({ icone: Icone, texto }) => (
            <li key={texto} className="inline-flex items-center gap-1.5">
              <Icone className="w-4 h-4 text-[var(--im-muted)]" aria-hidden /> {texto}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex items-end justify-between gap-3">
        <p className="text-2xl font-bold text-[var(--im-ink)] tracking-tight">{slide.preco}</p>
        <span className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--im-pri)] group-hover:gap-2 transition-all">
          Ver imóvel <ArrowRight className="w-4 h-4" aria-hidden />
        </span>
      </div>
    </Link>
  )
}

const MQ = '(prefers-reduced-motion: reduce)'
function assinarMovimento(cb: () => void) {
  const mq = window.matchMedia(MQ)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}
function lerMovimento() {
  return window.matchMedia(MQ).matches
}
