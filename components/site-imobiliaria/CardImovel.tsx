'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Home } from 'lucide-react'
import {
  type ImovelCard,
  type Negocio,
  area,
  caminhoImovel,
  formatarNumero,
  localImovel,
  moeda,
  negocioPadrao,
  precoPara,
} from '@/lib/site/vitrine'

export function CardImovel({
  imovel,
  slug,
  negocio,
  href: hrefFixo,
  corretor,
}: {
  imovel: ImovelCard
  slug: string
  negocio?: Negocio
  /** endereço completo (vitrine do BID aponta para o site do corretor) */
  href?: string
  /** nome do corretor, mostrado na vitrine do BID */
  corretor?: string
}) {
  const fotos = imovel.image_urls || []
  const [i, setI] = useState(0)
  const n = negocio ?? negocioPadrao(imovel)
  const preco = precoPara(imovel, n)
  const href = hrefFixo ?? caminhoImovel(slug, imovel)
  const a = area(imovel)

  const mudar = (e: React.MouseEvent, passo: number) => {
    e.preventDefault()
    e.stopPropagation()
    setI((atual) => (atual + passo + fotos.length) % fotos.length)
  }

  const resumo = [
    a ? `${formatarNumero(a)} m²` : null,
    imovel.quartos ? `${imovel.quartos} ${imovel.quartos === 1 ? 'quarto' : 'quartos'}` : null,
    imovel.vagas ? `${imovel.vagas} ${imovel.vagas === 1 ? 'vaga' : 'vagas'}` : null,
  ].filter(Boolean)

  return (
    <Link href={href} className="group block rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--im-pri)]">
      <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-[var(--im-bg-2)]">
        {fotos.length > 0 ? (
          <Image
            src={fotos[i]}
            alt={imovel.titulo}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover group-hover:scale-[1.02] transition-transform duration-500"
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center text-[var(--im-muted)]">
            <Home className="w-10 h-10" aria-hidden />
          </div>
        )}
        {imovel.lancamento && (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white text-xs font-semibold text-[var(--im-ink)] shadow-sm">
            Lançamento
          </span>
        )}
        {fotos.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Foto anterior"
              onClick={(e) => mudar(e, -1)}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 grid place-items-center rounded-full bg-white/90 text-[var(--im-ink)] opacity-0 group-hover:opacity-100 transition-opacity shadow"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Próxima foto"
              onClick={(e) => mudar(e, 1)}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 grid place-items-center rounded-full bg-white/90 text-[var(--im-ink)] opacity-0 group-hover:opacity-100 transition-opacity shadow"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <div className="absolute bottom-2.5 inset-x-0 flex justify-center gap-1">
              {fotos.slice(0, 6).map((_, k) => (
                <span key={k} className={`w-1.5 h-1.5 rounded-full ${k === i ? 'bg-white' : 'bg-white/50'}`} />
              ))}
            </div>
          </>
        )}
      </div>
      <div className="pt-3 px-0.5">
        <p className="text-xs text-[var(--im-muted)] line-clamp-1">
          {imovel.tipo_imovel} {n === 'comprar' ? 'à venda' : 'para alugar'}
          {imovel.codigo ? ` · Cód. ${imovel.codigo.replace(/_.*$/, '')}` : ''}
        </p>
        <p className="mt-1 text-xl font-bold text-[var(--im-ink)] tracking-tight">
          {moeda(preco)}
          {n === 'alugar' && preco ? <span className="text-sm font-medium text-[var(--im-muted)]">/mês</span> : null}
        </p>
        {imovel.valor_condominio ? (
          <p className="text-xs text-[var(--im-muted)]">{moeda(imovel.valor_condominio)} condomínio</p>
        ) : null}
        {resumo.length > 0 && <p className="mt-2 text-sm font-medium text-[var(--im-ink)]">{resumo.join(' · ')}</p>}
        <p className="text-sm text-[var(--im-txt)] line-clamp-1">{localImovel(imovel)}</p>
        {corretor && <p className="mt-1 text-xs font-medium text-[var(--im-pri)] line-clamp-1">{corretor}</p>}
      </div>
    </Link>
  )
}
