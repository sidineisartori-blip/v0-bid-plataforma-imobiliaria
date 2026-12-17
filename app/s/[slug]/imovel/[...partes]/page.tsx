import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { Bath, BedDouble, Car, Check, ChevronRight, Ruler, Sofa } from 'lucide-react'
import {
  buscarCatalogo,
  buscarImovel,
  buscarSite,
  caminhoImovel,
  formatarNumero,
  linkWhatsApp,
  localImovel,
  moeda,
  negocioPadrao,
  precoPara,
  semAcento,
  tituloImovel,
  urlAbsoluta,
} from '@/lib/site/vitrine'
import { GaleriaImovel } from '@/components/site-imobiliaria/GaleriaImovel'
import { CaixaInteresse } from '@/components/site-imobiliaria/CaixaInteresse'
import { CardImovel } from '@/components/site-imobiliaria/CardImovel'
import { baseSite } from '@/lib/site/dominios'

export const revalidate = 300

type P = { params: Promise<{ slug: string; partes: string[] }> }

async function carregar(slug: string, partes: string[]) {
  const ref = decodeURIComponent(partes.at(-1) || '')
  if (!ref) return null
  return buscarImovel(slug, ref)
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug, partes } = await params
  const [site, im] = await Promise.all([buscarSite(slug), carregar(slug, partes)])
  if (!site || !im) return {}
  const titulo = `${tituloImovel(im)} em ${localImovel(im)}`
  const descricao = `${titulo} por ${moeda(precoPara(im, negocioPadrao(im)))}. ${(im.descricao || '').slice(0, 140)}`
  const url = urlAbsoluta(caminhoImovel(slug, im), slug)
  return {
    title: titulo,
    description: descricao,
    alternates: { canonical: url },
    openGraph: { title: titulo, description: descricao, url, images: im.image_urls?.slice(0, 1) ?? [], type: 'website' },
  }
}

