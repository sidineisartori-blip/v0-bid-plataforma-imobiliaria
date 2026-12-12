import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Camera, Handshake, LineChart } from 'lucide-react'
import { buscarCatalogo, buscarSite, montarOpcoes } from '@/lib/site/vitrine'
import { FormAnunciar } from '@/components/site-imobiliaria/FormAnunciar'

export const metadata: Metadata = { title: 'Anunciar meu imóvel' }

export default async function Anunciar({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const [site, catalogo] = await Promise.all([buscarSite(slug), buscarCatalogo(slug)])
  if (!site) notFound()
  const { cidades } = montarOpcoes(catalogo)

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-10">
      <h1 className="text-3xl sm:text-4xl font-bold text-[var(--im-ink)] tracking-tight">Anuncie seu imóvel com a {site.nome}</h1>
      <p className="mt-3 text-lg text-[var(--im-txt)] max-w-2xl">Responda em menos de um minuto. Nós chamamos você no WhatsApp para os próximos passos.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          { icone: LineChart, t: 'Avaliação do preço', d: 'Comparamos com imóveis parecidos da região.' },
          { icone: Camera, t: 'Fotos e anúncio', d: 'Seu imóvel no site e nos portais.' },
          { icone: Handshake, t: 'Negociação', d: 'Atendemos os interessados e cuidamos do contrato.' },
        ].map(({ icone: I, t, d }) => (
          <div key={t} className="rounded-2xl bg-[var(--im-bg-2)] p-5">
            <I className="w-5 h-5 text-[var(--im-pri)]" aria-hidden />
            <p className="mt-3 font-semibold text-[var(--im-ink)]">{t}</p>
            <p className="text-sm text-[var(--im-txt)]">{d}</p>
          </div>
        ))}
      </div>
      <div className="mt-8">
        <FormAnunciar corretorId={site.id} cidadePadrao={site.cidade && cidades.includes(site.cidade) ? site.cidade : cidades[0] || ''} cidades={cidades} />
      </div>
    </section>
  )
}
