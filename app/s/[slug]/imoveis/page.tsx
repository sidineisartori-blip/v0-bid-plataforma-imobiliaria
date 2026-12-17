import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { SearchX } from 'lucide-react'
import { buscarCatalogo, buscarSite, filtrar, lerFiltros, montarOpcoes } from '@/lib/site/vitrine'
import { BuscaInteligente } from '@/components/site-imobiliaria/BuscaInteligente'
import { BarraFiltros } from '@/components/site-imobiliaria/BarraFiltros'
import { CardImovel } from '@/components/site-imobiliaria/CardImovel'
import { baseSite } from '@/lib/site/dominios'

type P = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

function tituloBusca(sp: Record<string, string | string[] | undefined>) {
  const f = lerFiltros(sp)
  const tipo = f.tipo ? `${f.tipo}s` : 'Imóveis'
  const onde = f.bairro ? ` em ${f.bairro}` : f.cidade ? ` em ${f.cidade}` : ''
  return `${tipo} ${f.negocio === 'comprar' ? 'à venda' : 'para alugar'}${onde}`
}

export async function generateMetadata({ searchParams }: P): Promise<Metadata> {
  return { title: tituloBusca(await searchParams) }
}

export default async function BuscaImoveis({ params, searchParams }: P) {
  const [{ slug }, sp] = await Promise.all([params, searchParams])
  const [site, catalogo] = await Promise.all([buscarSite(slug), buscarCatalogo(slug)])
  const opcoes = montarOpcoes(catalogo)
  const filtros = lerFiltros(sp)
  const lista = filtrar(catalogo, filtros)

  return (
    <>
      <Suspense>
        <BarraFiltros slug={slug} opcoes={opcoes} />
      </Suspense>
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">
        <h1 className="text-2xl sm:text-[28px] font-bold text-[var(--im-ink)] tracking-tight">{tituloBusca(sp)}</h1>
        <p className="text-[var(--im-muted)]">
          {lista.length} {lista.length === 1 ? 'imóvel encontrado' : 'imóveis encontrados'}
        </p>

        {lista.length === 0 ? (
          <div className="mt-12 text-center rounded-3xl bg-[var(--im-bg-2)] py-16 px-6">
            <SearchX className="w-10 h-10 mx-auto text-[var(--im-muted)]" aria-hidden />
            <p className="mt-4 text-lg font-semibold text-[var(--im-ink)]">Nenhum imóvel com esses filtros agora</p>
            <p className="mt-1 text-[var(--im-txt)]">Tire algum filtro ou conte o que você procura que avisamos quando aparecer.</p>
            <Link
              href={`${baseSite(slug)}/imoveis?negocio=${filtros.negocio}`}
              className="mt-6 inline-flex h-11 px-6 items-center rounded-full bg-[var(--im-pri)] text-white font-semibold"
            >
              Ver todos os imóveis
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {lista.map((i) => (
              <CardImovel key={i.id} imovel={i} slug={slug} negocio={filtros.negocio} />
            ))}
          </div>
        )}

        {site && (
          <div className="mt-14">
            <BuscaInteligente corretorId={site.id} opcoes={opcoes} cidadePadrao={filtros.cidade} variante="faixa" />
          </div>
        )}
      </section>
    </>
  )
}
