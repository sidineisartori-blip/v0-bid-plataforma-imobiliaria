/**
 * Dados e regras de apresentação do site público da imobiliária (W2 — piloto Sartori).
 * Leitura só pelas funções públicas 0047 (colunas da vitrine, endereço só até o bairro).
 * Cliente sem cookies: as páginas podem ser cacheadas (ISR) e revalidadas.
 */
import { cache } from 'react'
import { createClient } from '@supabase/supabase-js'
import { SITE_URL } from '@/lib/site-url'
import { baseSite, dominioDoSlug, urlDoSite } from '@/lib/site/dominios'

export interface SiteInfo {
  id: string
  slug: string
  nome: string
  corretor: string
  creci: string | null
  cidade: string | null
  telefone: string | null
  avatar_url: string | null
  instagram: string | null
  facebook: string | null
  bio: string | null
  boas_vindas: string | null
}

export interface ImovelCard {
  id: string
  codigo: string | null
  titulo: string
  tipo_imovel: string
  tipo_negocio: string
  valor: number | null
  valor_aluguel: number | null
  valor_condominio: number | null
  cidade: string
  estado: string
  bairro: string | null
  quartos: number | null
  suites: number | null
  banheiros: number | null
  vagas: number | null
  area_total: number | null
  area_util: number | null
  image_urls: string[] | null
  lancamento: boolean
  criado_em: string
}

export interface ImovelDetalhe extends ImovelCard {
  descricao: string | null
  valor_iptu: number | null
  video_url: string | null
  aceita_animal: boolean
  piscina: boolean
  mobiliado: boolean
  tem_quintal: boolean
}

function publico() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export const buscarSite = cache(async (slug: string): Promise<SiteInfo | null> => {
  const { data } = await publico().rpc('site_info', { p_slug: slug })
  return (data as SiteInfo[] | null)?.[0] ?? null
})

export const buscarCatalogo = cache(async (slug: string): Promise<ImovelCard[]> => {
  const { data } = await publico().rpc('site_catalogo', { p_slug: slug })
  return ((data as ImovelCard[] | null) ?? []).map(normalizar)
})

// ── Site do BID (bid.app.br): todos os corretores credenciados (0054) ──────
export interface Credenciado {
  slug: string
  nome: string
  corretor: string
  creci: string | null
  creci_estado: string | null
  cidade: string | null
  avatar_url: string | null
  logo_url: string | null
  imoveis: number
}

export interface ImovelBID extends ImovelCard {
  corretor_slug: string
  corretor_nome: string
}

export const buscarCredenciados = cache(async (): Promise<Credenciado[]> => {
  const { data } = await publico().rpc('bid_credenciados')
  return (data as Credenciado[] | null) ?? []
})

export const buscarVitrineBID = cache(async (): Promise<ImovelBID[]> => {
  const { data } = await publico().rpc('bid_vitrine')
  return ((data as ImovelBID[] | null) ?? []).map((i) => ({ ...normalizar(i), corretor_slug: i.corretor_slug, corretor_nome: i.corretor_nome }))
})

/** Link para o site de um corretor visto de FORA dele (no BID): absoluto se o site tem domínio próprio. */
export function linkNoSiteDoCorretor(slugSite: string, caminho: string): string {
  const dominio = dominioDoSlug(slugSite)
  return dominio ? `${dominio}${caminho}` : caminho
}

export const buscarImovel = cache(async (slug: string, ref: string): Promise<ImovelDetalhe | null> => {
  const { data } = await publico().rpc('site_imovel', { p_slug: slug, p_ref: ref })
  const im = (data as ImovelDetalhe[] | null)?.[0]
  return im ? (normalizar(im) as ImovelDetalhe) : null
})

function normalizar<T extends ImovelCard>(i: T): T {
  return {
    ...i,
    valor: i.valor != null ? Number(i.valor) : null,
    valor_aluguel: i.valor_aluguel != null ? Number(i.valor_aluguel) : null,
    valor_condominio: i.valor_condominio != null ? Number(i.valor_condominio) : null,
    area_total: i.area_total != null ? Number(i.area_total) : null,
    area_util: i.area_util != null ? Number(i.area_util) : null,
    bairro: i.bairro ? capitalizar(i.bairro) : null,
    cidade: capitalizar(i.cidade || ''),
    image_urls: (i.image_urls || []).filter(Boolean),
  }
}

