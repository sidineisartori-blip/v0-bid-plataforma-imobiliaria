import type { SupabaseClient } from '@supabase/supabase-js'
import type { Divisao, Modelo, StatusComissao } from '../regras/comissoes'

/**
 * Leitura das comissoes para as telas. A lista vem pelo cliente do usuario
 * (RLS comissoes_ler: dono/gestor/financeiro ou quem recebe); o cliente admin
 * so completa nomes e titulos das linhas que o usuario ja pode ver.
 */

export interface ParteTela { papel: string; percentual: number; valor: number | null; corretorId: string | null; nome: string }
export interface ComissaoTela {
  id: string
  status: StatusComissao
  pendencia: string | null
  titulo: string
  lado: string | null
  valorNegocio: number | null
  valorOrigem: string | null
  percentual: number | null
  percentualLado: number
  valorHonorarios: number | null
  valorLado: number | null
  valorOutroLado: number | null
  modelo: string
  vendedorId: string | null
  vendedor: string
  negociacaoId: string | null
  imovelId: string | null
  valorAnuncio: number | null
  createdAt: string
  conferidaEm: string | null
  pagaEm: string | null
  partes: ParteTela[]
}

export interface Papeis { orgId: string | null; papel: string | null; gestao: boolean; dono: boolean; financeiro: boolean }

export async function papelDoUsuario(sb: SupabaseClient, userId: string): Promise<Papeis> {
  const { data } = await sb.from('membros').select('org_id, papel').eq('usuario_id', userId).eq('status', 'ativo').maybeSingle()
  const papel = (data?.papel as string) || null
  return {
    orgId: (data?.org_id as string) || null,
    papel,
    gestao: papel === 'dono' || papel === 'gestor' || papel === 'financeiro',
    dono: papel === 'dono',
    /** Quem lanca no caixa (paga e desfaz pagamento de comissao). */
    financeiro: papel === 'dono' || papel === 'financeiro',
  }
}

export async function regraDaOrg(sb: SupabaseClient, orgId: string | null): Promise<{ modelo: Modelo; divisao: Divisao }> {
  if (orgId) {
    const { data } = await sb.from('regras_comissao').select('modelo, pct_captador, pct_vendedor, pct_imobiliaria').eq('org_id', orgId).maybeSingle()
    if (data) {
      return {
        modelo: data.modelo as Modelo,
        divisao: { captador: Number(data.pct_captador), vendedor: Number(data.pct_vendedor), imobiliaria: Number(data.pct_imobiliaria) },
      }
    }
  }
  return { modelo: 'corretor_100', divisao: { captador: 0, vendedor: 100, imobiliaria: 0 } }
}

const CAMPOS = 'id, status, pendencia, lado, valor_negocio, valor_origem, percentual, percentual_lado, valor_honorarios, valor_lado, ' +
  'valor_outro_lado, regra, vendedor_id, negociacao_id, imovel_id, created_at, conferida_em, paga_em, ' +
  'partes:comissoes_partes(papel, percentual, valor, corretor_id)'

type Linha = Record<string, unknown> & { partes?: Record<string, unknown>[] }

/** Comissoes visiveis ao usuario, filtradas por status ou pela chave do negocio. */
export async function listarComissoes(
  sb: SupabaseClient, admin: SupabaseClient, filtro: { status?: StatusComissao; chave?: string },
): Promise<ComissaoTela[]> {
  let q = sb.from('comissoes').select(CAMPOS).order('created_at', { ascending: false }).limit(200)
  if (filtro.status) q = q.eq('status', filtro.status)
  if (filtro.chave) q = q.eq('chave_negocio', filtro.chave)
  const { data, error } = await q
  if (error) throw new Error(error.message)
  const linhas = (data || []) as unknown as Linha[]
  if (!linhas.length) return []

  const ids = (k: string) => [...new Set(linhas.map((l) => l[k]).filter(Boolean) as string[])]
  const corretores = [...new Set([
    ...ids('vendedor_id'),
    ...linhas.flatMap((l) => (l.partes || []).map((p) => p.corretor_id).filter(Boolean) as string[]),
  ])]
  const [nomes, negs, imvs] = await Promise.all([
    corretores.length ? admin.from('corretores').select('id, nome, full_name').in('id', corretores) : Promise.resolve({ data: [] }),
    ids('negociacao_id').length ? admin.from('negociacoes').select('id, titulo').in('id', ids('negociacao_id')) : Promise.resolve({ data: [] }),
    ids('imovel_id').length ? admin.from('imoveis').select('id, titulo, valor, valor_aluguel, tipo_negocio').in('id', ids('imovel_id')) : Promise.resolve({ data: [] }),
  ])
  const nome = new Map(((nomes.data || []) as { id: string; nome: string | null; full_name: string | null }[]).map((c) => [c.id, c.nome || c.full_name || 'Corretor']))
  const neg = new Map(((negs.data || []) as { id: string; titulo: string | null }[]).map((n) => [n.id, n.titulo]))
  const imv = new Map(((imvs.data || []) as { id: string; titulo: string | null; valor: number | null; valor_aluguel: number | null; tipo_negocio: string | null }[])
    .map((i) => [i.id, i]))

  const num = (v: unknown) => (v === null || v === undefined ? null : Number(v))
  return linhas.map((l) => {
    const i = l.imovel_id ? imv.get(l.imovel_id as string) : undefined
    const locacao = /loca|alug/i.test(i?.tipo_negocio || '')
    const valorAnuncio = i ? num(locacao ? (i.valor_aluguel ?? i.valor) : (i.valor ?? i.valor_aluguel)) : null
    const ordem = ['vendedor', 'captador', 'imobiliaria']
    return {
      id: l.id as string,
      status: l.status as StatusComissao,
      pendencia: (l.pendencia as string) || null,
      titulo: i?.titulo || (l.negociacao_id ? neg.get(l.negociacao_id as string) : null) || 'Negócio',
      lado: (l.lado as string) || null,
      valorNegocio: num(l.valor_negocio),
      valorOrigem: (l.valor_origem as string) || null,
      percentual: num(l.percentual),
      percentualLado: Number(l.percentual_lado),
      valorHonorarios: num(l.valor_honorarios),
      valorLado: num(l.valor_lado),
      valorOutroLado: num(l.valor_outro_lado),
      modelo: ((l.regra as { modelo?: string }) || {}).modelo || 'corretor_100',
      vendedorId: (l.vendedor_id as string) || null,
      vendedor: l.vendedor_id ? nome.get(l.vendedor_id as string) || 'Corretor' : '—',
      negociacaoId: (l.negociacao_id as string) || null,
      imovelId: (l.imovel_id as string) || null,
      valorAnuncio: valorAnuncio && valorAnuncio > 0 ? valorAnuncio : null,
      createdAt: l.created_at as string,
      conferidaEm: (l.conferida_em as string) || null,
      pagaEm: (l.paga_em as string) || null,
      partes: (l.partes || [])
        .map((p) => ({
          papel: p.papel as string,
          percentual: Number(p.percentual),
          valor: num(p.valor),
          corretorId: (p.corretor_id as string) || null,
          nome: p.corretor_id ? nome.get(p.corretor_id as string) || 'Corretor' : 'Imobiliária',
        }))
        .sort((a, b) => ordem.indexOf(a.papel) - ordem.indexOf(b.papel)),
    }
  })
}
