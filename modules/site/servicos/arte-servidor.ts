/**
 * Dados da arte do post, lidos no servidor com o cliente do usuário (a RLS decide quais
 * imóveis ele vê). Colunas explícitas: nada do proprietário, endereço só até o bairro.
 * A marca é de quem está logado (quem vai postar), com os dados do próprio cadastro.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { caminhoImovel, capitalizar, type ImovelCard } from '@/lib/site/vitrine'
import { baseSite, dominioDoSlug, urlDoSite } from '@/lib/site/dominios'
import { textoCreci, textoDoSite } from '../regras/arte'
import type { DadosArteImovel, MarcaArte, RespostaArte } from '../tipos'

const COLUNAS_IMOVEL =
  'id, corretor_id, codigo, tipo_imovel, tipo_negocio, bairro, cidade, estado, valor, valor_aluguel, quartos, suites, ' +
  'banheiros, vagas, area_total, area_util, image_urls, piscina, mobiliado, tem_quintal, aceita_animal, ' +
  'formas_pagamento, lancamento, status, authorization_status, publico_no_site'

const COLUNAS_CORRETOR =
  'full_name, nome, imobiliaria_nome, creci, creci_estado, phone, whatsapp, avatar_url, site_logo_url, slug, site_ativo, is_active'

type LinhaImovel = Omit<DadosArteImovel, 'aguardando_autorizacao' | 'link'> & {
  corretor_id: string
  authorization_status: string | null
  publico_no_site: boolean | null
}

type LinhaCorretor = {
  full_name: string | null
  nome: string | null
  imobiliaria_nome: string | null
  creci: string | null
  creci_estado: string | null
  phone: string | null
  whatsapp: string | null
  avatar_url: string | null
  site_logo_url: string | null
  slug: string | null
  site_ativo: boolean | null
  is_active: boolean | null
}

const numero = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v))

export async function lerDadosDaArte(supabase: SupabaseClient, imovelId: string, usuarioId: string): Promise<RespostaArte | null> {
  const [{ data: im }, { data: co }] = await Promise.all([
    supabase.from('imoveis').select(COLUNAS_IMOVEL).eq('id', imovelId).maybeSingle(),
    supabase.from('corretores').select(COLUNAS_CORRETOR).eq('id', usuarioId).maybeSingle(),
  ])
  if (!im) return null
  const i = im as unknown as LinhaImovel
  const c = (co ?? null) as LinhaCorretor | null

  const slug = c?.slug || null
  const siteNoAr = !!(slug && c?.site_ativo && c?.is_active)
  const site = slug && siteNoAr ? textoDoSite(dominioDoSlug(slug) ?? urlDoSite(slug, baseSite(slug))) : null

  const bairro = i.bairro ? capitalizar(i.bairro) : null
  const cidade = capitalizar(i.cidade || '')

  // Link da página do imóvel: só se ele aparece no site (mesmas condições de site_imovel, 0047)
  const publicado = siteNoAr && i.corretor_id === usuarioId && !!i.publico_no_site && ['ativo', 'disponivel'].includes(i.status)
  const card = { ...i, bairro, cidade } as unknown as ImovelCard
  const link = publicado && slug ? urlDoSite(slug, caminhoImovel(slug, card)) : null

  const dados: DadosArteImovel = {
    id: i.id,
    codigo: i.codigo ?? null,
    tipo_imovel: i.tipo_imovel || 'Imóvel',
    tipo_negocio: i.tipo_negocio || 'Venda',
    bairro,
    cidade,
    estado: i.estado ?? null,
    valor: numero(i.valor),
    valor_aluguel: numero(i.valor_aluguel),
    quartos: numero(i.quartos),
    suites: numero(i.suites),
    banheiros: numero(i.banheiros),
    vagas: numero(i.vagas),
    area_total: numero(i.area_total),
    area_util: numero(i.area_util),
    image_urls: (i.image_urls || []).filter(Boolean),
    piscina: !!i.piscina,
    mobiliado: !!i.mobiliado,
    tem_quintal: !!i.tem_quintal,
    aceita_animal: !!i.aceita_animal,
    formas_pagamento: i.formas_pagamento || [],
    lancamento: !!i.lancamento,
    status: i.status,
    aguardando_autorizacao: i.status === 'aguardando_assinatura' && i.authorization_status !== 'autorizada',
    link,
  }

  const corretor = (c?.full_name || c?.nome || '').trim() || 'Corretor'
  const marca: MarcaArte = {
    nome: (c?.imobiliaria_nome || '').trim() || corretor,
    corretor,
    creci: textoCreci(c?.creci, c?.creci_estado),
    telefone: c?.whatsapp || c?.phone || null,
    logo: c?.site_logo_url || null,
    foto: c?.avatar_url || null,
    site,
  }
  return { dados, marca }
}
