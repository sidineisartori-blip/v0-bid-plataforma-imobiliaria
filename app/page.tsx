import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowRight, Building2, Handshake, KeyRound, MapPin, SearchCheck, UsersRound } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import HomePublica from '@/components/home/HomePublica'
import { MolduraBID } from '@/components/bid-site/MolduraBID'
import { CartaoCorretor, CartaoImovelBID } from '@/components/bid-site/Cartoes'
import { buscarCredenciados, buscarVitrineBID } from '@/lib/site/vitrine'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'BID — Balcão Imobiliário Digital',
  description:
    'Imóveis de corretores credenciados em um só lugar. Diga o que você procura ou anuncie seu imóvel: os corretores do BID cruzam sua necessidade com o mercado.',
}

const COMO = [
  {
    I: SearchCheck,
    t: 'Para quem procura imóvel',
    d: 'Diga o que precisa uma vez só. Os corretores credenciados cruzam o seu pedido com os imóveis de toda a plataforma e falam com você.',
  },
  {
    I: KeyRound,
    t: 'Para quem quer vender ou alugar',
    d: 'Seu imóvel chega aos clientes que procuram algo parecido, e você acompanha visitas e propostas com o seu corretor.',
  },
  {
    I: Handshake,
    t: 'Para o corretor',
    d: 'Um balcão comum: imóveis e pedidos compartilhados em parceria entre corretores, e um site próprio com a sua carteira.',
  },
]

// Home pública do BID (PRD 3.1/3.3): o que é a plataforma, imóveis e corretores
// credenciados (0054) e o formulário de pedido/anúncio. Corretor logado vai ao painel.
export default async function RootPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (user) redirect('/dashboard')

  const [corretores, imoveis] = await Promise.all([buscarCredenciados(), buscarVitrineBID()])
  const destaques = imoveis.filter((i) => (i.image_urls?.length ?? 0) > 0).slice(0, 8)
  const cidades = new Set(imoveis.map((i) => i.cidade)).size

  return (
    <MolduraBID>
      <section className="bg-[var(--im-bg-2)]">
        <div className="max-w-6xl mx-auto px-4 py-14 md:py-20 grid gap-10 md:grid-cols-2 items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-[var(--im-pri)]">Balcão Imobiliário Digital</p>
            <h1 className="mt-3 text-4xl md:text-5xl font-bold tracking-tight text-[var(--im-ink)] leading-[1.1]">
              Os imóveis de vários corretores, em um só balcão.
            </h1>
            <p className="mt-5 text-lg leading-relaxed">
              No BID, corretores credenciados reúnem os seus imóveis e os pedidos dos clientes. Você encontra mais opções e
              é atendido por um profissional com CRECI.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/vitrine" className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[var(--im-pri)] hover:bg-[var(--im-pri-esc)] text-white font-semibold">
                Ver imóveis <ArrowRight className="w-4 h-4" aria-hidden />
              </Link>
              <Link href="#pedido" className="inline-flex items-center h-12 px-6 rounded-full border border-[var(--im-borda)] bg-white text-[var(--im-ink)] font-semibold hover:shadow-sm">
                Pedir um imóvel ou anunciar
              </Link>
            </div>
          </div>
          {imoveis.length > 0 && (
          <dl className="grid grid-cols-3 gap-3">
            {[
              { n: imoveis.length, r: imoveis.length === 1 ? 'imóvel' : 'imóveis', I: Building2 },
              { n: corretores.length, r: corretores.length === 1 ? 'corretor credenciado' : 'corretores credenciados', I: UsersRound },
              { n: cidades, r: cidades === 1 ? 'cidade' : 'cidades', I: MapPin },
            ].map(({ n, r, I }) => (
              <div key={r} className="rounded-2xl bg-white border border-[var(--im-borda)] p-4 md:p-5">
                <I className="w-6 h-6 text-[var(--im-pri)]" aria-hidden />
                <dt className="sr-only">{r}</dt>
                <dd className="mt-3 text-3xl font-bold text-[var(--im-ink)]">{n}</dd>
                <dd className="text-xs md:text-sm text-[var(--im-muted)]">{r}</dd>
              </div>
            ))}
          </dl>
          )}
        </div>
      </section>

      <section id="como-funciona" className="max-w-6xl mx-auto px-4 py-16 scroll-mt-28">
        <h2 className="text-3xl font-bold tracking-tight text-[var(--im-ink)]">Como o BID funciona</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {COMO.map(({ I, t, d }) => (
            <div key={t} className="rounded-2xl border border-[var(--im-borda)] p-6">
              <I className="w-7 h-7 text-[var(--im-pri)]" aria-hidden />
              <h3 className="mt-4 text-lg font-semibold text-[var(--im-ink)]">{t}</h3>
              <p className="mt-2 leading-relaxed">{d}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm text-[var(--im-muted)]">
          Seus dados de contato só são passados a outro corretor quando há interesse dos dois lados.
        </p>
      </section>

      {destaques.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 pb-16">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-[var(--im-ink)]">Imóveis na plataforma</h2>
              <p className="mt-1 text-[var(--im-muted)]">Os mais recentes dos corretores credenciados</p>
            </div>
            <Link href="/vitrine" className="shrink-0 text-sm font-semibold text-[var(--im-pri)] hover:underline">Ver todos</Link>
          </div>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {destaques.map((i) => <CartaoImovelBID key={i.id} i={i} />)}
          </div>
        </section>
      )}

      <section className="bg-[var(--im-bg-2)]">
        <div className="max-w-6xl mx-auto px-4 py-16">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-[var(--im-ink)]">Corretores credenciados</h2>
              <p className="mt-1 text-[var(--im-muted)]">Profissionais com CRECI conferido pelo BID</p>
            </div>
            <Link href="/corretores" className="shrink-0 text-sm font-semibold text-[var(--im-pri)] hover:underline">Ver todos</Link>
          </div>
          {corretores.length > 0 ? (
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {corretores.slice(0, 6).map((c) => <CartaoCorretor key={c.slug} c={c} />)}
            </div>
          ) : (
            <p className="mt-6 rounded-2xl bg-white border border-[var(--im-borda)] p-6">Os primeiros corretores credenciados aparecem aqui em breve.</p>
          )}
        </div>
      </section>

      <section id="pedido" className="max-w-6xl mx-auto px-4 py-16 scroll-mt-28">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-3xl font-bold tracking-tight text-[var(--im-ink)]">Peça o imóvel que procura ou anuncie o seu</h2>
          <p className="mt-3">Leva poucos minutos. Um corretor credenciado retorna para você.</p>
        </div>
        <div className="mt-8">
          <HomePublica embutido />
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 pb-16">
        <div className="rounded-3xl bg-[var(--im-ink)] text-white p-8 md:p-12 grid gap-6 md:grid-cols-[1fr_auto] items-center">
          <div>
            <h2 className="text-2xl md:text-3xl font-bold text-white">É corretor? Venha para o BID.</h2>
            <p className="mt-2 text-white/80">Credencie-se, trabalhe em parceria e tenha um site próprio com os seus imóveis.</p>
          </div>
          <Link href="/cadastro" className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-white text-[var(--im-ink)] font-semibold">
            Quero me credenciar <ArrowRight className="w-4 h-4" aria-hidden />
          </Link>
        </div>
      </section>
    </MolduraBID>
  )
}
