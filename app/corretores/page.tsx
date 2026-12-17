import Link from 'next/link'
import type { Metadata } from 'next'
import { MolduraBID } from '@/components/bid-site/MolduraBID'
import { CartaoCorretor } from '@/components/bid-site/Cartoes'
import { buscarCredenciados } from '@/lib/site/vitrine'

export const revalidate = 300

export const metadata: Metadata = {
  title: 'Corretores credenciados — BID Balcão Imobiliário Digital',
  description: 'Corretores de imóveis com CRECI conferido que participam do BID.',
}

export default async function CorretoresBID() {
  const lista = await buscarCredenciados()
  return (
    <MolduraBID>
      <section className="max-w-6xl mx-auto px-4 py-10">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-[var(--im-ink)]">Corretores credenciados</h1>
        <p className="mt-2 max-w-2xl">
          Todos têm CRECI conferido pelo BID e trabalham em parceria: o imóvel de um corretor pode ser oferecido ao cliente
          de outro, com regras combinadas entre eles.
        </p>
        {lista.length > 0 ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {lista.map((c) => <CartaoCorretor key={c.slug} c={c} />)}
          </div>
        ) : (
          <p className="mt-8 rounded-2xl bg-[var(--im-bg-2)] p-6">Os primeiros corretores credenciados aparecem aqui em breve.</p>
        )}
        <div className="mt-12 rounded-2xl border border-[var(--im-borda)] p-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-[var(--im-ink)] font-semibold">É corretor e quer participar?</p>
          <Link href="/cadastro" className="inline-flex h-11 items-center px-6 rounded-full bg-[var(--im-pri)] text-white font-semibold">Quero me credenciar</Link>
        </div>
      </section>
    </MolduraBID>
  )
}
