/**
 * Domínio próprio de um site (piloto: um site só, sem tabela ainda).
 *
 * Forma A (decidida em 17/12/2026): o site de clientes fica no domínio próprio
 * (sartoricorretordeimoveis.com.br) e o painel do BID fica em SITE_URL
 * (bid.app.br depois da virada).
 *
 * - `slugDoHost` vale sempre: se o domínio já aponta para cá, o middleware
 *   reescreve "/imoveis" para "/s/<slug>/imoveis".
 * - `ativo` liga o domínio como endereço OFICIAL do site: links sem "/s/<slug>",
 *   canônicos e links enviados a clientes com o domínio, e "/s/<slug>" em outro
 *   endereço redireciona para ele. Só ligar depois de o DNS e o HTTPS funcionarem.
 *
 * Quando houver mais de um site, isto vira a tabela `site_dominios`
 * (docs/WEBSITE-BUILDER-ARCHITECTURE.md, §6).
 */
import { SITE_URL } from '@/lib/site-url'

interface DominioSite {
  slug: string
  /** endereço canônico, com https e sem barra no fim */
  url: string
  ativo: boolean
}

const DOMINIOS: Record<string, DominioSite> = {
  'sartoricorretordeimoveis.com.br': {
    slug: 'sidinei-sartori',
    url: 'https://www.sartoricorretordeimoveis.com.br',
    // ligado em 17/12/2026 depois de DNS (registro.br) e HTTPS (Vercel) conferidos
    ativo: true,
  },
}

export function normalizarHost(host: string | null | undefined): string {
  return (host || '').toLowerCase().split(':')[0].replace(/^www\./, '').replace(/\.$/, '')
}

/** Slug do site servido por este host (domínio próprio), ou null. */
export function slugDoHost(host: string | null | undefined): string | null {
  return DOMINIOS[normalizarHost(host)]?.slug ?? null
}

/** Endereço oficial do site, se ele tem domínio próprio ativo. */
export function dominioDoSlug(slug: string): string | null {
  for (const d of Object.values(DOMINIOS)) if (d.slug === slug && d.ativo) return d.url
  return null
}

/** Prefixo dos links internos do site: "" no domínio próprio, "/s/<slug>" no BID. */
export function baseSite(slug: string): string {
  return dominioDoSlug(slug) ? '' : `/s/${slug}`
}

/** Endereço absoluto de um caminho do site (caminho já com baseSite). */
export function urlDoSite(slug: string, caminho = ''): string {
  return `${dominioDoSlug(slug) ?? SITE_URL}${caminho}`
}

/** Caminhos que, no domínio próprio, são páginas do site (o resto segue o app). */
const ROTAS_SITE = ['/imoveis', '/imovel', '/anunciar', '/entrar', '/meu-imovel', '/minha-busca']

export function ehRotaDoSite(pathname: string): boolean {
  if (pathname === '/' || pathname === '') return true
  return ROTAS_SITE.some((r) => pathname === r || pathname.startsWith(r + '/'))
}

/** Rotas do painel e do site do BID: no domínio próprio, mandam para o endereço do BID. */
const ROTAS_PAINEL = [
  '/corretores', '/vitrine', '/login', '/cadastro', '/recuperar-senha', '/auth', '/admin',
  '/dashboard', '/solicitacoes', '/matches', '/crm', '/chat', '/plano', '/hub', '/site',
  '/avaliacoes', '/notificacoes', '/credenciamento', '/matching', '/erp', '/negociacoes',
  '/contratos', '/leads', '/perfil', '/relatorios', '/demanda', '/equipe',
]

export function ehRotaDoPainel(pathname: string): boolean {
  return ROTAS_PAINEL.some((r) => pathname === r || pathname.startsWith(r + '/'))
}
