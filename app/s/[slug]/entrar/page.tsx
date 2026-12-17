import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight, Briefcase, Home, Search } from 'lucide-react'
import { buscarSite } from '@/lib/site/vitrine'
import { baseSite } from '@/lib/site/dominios'

export const metadata: Metadata = { title: 'Entrar', robots: { index: false } }

export default async function Entrar({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const site = await buscarSite(slug)
  if (!site) notFound()
  const opcoes = [
    { I: Search, t: 'Procuro imóvel', d: 'Acompanhe sua busca, veja os imóveis selecionados para você e mude o que procura.', href: `${baseSite(slug)}/minha-busca` },
    { I: Home, t: 'Sou proprietário', d: 'Veja o relatório do seu imóvel anunciado: visualizações, contatos, visitas e propostas.', href: `${baseSite(slug)}/meu-imovel` },
    { I: Briefcase, t: 'Sou corretor', d: 'Acesse o painel do BID para gerenciar imóveis, clientes e o seu site.', href: '/login' },
  ]
  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-10">
      <h1 className="text-3xl sm:text-4xl font-bold text-[var(--im-ink)] tracking-tight">Entrar</h1>
      <p className="mt-2 text-lg text-[var(--im-txt)]">Escolha como você usa o site da {site.nome}.</p>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {opcoes.map(({ I, t, d, href }) => (
          <Link key={t} href={href} className="group rounded-3xl border border-[var(--im-borda)] bg-white p-6 hover:border-[var(--im-pri)] hover:shadow-sm transition-all flex flex-col">
            <span className="grid place-items-center w-12 h-12 rounded-2xl bg-[var(--im-pri-claro)] text-[var(--im-pri)]"><I className="w-6 h-6" aria-hidden /></span>
            <span className="mt-4 text-xl font-bold text-[var(--im-ink)]">{t}</span>
            <span className="mt-1 text-[var(--im-txt)]">{d}</span>
            <span className="mt-auto pt-5 inline-flex items-center gap-1.5 font-semibold text-[var(--im-pri)] group-hover:gap-2.5 transition-all">Entrar <ArrowRight className="w-4 h-4" aria-hidden /></span>
          </Link>
        ))}
      </div>
    </section>
  )
}
