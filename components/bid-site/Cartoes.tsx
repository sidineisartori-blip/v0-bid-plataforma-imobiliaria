import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, BadgeCheck } from 'lucide-react'
import { CardImovel } from '@/components/site-imobiliaria/CardImovel'
import { baseSite } from '@/lib/site/dominios'
import { capitalizar, caminhoImovel, linkNoSiteDoCorretor, type Credenciado, type ImovelBID } from '@/lib/site/vitrine'

/** Card de um corretor credenciado: leva ao site dele. */
export function CartaoCorretor({ c }: { c: Credenciado }) {
  const href = linkNoSiteDoCorretor(c.slug, baseSite(c.slug) || '/')
  const iniciais = c.nome.split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase()
  return (
    <Link
      href={href}
      className="group flex flex-col rounded-2xl border border-[var(--im-borda)] bg-white p-5 hover:shadow-md transition-shadow"
    >
      <div className="h-20 flex items-center">
        {c.logo_url ? (
          <Image src={c.logo_url} alt={c.nome} width={336} height={160} className="h-16 w-auto" />
        ) : (
          <span className="grid place-items-center w-14 h-14 rounded-xl bg-[var(--im-pri-claro)] text-[var(--im-pri)] font-bold">{iniciais}</span>
        )}
      </div>
      <p className="mt-3 font-semibold text-[var(--im-ink)]">{c.nome}</p>
      {c.nome !== c.corretor && <p className="text-sm text-[var(--im-txt)]">{c.corretor}</p>}
      <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--im-pri)]">
        <BadgeCheck className="w-4 h-4" aria-hidden /> CRECI {c.creci}
        {c.creci_estado ? `/${c.creci_estado}` : ''} validado
      </p>
      <p className="mt-1 text-sm text-[var(--im-muted)]">
        {c.cidade ? `${capitalizar(c.cidade)} · ` : ''}
        {c.imoveis} {c.imoveis === 1 ? 'imóvel' : 'imóveis'}
      </p>
      <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[var(--im-ink)] group-hover:text-[var(--im-pri)]">
        Ver site do corretor <ArrowRight className="w-4 h-4" aria-hidden />
      </span>
    </Link>
  )
}

/** Imóvel na vitrine do BID: abre a página do imóvel no site do corretor. */
export function CartaoImovelBID({ i }: { i: ImovelBID }) {
  return (
    <CardImovel
      imovel={i}
      slug={i.corretor_slug}
      href={linkNoSiteDoCorretor(i.corretor_slug, caminhoImovel(i.corretor_slug, i))}
      corretor={i.corretor_nome}
    />
  )
}
