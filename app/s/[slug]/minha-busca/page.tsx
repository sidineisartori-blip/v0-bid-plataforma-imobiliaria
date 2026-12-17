import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BellRing, Pencil, Search } from 'lucide-react'
import { buscarSite, linkWhatsApp } from '@/lib/site/vitrine'
import { EntrarCliente } from '@/components/site-imobiliaria/EntrarCliente'

export const metadata: Metadata = { title: 'Minha busca', robots: { index: false } }

export default async function MinhaBusca({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const site = await buscarSite(slug)
  if (!site) notFound()
  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-10 grid gap-10 lg:grid-cols-[1fr_420px] items-start">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wider text-[var(--im-pri)]">Área do cliente</p>
        <h1 className="mt-1 text-3xl sm:text-4xl font-bold text-[var(--im-ink)] tracking-tight">Acompanhe a sua busca de imóvel</h1>
        <p className="mt-3 text-lg text-[var(--im-txt)] max-w-xl">Para quem já fez um pedido com a {site.nome}. Sem senha: mandamos um link pessoal no seu WhatsApp.</p>
        <ul className="mt-7 space-y-4">
          {[
            { I: Search, t: 'Veja os imóveis selecionados para você', d: 'Todos os que combinam com o seu pedido, num só lugar.' },
            { I: Pencil, t: 'Mude o que procura quando quiser', d: 'Tipo, cidade, bairros, quartos e valor, com poucos toques.' },
            { I: BellRing, t: 'Pause ou retome a busca', d: 'Encontrou ou quer dar um tempo? Encerre e volte quando quiser.' },
          ].map(({ I, t, d }) => (
            <li key={t} className="flex gap-3">
              <span className="grid place-items-center w-10 h-10 shrink-0 rounded-xl bg-[var(--im-pri-claro)] text-[var(--im-pri)]"><I className="w-5 h-5" aria-hidden /></span>
              <span><span className="block font-semibold text-[var(--im-ink)]">{t}</span><span className="text-[var(--im-txt)]">{d}</span></span>
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-3xl border border-[var(--im-borda)] bg-white p-6 sm:p-7 shadow-sm">
        <EntrarCliente slug={slug} whatsCorretor={linkWhatsApp(site.telefone, 'Olá! Quero o link para acompanhar a minha busca de imóvel.')} />
      </div>
    </section>
  )
}