export default async function PaginaImovel({ params }: P) {
  const { slug, partes } = await params
  const [site, im] = await Promise.all([buscarSite(slug), carregar(slug, partes)])
  if (!site || !im) notFound()

  // Endereço canônico único (evita conteúdo duplicado no Google)
  const canonico = caminhoImovel(slug, im)
  const atual = `${baseSite(slug)}/imovel/${partes.join('/')}`
  if (decodeURIComponent(atual) !== canonico) permanentRedirect(canonico)

  const negocio = negocioPadrao(im)
  const preco = precoPara(im, negocio)
  const fotos = im.image_urls || []
  const codigo = im.codigo?.replace(/_.*$/, '')

  const linhas: { rotulo: string; valor: string }[] = []
  if (im.valor_condominio) linhas.push({ rotulo: 'Condomínio', valor: moeda(im.valor_condominio) })
  if (im.valor_iptu) linhas.push({ rotulo: 'IPTU', valor: moeda(im.valor_iptu) })
  if (negocio === 'comprar' && im.valor_aluguel) linhas.push({ rotulo: 'Também para alugar', valor: `${moeda(im.valor_aluguel)}/mês` })

  const caracteristicas = [
    im.quartos ? { icone: BedDouble, texto: `${im.quartos} ${im.quartos === 1 ? 'quarto' : 'quartos'}`, extra: im.suites ? `${im.suites} ${im.suites === 1 ? 'suíte' : 'suítes'}` : null } : null,
    im.area_util || im.area_total
      ? {
          icone: Ruler,
          texto: `${formatarNumero((im.area_util || im.area_total)!)} m²`,
          extra: im.area_util && im.area_total && im.area_total !== im.area_util ? `terreno ${formatarNumero(im.area_total)} m²` : null,
        }
      : null,
    im.banheiros ? { icone: Bath, texto: `${im.banheiros} ${im.banheiros === 1 ? 'banheiro' : 'banheiros'}`, extra: null } : null,
    im.vagas ? { icone: Car, texto: `${im.vagas} ${im.vagas === 1 ? 'vaga' : 'vagas'}`, extra: null } : null,
    im.mobiliado ? { icone: Sofa, texto: 'Mobiliado', extra: null } : null,
  ].filter(Boolean) as { icone: typeof Ruler; texto: string; extra: string | null }[]

  const itens = [
    im.piscina && 'Piscina',
    im.tem_quintal && 'Quintal',
    im.aceita_animal && 'Aceita animais',
    im.mobiliado && 'Mobiliado',
    im.suites && 'Suíte',
  ].filter(Boolean) as string[]

  const parecidos = (await buscarCatalogo(slug))
    .filter((x) => x.id !== im.id && negocioPadrao(x) === negocio && (semAcento(x.bairro || '') === semAcento(im.bairro || '') || x.tipo_imovel === im.tipo_imovel))
    .slice(0, 4)

  const whats = linkWhatsApp(
    site.telefone,
    `Olá! Tenho interesse no imóvel ${codigo ? `${codigo} — ` : ''}${tituloImovel(im)} em ${localImovel(im)}. ${urlAbsoluta(canonico, slug)}`,
  )
  const base = baseSite(slug)
  const negocioQ = negocio === 'comprar' ? 'comprar' : 'alugar'

  const dadosEstruturados = {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    name: tituloImovel(im),
    url: urlAbsoluta(canonico, slug),
    image: fotos.slice(0, 5),
    datePosted: im.criado_em,
    offers: preco ? { '@type': 'Offer', price: preco, priceCurrency: 'BRL' } : undefined,
    address: { '@type': 'PostalAddress', addressLocality: im.cidade, addressRegion: im.estado, addressCountry: 'BR' },
  }

  return (
    <article className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-4 lg:pb-0">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dadosEstruturados) }} />

      <nav aria-label="Caminho" className="flex flex-wrap items-center gap-1 text-sm text-[var(--im-muted)] mb-4">
        <Link href={base || "/"} className="hover:text-[var(--im-ink)]">Início</Link>
        <ChevronRight className="w-3.5 h-3.5" aria-hidden />
        <Link href={`${base}/imoveis?negocio=${negocioQ}&cidade=${encodeURIComponent(im.cidade)}`} className="hover:text-[var(--im-ink)]">
          {im.cidade}
        </Link>
        {im.bairro && (
          <>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden />
            <Link
              href={`${base}/imoveis?negocio=${negocioQ}&cidade=${encodeURIComponent(im.cidade)}&bairro=${encodeURIComponent(im.bairro)}`}
              className="hover:text-[var(--im-ink)]"
            >
              {im.bairro}
            </Link>
          </>
        )}
        {codigo && (
          <>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden />
            <span className="text-[var(--im-ink)]">Imóvel {codigo}</span>
          </>
        )}
      </nav>

      <GaleriaImovel fotos={fotos} titulo={tituloImovel(im)} video={im.video_url} />

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_380px]">
        <div>
          <h1 className="text-[28px] sm:text-[36px] font-bold text-[var(--im-ink)] tracking-tight leading-tight">{tituloImovel(im)}</h1>
          <p className="mt-2 text-lg text-[var(--im-txt)]">{localImovel(im)}</p>

          {caracteristicas.length > 0 && (
            <ul className="mt-8 grid grid-cols-2 sm:grid-cols-3 gap-y-5 gap-x-6">
              {caracteristicas.map(({ icone: Icone, texto, extra }) => (
                <li key={texto} className="flex gap-3">
                  <Icone className="w-5 h-5 mt-0.5 text-[var(--im-ink)]" aria-hidden />
                  <span>
                    <span className="block font-medium text-[var(--im-ink)]">{texto}</span>
                    {extra && <span className="block text-sm text-[var(--im-muted)]">{extra}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {codigo && (
            <p className="mt-6 inline-flex px-3 py-1 rounded-full bg-[var(--im-bg-2)] text-xs font-semibold text-[var(--im-ink)]">Imóvel {codigo}</p>
          )}

          {im.descricao && (
            <section className="mt-8 pt-8 border-t border-[var(--im-borda)]">
              <h2 className="text-xl font-bold text-[var(--im-ink)]">Sobre o imóvel</h2>
              <div className="mt-3 text-[var(--im-txt)] leading-relaxed whitespace-pre-line">{im.descricao}</div>
            </section>
          )}

          {itens.length > 0 && (
            <section className="mt-8 pt-8 border-t border-[var(--im-borda)]">
              <h2 className="text-xl font-bold text-[var(--im-ink)]">Itens disponíveis</h2>
              <ul className="mt-4 grid sm:grid-cols-2 gap-2">
                {itens.map((x) => (
                  <li key={x} className="flex items-center gap-2 text-[var(--im-txt)]">
                    <Check className="w-4 h-4 text-[var(--im-pri)]" aria-hidden /> {x}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-8 pt-8 border-t border-[var(--im-borda)]">
            <h2 className="text-xl font-bold text-[var(--im-ink)]">Localização</h2>
            <p className="mt-2 text-[var(--im-txt)]">
              {localImovel(im)} — {im.estado}. O endereço completo é informado no agendamento da visita.
            </p>
          </section>
        </div>

        <aside className="lg:sticky lg:top-28 self-start">
          <CaixaInteresse
            corretorId={site.id}
            imovelId={im.id}
            tipoImovel={im.tipo_imovel}
            cidade={im.cidade}
            bairro={im.bairro}
            negocio={negocio}
            preco={moeda(preco)}
            sufixoPreco={negocio === 'alugar' && preco ? '/mês' : undefined}
            linhas={linhas}
            whatsapp={whats}
          />
          {site.creci && <p className="mt-3 text-center text-xs text-[var(--im-muted)]">{site.nome} · CRECI {site.creci}</p>}
        </aside>
      </div>

      {parecidos.length > 0 && (
        <section className="mt-16">
          <h2 className="text-2xl font-bold text-[var(--im-ink)] tracking-tight">Imóveis parecidos</h2>
          <div className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {parecidos.map((x) => (
              <CardImovel key={x.id} imovel={x} slug={slug} negocio={negocio} />
            ))}
          </div>
        </section>
      )}
    </article>
  )
}
