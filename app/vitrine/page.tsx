import Link from 'next/link'
import type { Metadata } from 'next'
import { MolduraBID } from '@/components/bid-site/MolduraBID'
import { CartaoImovelBID } from '@/components/bid-site/Cartoes'
import { buscarVitrineBID, filtrar, lerFiltros, opcoes, type ImovelBID } from '@/lib/site/vitrine'

export const revalidate = 300

export const metadata: Metadata = {
  title: 'Imóveis — BID Balcão Imobiliário Digital',
  description: 'Imóveis à venda e para alugar dos corretores credenciados no BID.',
}

type P = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function VitrineBID({ searchParams }: P) {
  const sp = await searchParams
  const f = lerFiltros(sp)
  const todos = await buscarVitrineBID()
  const lista = filtrar(todos, f) as ImovelBID[]
  const cidades = opcoes(todos, 'cidade')
  const tipos = opcoes(todos, 'tipo_imovel')
  const chip = (ativo: boolean) =>
    `px-4 h-10 inline-flex items-center rounded-full text-sm font-semibold border ${ativo ? 'bg-[var(--im-pri)] text-white border-[var(--im-pri)]' : 'bg-white text-[var(--im-ink)] border-[var(--im-borda)] hover:border-[var(--im-muted)]'}`
  const sel = 'h-10 rounded-full border border-[var(--im-borda)] bg-white px-4 text-sm text-[var(--im-ink)]'

  return (
    <MolduraBID>
      <section className="max-w-6xl mx-auto px-4 py-10">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-[var(--im-ink)]">Imóveis na plataforma</h1>
        <p className="mt-2 text-[var(--im-muted)]">Cada imóvel abre no site do corretor que cuida dele.</p>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <Link href={`/vitrine?negocio=comprar`} className={chip(f.negocio === 'comprar')}>Comprar</Link>
          <Link href={`/vitrine?negocio=alugar`} className={chip(f.negocio === 'alugar')}>Alugar</Link>
          <form action="/vitrine" className="flex flex-wrap gap-2">
            <input type="hidden" name="negocio" value={f.negocio} />
            <select name="cidade" defaultValue={f.cidade ?? ''} className={sel} aria-label="Cidade">
              <option value="">Todas as cidades</option>
              {cidades.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select name="tipo" defaultValue={f.tipo ?? ''} className={sel} aria-label="Tipo de imóvel">
              <option value="">Todos os tipos</option>
              {tipos.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <button type="submit" className="h-10 px-5 rounded-full bg-[var(--im-ink)] text-white text-sm font-semibold">Filtrar</button>
          </form>
        </div>

        <p className="mt-6 text-sm text-[var(--im-muted)]">
          {lista.length} {lista.length === 1 ? 'imóvel encontrado' : 'imóveis encontrados'}
        </p>
        {lista.length > 0 ? (
          <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {lista.slice(0, 120).map((i) => <CartaoImovelBID key={i.id} i={i} />)}
          </div>
        ) : (
          <div className="mt-4 rounded-2xl bg-[var(--im-bg-2)] p-8">
            <p className="text-[var(--im-ink)] font-semibold">Nenhum imóvel com esses filtros agora.</p>
            <p className="mt-1">Deixe o seu pedido: um corretor credenciado avisa quando aparecer.</p>
            <Link href="/#pedido" className="mt-4 inline-flex h-11 items-center px-6 rounded-full bg-[var(--im-pri)] text-white font-semibold">Pedir este imóvel</Link>
          </div>
        )}
      </section>
    </MolduraBID>
  )
}
