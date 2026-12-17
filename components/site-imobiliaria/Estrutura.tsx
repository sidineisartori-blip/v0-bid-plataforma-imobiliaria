/**
 * Cabeçalho, rodapé e moldura do site público da imobiliária (W2).
 * Paleta própria da imobiliária em variáveis CSS (--im-*), aplicada no wrapper.
 */
import Image from 'next/image'
import Link from 'next/link'
import { MessageCircle, Phone, Instagram, Facebook, UserRound } from 'lucide-react'
import type { Marca as MarcaSite, SiteInfo } from '@/lib/site/vitrine'
import { linkWhatsApp } from '@/lib/site/vitrine'
import { baseSite } from '@/lib/site/dominios'

export const PALETA_PADRAO = {
  '--im-pri': '#1F4E8C',
  '--im-pri-esc': '#163A69',
  '--im-pri-claro': '#EAF1FB',
  '--im-ink': '#0A1420',
  '--im-txt': '#3B4656',
  '--im-muted': '#6B7685',
  '--im-borda': '#E3E7ED',
  '--im-bg': '#FFFFFF',
  '--im-bg-2': '#F5F7FA',
} as React.CSSProperties

export function MolduraSite({ site, marca, children }: { site: SiteInfo; marca: MarcaSite; children: React.ReactNode }) {
  return (
    <div style={PALETA_PADRAO} className="min-h-screen bg-[var(--im-bg)] text-[var(--im-txt)] flex flex-col">
      <Cabecalho site={site} marca={marca} />
      <main className="flex-1">{children}</main>
      <Rodape site={site} marca={marca} />
      <BotaoWhatsFlutuante site={site} />
    </div>
  )
}

function Marca({ site, marca }: { site: SiteInfo; marca: MarcaSite }) {
  if (marca.logo_url) {
    return (
      <Link href={baseSite(site.slug) || '/'} className="flex items-center shrink-0" aria-label={`${site.nome} — início`}>
        <Image src={marca.logo_url} alt={site.nome} width={336} height={160} priority className="h-12 md:h-16 w-auto" />
      </Link>
    )
  }
  const iniciais = site.nome
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
  return (
    <Link href={baseSite(site.slug) || '/'} className="flex items-center gap-2.5 shrink-0" aria-label={`${site.nome} — início`}>
      <span className="grid place-items-center w-9 h-9 rounded-lg bg-[var(--im-pri)] text-white text-sm font-bold tracking-tight">
        {iniciais}
      </span>
      <span className="text-[17px] font-semibold text-[var(--im-ink)] tracking-tight leading-none">{site.nome}</span>
    </Link>
  )
}

function Cabecalho({ site, marca }: { site: SiteInfo; marca: MarcaSite }) {
  const base = baseSite(site.slug)
  const whats = linkWhatsApp(site.telefone, `Olá! Vim pelo site da ${site.nome}.`)
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[var(--im-borda)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 md:h-20 flex items-center justify-between gap-4">
        <Marca site={site} marca={marca} />
        <nav className="hidden md:flex items-center gap-1 text-[15px] font-medium text-[var(--im-ink)]">
          <Link href={`${base}/imoveis?negocio=comprar`} className="px-3 py-2 rounded-full hover:bg-[var(--im-bg-2)]">
            Comprar
          </Link>
          <Link href={`${base}/imoveis?negocio=alugar`} className="px-3 py-2 rounded-full hover:bg-[var(--im-bg-2)]">
            Alugar
          </Link>
          <Link href={`${base}/anunciar`} className="px-3 py-2 rounded-full hover:bg-[var(--im-bg-2)]">
            Anunciar imóvel
          </Link>
          <Link href={`${base || "/"}#contato`} className="px-3 py-2 rounded-full hover:bg-[var(--im-bg-2)]">
            Contato
          </Link>
        </nav>
        <div className="flex items-center gap-2">
        <Link
          href={`${base}/entrar`}
          className="inline-flex items-center gap-2 h-10 px-3 sm:px-4 rounded-full border border-[var(--im-borda)] hover:bg-[var(--im-bg-2)] text-sm font-semibold text-[var(--im-ink)]"
          aria-label="Entrar — área do cliente, do proprietário e do corretor"
        >
          <UserRound className="w-4 h-4" aria-hidden />
          <span className="hidden sm:inline">Entrar</span>
        </Link>
        {whats ? (
          <a
            href={whats}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-[var(--im-bg-2)] hover:bg-[var(--im-borda)] text-sm font-semibold text-[var(--im-ink)]"
          >
            <MessageCircle className="w-4 h-4" aria-hidden />
            <span className="hidden sm:inline">Fale conosco</span>
          </a>
        ) : null}
        </div>
      </div>
      <nav className="md:hidden flex gap-1 px-4 pb-2 overflow-x-auto sem-barra text-sm font-medium text-[var(--im-ink)]">
        <Link href={`${base}/imoveis?negocio=comprar`} className="px-3 py-1.5 rounded-full bg-[var(--im-bg-2)] shrink-0">
          Comprar
        </Link>
        <Link href={`${base}/imoveis?negocio=alugar`} className="px-3 py-1.5 rounded-full bg-[var(--im-bg-2)] shrink-0">
          Alugar
        </Link>
        <Link href={`${base}/anunciar`} className="px-3 py-1.5 rounded-full bg-[var(--im-bg-2)] shrink-0">
          Anunciar imóvel
        </Link>
      </nav>
    </header>
  )
}

