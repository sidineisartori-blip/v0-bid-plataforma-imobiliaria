import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { buscarMarca, buscarSite } from '@/lib/site/vitrine'
import { MolduraSite } from '@/components/site-imobiliaria/Estrutura'

export const revalidate = 300

type P = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params
  const [site, marca] = await Promise.all([buscarSite(slug), buscarMarca(slug)])
  if (!site) return {}
  const descricao = `Imóveis à venda e para alugar${site.cidade ? ` em ${site.cidade} e região` : ''}. ${site.nome}${site.creci ? ` — CRECI ${site.creci}` : ''}.`
  return {
    title: { absolute: `${site.nome} — Imóveis à venda e para alugar`, template: `%s | ${site.nome}` },
    description: descricao,
    ...(marca.icone_url ? { icons: { icon: marca.icone_url, apple: marca.icone_url } } : {}),
    openGraph: { siteName: site.nome, title: site.nome, description: descricao, type: 'website', locale: 'pt_BR' },
  }
}

export default async function LayoutSite({ params, children }: P & { children: React.ReactNode }) {
  const { slug } = await params
  const [site, marca] = await Promise.all([buscarSite(slug), buscarMarca(slug)])
  if (!site) notFound()
  return (
    <MolduraSite site={site} marca={marca}>
      {children}
    </MolduraSite>
  )
}