// ── Texto ─────────────────────────────────────────────────────────────────
const MINUSCULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e'])
export function capitalizar(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((p, i) => (i > 0 && MINUSCULAS.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(' ')
}

export function semAcento(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
}

export function slugificar(s: string): string {
  return semAcento(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'imovel'
}

// ── Negócio e preço ───────────────────────────────────────────────────────
export type Negocio = 'comprar' | 'alugar'

export function ehVenda(i: ImovelCard) {
  return i.tipo_negocio === 'Venda'
}
export function ehLocacao(i: ImovelCard) {
  return !ehVenda(i) || (i.valor_aluguel ?? 0) > 0
}
export function atende(i: ImovelCard, n: Negocio) {
  return n === 'comprar' ? ehVenda(i) : ehLocacao(i)
}
/** Preço mostrado para o negócio pedido (aluguel por mês na locação). */
export function precoPara(i: ImovelCard, n: Negocio): number | null {
  if (n === 'alugar') return ehVenda(i) ? i.valor_aluguel : i.valor
  return ehVenda(i) ? i.valor : null
}
export function negocioPadrao(i: ImovelCard): Negocio {
  return ehVenda(i) ? 'comprar' : 'alugar'
}

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
export function moeda(v: number | null | undefined): string {
  return v && v > 0 ? BRL.format(v) : 'Consulte'
}

export function area(i: ImovelCard): number | null {
  return i.area_util || i.area_total || null
}

/** "Casa à venda com 200 m², 3 quartos e 2 vagas" */
export function tituloImovel(i: ImovelCard): string {
  const n = negocioPadrao(i)
  const partes: string[] = []
  const a = area(i)
  if (a) partes.push(`${formatarNumero(a)} m²`)
  if (i.quartos) partes.push(`${i.quartos} ${i.quartos === 1 ? 'quarto' : 'quartos'}`)
  if (i.vagas) partes.push(`${i.vagas} ${i.vagas === 1 ? 'vaga' : 'vagas'}`)
  const lista = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} e ${partes.at(-1)}` : partes[0]
  return `${i.tipo_imovel} ${n === 'comprar' ? 'à venda' : 'para alugar'}${lista ? ` com ${lista}` : ''}`
}

export function localImovel(i: ImovelCard): string {
  return [i.bairro, i.cidade].filter(Boolean).join(', ')
}

export function formatarNumero(n: number): string {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(n)
}

// ── Endereços (mesmo formato do site da Superlógica, para preservar o Google) ──
export function caminhoImovel(slugSite: string, i: ImovelCard): string {
  const negocio = ehVenda(i) ? ((i.valor_aluguel ?? 0) > 0 ? 'venda-e-locacao' : 'venda') : 'locacao'
  return [
    `${baseSite(slugSite)}/imovel`,
    slugificar(i.tipo_imovel),
    negocio,
    slugificar(i.cidade),
    (i.estado || 'pr').toLowerCase(),
    slugificar(i.bairro || 'centro'),
    i.codigo || i.id,
  ].join('/')
}

/** Endereço absoluto de um caminho do site (domínio próprio, se ativo). */
export function urlAbsoluta(caminho: string, slugSite?: string): string {
  return slugSite ? urlDoSite(slugSite, caminho) : `${SITE_URL}${caminho}`
}

export function linkWhatsApp(telefone: string | null, texto: string): string | null {
  const digitos = (telefone || '').replace(/\D/g, '')
  if (digitos.length < 10) return null
  const numero = digitos.startsWith('55') ? digitos : `55${digitos}`
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`
}

// ── Filtros da busca ──────────────────────────────────────────────────────
export interface Filtros {
  negocio: Negocio
  tipo?: string
  cidade?: string
  bairro?: string
  quartos?: number
  precoMax?: number
  ordem: 'recentes' | 'menor-preco' | 'maior-preco'
}

export function lerFiltros(sp: Record<string, string | string[] | undefined>): Filtros {
  const v = (k: string) => (Array.isArray(sp[k]) ? sp[k]?.[0] : sp[k]) || undefined
  const num = (k: string) => {
    const n = Number(v(k))
    return Number.isFinite(n) && n > 0 ? n : undefined
  }
  const ordem = v('ordem')
  return {
    negocio: v('negocio') === 'alugar' ? 'alugar' : 'comprar',
    tipo: v('tipo'),
    cidade: v('cidade'),
    bairro: v('bairro'),
    quartos: num('quartos'),
    precoMax: num('preco'),
    ordem: ordem === 'menor-preco' || ordem === 'maior-preco' ? ordem : 'recentes',
  }
}

export function filtrar(lista: ImovelCard[], f: Filtros): ImovelCard[] {
  const r = lista.filter((i) => {
    if (!atende(i, f.negocio)) return false
    if (f.tipo && semAcento(i.tipo_imovel) !== semAcento(f.tipo)) return false
    if (f.cidade && semAcento(i.cidade) !== semAcento(f.cidade)) return false
    if (f.bairro && semAcento(i.bairro || '') !== semAcento(f.bairro)) return false
    if (f.quartos && (i.quartos ?? 0) < f.quartos) return false
    const p = precoPara(i, f.negocio)
    if (f.precoMax && (!p || p > f.precoMax)) return false
    return true
  })
  if (f.ordem !== 'recentes') {
    const s = f.ordem === 'menor-preco' ? 1 : -1
    r.sort((a, b) => ((precoPara(a, f.negocio) ?? Infinity) - (precoPara(b, f.negocio) ?? Infinity)) * s)
  }
  return r
}

/** Opções distintas (para os seletores da busca). */
export function opcoes(lista: ImovelCard[], campo: 'cidade' | 'bairro' | 'tipo_imovel', cidade?: string): string[] {
  const vistos = new Map<string, string>()
  for (const i of lista) {
    if (cidade && campo === 'bairro' && semAcento(i.cidade) !== semAcento(cidade)) continue
    const valor = i[campo]
    if (valor) vistos.set(semAcento(valor), valor)
  }
  return [...vistos.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

export interface ResumoBairro {
  bairro: string
  cidade: string
  quantidade: number
  valorMedio: number | null
}

export function resumoBairros(lista: ImovelCard[], limite = 8): ResumoBairro[] {
  const mapa = new Map<string, { bairro: string; cidade: string; n: number; soma: number; nv: number }>()
  for (const i of lista) {
    if (!i.bairro) continue
    const k = `${semAcento(i.cidade)}|${semAcento(i.bairro)}`
    const e = mapa.get(k) ?? { bairro: i.bairro, cidade: i.cidade, n: 0, soma: 0, nv: 0 }
    e.n++
    if (ehVenda(i) && i.valor) {
      e.soma += i.valor
      e.nv++
    }
    mapa.set(k, e)
  }
  return [...mapa.values()]
    .sort((a, b) => b.n - a.n)
    .slice(0, limite)
    .map((e) => ({ bairro: e.bairro, cidade: e.cidade, quantidade: e.n, valorMedio: e.nv ? Math.round(e.soma / e.nv) : null }))
}

/** Opções dos seletores de busca, montadas a partir do catálogo publicado. */
export function montarOpcoes(lista: ImovelCard[]) {
  const cidades = opcoes(lista, 'cidade')
  const bairrosPorCidade: Record<string, string[]> = {}
  for (const c of cidades) bairrosPorCidade[c] = opcoes(lista, 'bairro', c)
  return { cidades, bairrosPorCidade, tipos: opcoes(lista, 'tipo_imovel') }
}

// ── Banners e vídeos da capa (0048) ───────────────────────────────────────
export interface Banner {
  id: string
  tipo: 'imagem' | 'video'
  midia_url: string
  titulo: string | null
  subtitulo: string | null
  botao: 'ver_imoveis' | 'anunciar' | 'whatsapp' | 'link' | null
  link: string | null
}

export const buscarBanners = cache(async (slug: string): Promise<Banner[]> => {
  const { data } = await publico().rpc('site_banners_publicos', { p_slug: slug })
  return (data as Banner[] | null) ?? []
})

/**
 * Imóveis que passam na capa (no máximo 6): primeiro os construídos (com quartos) e 3+ fotos,
 * os mais recentes; completa com os demais que têm fotos.
 */
export function destaquesCapa(lista: ImovelCard[], limite = 6): ImovelCard[] {
  const comFotos = lista.filter((i) => (i.image_urls?.length ?? 0) >= 3)
  const base = comFotos.length >= 2 ? comFotos : lista.filter((i) => i.image_urls?.length)
  const construidos = base.filter((i) => (i.quartos ?? 0) > 0)
  const outros = base.filter((i) => !((i.quartos ?? 0) > 0))
  return [...construidos, ...outros].slice(0, limite)
}

// ── Pedidos em aberto (0049) — vitrine para proprietários ──────────────────
export interface PedidoAberto {
  id: string
  nome: string
  tipo_negocio: 'Comprar' | 'Alugar'
  tipo_imovel: string
  cidade: string
  bairro: string | null
  quartos: number | null
  valor_max: number | null
  criado_em: string
}

export const buscarPedidos = cache(async (slug: string): Promise<PedidoAberto[]> => {
  const { data } = await publico().rpc('site_pedidos_abertos', { p_slug: slug })
  return (data as PedidoAberto[] | null) ?? []
})

// ── Marca da imobiliária (0050) ───────────────────────────────────────────
export interface Marca {
  logo_url: string | null
  logo_escuro_url: string | null
  icone_url: string | null
}

export const buscarMarca = cache(async (slug: string): Promise<Marca> => {
  const { data } = await publico().rpc('site_marca', { p_slug: slug })
  return (data as Marca[] | null)?.[0] ?? { logo_url: null, logo_escuro_url: null, icone_url: null }
})
