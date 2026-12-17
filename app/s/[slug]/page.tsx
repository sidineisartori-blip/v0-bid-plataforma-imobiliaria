import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight, ChevronRight, FileCheck2, KeyRound, MapPinned } from 'lucide-react'
import {
  type Banner,
  type ImovelCard,
  area,
  buscarBanners,
  buscarCatalogo,
  buscarPedidos,
  buscarSite,
  caminhoImovel,
  destaquesCapa,
  ehLocacao,
  ehVenda,
  formatarNumero,
  linkWhatsApp,
  montarOpcoes,
  moeda,
  negocioPadrao,
  precoPara,
  resumoBairros,
} from '@/lib/site/vitrine'
import { CapaRotativa, type Slide } from '@/components/site-imobiliaria/CapaRotativa'
import { BuscaInteligente } from '@/components/site-imobiliaria/BuscaInteligente'
import { PedidosAbertos } from '@/components/site-imobiliaria/PedidosAbertos'
import { BuscaInicio } from '@/components/site-imobiliaria/BuscaInicio'
import { CardImovel } from '@/components/site-imobiliaria/CardImovel'
import { baseSite } from '@/lib/site/dominios'

export const revalidate = 300

export default async function InicioSite({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const [site, catalogo, banners, pedidos] = await Promise.all([
    buscarSite(slug),
    buscarCatalogo(slug),
    buscarBanners(slug),
    buscarPedidos(slug),
  ])
  if (!site) notFound()

  const venda = catalogo.filter(ehVenda)
  const locacao = catalogo.filter(ehLocacao)
  const opcoes = montarOpcoes(catalogo)
  const cidadeSede = opcoes.cidades.find((c) => catalogo.filter((i) => i.cidade === c).length > catalogo.length / 2)
  const bairros = resumoBairros(catalogo, 8)
  const base = baseSite(slug)
  const whats = linkWhatsApp(site.telefone, `Olá! Vim pelo site da ${site.nome}.`)
  const slides: Slide[] = [
    ...banners.map((b) => slideBanner(b, base, whats)),
    ...destaquesCapa(catalogo).map((i) => slideImovel(i, slug)),
  ]

  return (
    <>
      {/* Capa rotativa (banners + imóveis em destaque) com busca */}
      <CapaRotativa slides={slides}>
        <BuscaInicio slug={slug} opcoes={opcoes} cidadePadrao={cidadeSede} />
      </CapaRotativa>

      {/* Busca inteligente (comprador) + pedidos em aberto (proprietário) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-12 grid gap-5 lg:grid-cols-2">
        <BuscaInteligente corretorId={site.id} opcoes={opcoes} cidadePadrao={cidadeSede} />
        <PedidosAbertos
          slug={slug}
          corretorId={site.id}
          iniciais={pedidos}
          cidades={opcoes.cidades}
          cidadePadrao={cidadeSede || opcoes.cidades[0] || ''}
        />
      </section>

      {/* Atalhos por negócio */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-12 grid gap-4 md:grid-cols-2">
        <Link href={`${base}/imoveis?negocio=comprar`} className="group flex items-center justify-between rounded-3xl bg-[var(--im-pri-claro)] p-7 hover:shadow-md transition-shadow">
          <div>
            <p className="text-2xl font-bold text-[var(--im-ink)] tracking-tight">Comprar</p>
            <p className="mt-1 text-[var(--im-txt)]">{venda.length} imóveis à venda</p>
          </div>
          <ArrowRight className="w-6 h-6 text-[var(--im-pri)] group-hover:translate-x-1 transition-transform" aria-hidden />
        </Link>
        <Link href={`${base}/imoveis?negocio=alugar`} className="group flex items-center justify-between rounded-3xl bg-[var(--im-bg-2)] p-7 hover:shadow-md transition-shadow">
          <div>
            <p className="text-2xl font-bold text-[var(--im-ink)] tracking-tight">Alugar</p>
            <p className="mt-1 text-[var(--im-txt)]">{locacao.length > 0 ? `${locacao.length} imóveis para alugar` : 'Fale com a gente sobre locação'}</p>
          </div>
          <ArrowRight className="w-6 h-6 text-[var(--im-pri)] group-hover:translate-x-1 transition-transform" aria-hidden />
        </Link>
      </section>

      {venda.length > 0 && (
        <Vitrine titulo="Imóveis à venda" subtitulo="Os mais recentes da nossa carteira" verTodos={`${base}/imoveis?negocio=comprar`}>
          {venda.slice(0, 8).map((i) => (
            <div key={i.id} className="w-[280px] sm:w-[300px] shrink-0 snap-start">
              <CardImovel imovel={i} slug={slug} negocio="comprar" />
            </div>
          ))}
        </Vitrine>
      )}

      {locacao.length > 0 && (
        <Vitrine titulo="Imóveis para alugar" subtitulo="Prontos para morar" verTodos={`${base}/imoveis?negocio=alugar`}>
          {locacao.slice(0, 8).map((i) => (
            <div key={i.id} className="w-[280px] sm:w-[300px] shrink-0 snap-start">
              <CardImovel imovel={i} slug={slug} negocio="alugar" />
            </div>
          ))}
        </Vitrine>
      )}

      {bairros.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-16">
          <h2 className="text-2xl sm:text-[28px] font-bold text-[var(--im-ink)] tracking-tight">Bairros com mais imóveis</h2>
          <div className="mt-6 grid gap-3 grid-cols-2 md:grid-cols-4">
            {bairros.map((b) => (
              <Link
                key={`${b.cidade}-${b.bairro}`}
                href={`${base}/imoveis?negocio=comprar&cidade=${encodeURIComponent(b.cidade)}&bairro=${encodeURIComponent(b.bairro)}`}
                className="group rounded-2xl bg-[var(--im-bg-2)] p-5 hover:bg-[var(--im-pri-claro)] transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-[var(--im-ink)] leading-tight">{b.bairro}</p>
                  <ChevronRight className="w-4 h-4 text-[var(--im-muted)] shrink-0" aria-hidden />
                </div>
                <p className="text-sm text-[var(--im-muted)]">{b.cidade}</p>
                <p className="mt-5 text-sm text-[var(--im-txt)]">
                  {b.quantidade} {b.quantidade === 1 ? 'imóvel' : 'imóveis'}
                </p>
                {b.valorMedio && <p className="text-xs text-[var(--im-muted)]">Valor médio {moeda(b.valorMedio)}</p>}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Como funciona */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-20">
        <h2 className="text-2xl sm:text-[28px] font-bold text-[var(--im-ink)] tracking-tight">Do primeiro contato até a chave na mão</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {[
            { icone: MapPinned, titulo: 'Escolha e visite', texto: 'Encontre o imóvel, peça a visita pelo site ou pelo WhatsApp e escolha o melhor horário.' },
            { icone: FileCheck2, titulo: 'Documentação acompanhada', texto: 'Cuidamos da proposta, da análise e do contrato com você, sem surpresas no caminho.' },
            { icone: KeyRound, titulo: 'Chave na mão', texto: 'Acompanhamos até a entrega das chaves e seguimos por perto depois da mudança.' },
          ].map(({ icone: Icone, titulo, texto }) => (
            <div key={titulo} className="rounded-3xl border border-[var(--im-borda)] p-7">
              <span className="grid place-items-center w-12 h-12 rounded-2xl bg-[var(--im-pri-claro)] text-[var(--im-pri)]">
                <Icone className="w-6 h-6" aria-hidden />
              </span>
              <p className="mt-5 text-lg font-semibold text-[var(--im-ink)]">{titulo}</p>
              <p className="mt-2 text-[var(--im-txt)] leading-relaxed">{texto}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Anunciar */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-20">
        <div className="rounded-3xl bg-[var(--im-ink)] text-white grid md:grid-cols-2 overflow-hidden">
          <div className="p-8 sm:p-12">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight text-white">Quer vender ou alugar seu imóvel?</h2>
            <p className="mt-4 text-white/75 text-lg leading-relaxed max-w-md">
              Anuncie com a {site.nome}. Avaliamos, fotografamos e apresentamos o imóvel para quem já está procurando.
            </p>
            <Link
              href={`${base}/anunciar`}
              className="mt-8 inline-flex items-center gap-2 h-12 px-6 rounded-full bg-white text-[var(--im-ink)] font-semibold hover:bg-white/90"
            >
              Anunciar meu imóvel <ArrowRight className="w-4 h-4" aria-hidden />
            </Link>
          </div>
          <div className="relative min-h-[240px] hidden md:block">
            {venda[1]?.image_urls?.[0] && <Image src={venda[1].image_urls[0]} alt="" fill sizes="50vw" className="object-cover opacity-90" />}
          </div>
        </div>
      </section>
    </>
  )
}

function Vitrine({ titulo, subtitulo, verTodos, children }: { titulo: string; subtitulo: string; verTodos: string; children: React.ReactNode }) {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 mt-16">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-[28px] font-bold text-[var(--im-ink)] tracking-tight">{titulo}</h2>
          <p className="text-[var(--im-muted)]">{subtitulo}</p>
        </div>
        <Link href={verTodos} className="shrink-0 inline-flex items-center gap-1 text-sm font-semibold text-[var(--im-pri)] hover:underline">
          Ver todos <ArrowRight className="w-4 h-4" aria-hidden />
        </Link>
      </div>
      <div className="mt-6 -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-5 overflow-x-auto sem-barra snap-x pb-2">{children}</div>
    </section>
  )
}

function slideImovel(i: ImovelCard, slug: string): Slide {
  const n = negocioPadrao(i)
  const preco = precoPara(i, n)
  const a = area(i)
  return {
    tipo: 'imovel',
    id: i.id,
    foto: i.image_urls![0],
    href: caminhoImovel(slug, i),
    rotulo: `${i.tipo_imovel} ${n === 'comprar' ? 'à venda' : 'para alugar'}`,
    local: [i.bairro, i.cidade].filter(Boolean).join(', '),
    preco: `${moeda(preco)}${n === 'alugar' && preco ? '/mês' : ''}`,
    quartos: i.quartos,
    banheiros: i.banheiros,
    vagas: i.vagas,
    area: a ? `${formatarNumero(a)} m²` : null,
  }
}

function slideBanner(b: Banner, base: string, whats: string | null): Slide {
  const botoes = {
    ver_imoveis: { rotulo: 'Ver imóveis', href: `${base}/imoveis?negocio=comprar`, externo: false },
    anunciar: { rotulo: 'Anunciar meu imóvel', href: `${base}/anunciar`, externo: false },
    whatsapp: whats ? { rotulo: 'Falar no WhatsApp', href: whats, externo: true } : null,
    link: b.link ? { rotulo: 'Saiba mais', href: b.link, externo: true } : null,
  }
  return {
    tipo: 'banner',
    id: b.id,
    midia: b.tipo,
    url: b.midia_url,
    titulo: b.titulo,
    subtitulo: b.subtitulo,
    botao: b.botao ? botoes[b.botao] : null,
  }
}