function Rodape({ site, marca }: { site: SiteInfo; marca: MarcaSite }) {
  const base = baseSite(site.slug)
  const tel = (site.telefone || '').replace(/\D/g, '')
  const instagram = site.instagram ? `https://instagram.com/${site.instagram.replace(/^@|https?:\/\/(www\.)?instagram\.com\//g, '')}` : null
  return (
    <footer id="contato" className="bg-[var(--im-ink)] text-white/80 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid gap-10 md:grid-cols-4">
        <div className="md:col-span-2">
          {marca.logo_escuro_url ? (
            <Image src={marca.logo_escuro_url} alt={site.nome} width={337} height={160} className="h-20 w-auto" />
          ) : (
            <p className="text-white text-lg font-semibold">{site.nome}</p>
          )}
          <p className="mt-2 text-sm leading-relaxed max-w-md">
            {site.bio || `Imóveis à venda e para alugar${site.cidade ? ` em ${site.cidade} e região` : ''}, com atendimento próximo do começo ao fim.`}
          </p>
          {site.creci && <p className="mt-4 text-xs uppercase tracking-wider text-white/60">CRECI {site.creci}</p>}
        </div>
        <div>
          <p className="text-white font-semibold text-sm mb-3">Imóveis</p>
          <ul className="space-y-2 text-sm">
            <li><Link className="hover:text-white" href={`${base}/imoveis?negocio=comprar`}>Imóveis à venda</Link></li>
            <li><Link className="hover:text-white" href={`${base}/imoveis?negocio=alugar`}>Imóveis para alugar</Link></li>
            <li><Link className="hover:text-white" href={`${base}/anunciar`}>Anunciar meu imóvel</Link></li>
            <li><Link className="hover:text-white" href={`${base}/minha-busca`}>Minha busca (área do cliente)</Link></li>
            <li><Link className="hover:text-white" href={`${base}/meu-imovel`}>Relatório do meu imóvel</Link></li>
            <li><Link className="hover:text-white" href="/login">Área do corretor</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-white font-semibold text-sm mb-3">Fale com a gente</p>
          <ul className="space-y-2 text-sm">
            {tel.length >= 10 && (
              <li>
                <a className="inline-flex items-center gap-2 hover:text-white" href={`tel:+55${tel.replace(/^55/, '')}`}>
                  <Phone className="w-4 h-4" aria-hidden /> {formatarTelefone(tel)}
                </a>
              </li>
            )}
            {instagram && (
              <li>
                <a className="inline-flex items-center gap-2 hover:text-white" href={instagram} target="_blank" rel="noopener noreferrer">
                  <Instagram className="w-4 h-4" aria-hidden /> Instagram
                </a>
              </li>
            )}
            {site.facebook && (
              <li>
                <a className="inline-flex items-center gap-2 hover:text-white" href={site.facebook.startsWith('http') ? site.facebook : `https://facebook.com/${site.facebook}`} target="_blank" rel="noopener noreferrer">
                  <Facebook className="w-4 h-4" aria-hidden /> Facebook
                </a>
              </li>
            )}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-24 sm:pb-5 flex flex-col sm:flex-row gap-2 justify-between text-xs text-white/50">
          <span>© {new Date().getFullYear()} {site.nome}. Todos os direitos reservados.</span>
          <span>
            <Link href="/privacidade" className="hover:text-white">Privacidade</Link> · Site feito com BID
          </span>
        </div>
      </div>
    </footer>
  )
}

function BotaoWhatsFlutuante({ site }: { site: SiteInfo }) {
  const whats = linkWhatsApp(site.telefone, `Olá! Vim pelo site da ${site.nome}.`)
  if (!whats) return null
  return (
    <a
      href={whats}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Conversar no WhatsApp"
      className="whats-flutuante fixed bottom-5 right-5 z-40 grid place-items-center w-14 h-14 rounded-full bg-[#25D366] text-white shadow-lg hover:scale-105 transition-transform"
    >
      <MessageCircle className="w-7 h-7" aria-hidden />
    </a>
  )
}

export function formatarTelefone(d: string): string {
  const n = d.replace(/^55/, '')
  if (n.length === 11) return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`
  if (n.length === 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`
  return d
}
