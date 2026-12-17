/**
 * Área do cliente no site (0051): o cliente que fez um pedido de imóvel entra por um
 * link pessoal (sem senha), vê os pedidos e os imóveis selecionados, altera o pedido,
 * encerra ou volta a procurar. Só roda no servidor, com o cliente admin.
 *
 * O link leva um código aleatório; no banco fica só o hash (sha-256). O cliente é
 * reconhecido pelo WhatsApp: DDD + 8 últimos dígitos (aceita número com ou sem o 9 e o 55).
 */
import { createHash, randomBytes } from 'crypto'
import type { clienteAdmin } from '@/shared/supabase/admin'
import { baseSite, urlDoSite } from '@/lib/site/dominios'

type Admin = ReturnType<typeof clienteAdmin>

export const VALIDADE_DIAS = 30

export function chaveFone(telefone: string | null | undefined): string | null {
  let d = (telefone || '').replace(/\D/g, '')
  if (d.startsWith('55') && d.length >= 12) d = d.slice(2)
  if (d.startsWith('0')) d = d.replace(/^0+/, '')
  if (d.length < 10 || d.length > 11) return null
  return d.slice(0, 2) + d.slice(-8)
}

export function hashToken(bruto: string): string {
  return createHash('sha256').update(bruto).digest('hex')
}

export function tokenValido(bruto: string): boolean {
  return /^[A-Za-z0-9_-]{24,64}$/.test(bruto)
}

export type Perfil = 'cliente' | 'proprietario'

export function linkArea(slug: string, bruto: string, perfil: Perfil = 'cliente'): string {
  return urlDoSite(slug, `${baseSite(slug)}/${perfil === 'proprietario' ? 'meu-imovel' : 'minha-busca'}/${bruto}`)
}

export async function criarAcesso(admin: Admin, corretorId: string, chave: string, origem: 'site' | 'corretor', perfil: Perfil = 'cliente'): Promise<string> {
  const bruto = randomBytes(24).toString('base64url')
  const { error } = await admin.from('cliente_acessos').insert({ token_hash: hashToken(bruto), corretor_id: corretorId, fone_chave: chave, origem, perfil })
  if (error) throw new Error(error.message)
  return bruto
}

/** Quantos links foram criados para este cliente na última hora (freio contra abuso). */
export async function acessosRecentes(admin: Admin, corretorId: string, chave: string, perfil: Perfil = 'cliente'): Promise<number> {
  const desde = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  const { count } = await admin.from('cliente_acessos').select('id', { count: 'exact', head: true })
    .eq('corretor_id', corretorId).eq('fone_chave', chave).eq('perfil', perfil).gte('criado_em', desde)
  return count ?? 0
}

export interface Acesso { id: string; corretor_id: string; fone_chave: string }

export async function validarAcesso(admin: Admin, bruto: string, perfil: Perfil = 'cliente'): Promise<Acesso | null> {
  if (!tokenValido(bruto)) return null
  const { data } = await admin.from('cliente_acessos').select('id, corretor_id, fone_chave, expira_em')
    .eq('token_hash', hashToken(bruto)).eq('perfil', perfil).maybeSingle()
  if (!data || new Date(data.expira_em).getTime() < Date.now()) return null
  await admin.from('cliente_acessos').update({ ultimo_uso_em: new Date().toISOString() }).eq('id', data.id)
  return { id: data.id, corretor_id: data.corretor_id, fone_chave: data.fone_chave }
}

export interface PedidoCliente {
  id: string
  cliente_nome: string | null
  cliente_phone: string | null
  tipo_negocio: string | null
  tipo_imovel: string | null
  cidade: string | null
  bairro_desejado: string | null
  bairros_desejados: string[] | null
  quartos: number | null
  valor_max: number | null
  status: string
  motivo_perda: string | null
  created_at: string
  updated_at: string | null
}

const CAMPOS = 'id, cliente_nome, cliente_phone, tipo_negocio, tipo_imovel, cidade, bairro_desejado, bairros_desejados, quartos, valor_max, status, motivo_perda, created_at, updated_at'

/** Pedidos de compra/aluguel deste cliente com este corretor (mais recentes primeiro). */
export async function pedidosDoCliente(admin: Admin, corretorId: string, chave: string): Promise<PedidoCliente[]> {
  const { data } = await admin.from('solicitacoes').select(CAMPOS)
    .eq('corretor_id', corretorId).in('tipo_negocio', ['Comprar', 'Alugar'])
    .order('created_at', { ascending: false }).limit(5000)
  return ((data || []) as PedidoCliente[]).filter((p) => chaveFone(p.cliente_phone) === chave)
}

/** Imóveis que o cruzamento já ligou a cada pedido (só os do próprio corretor; o site filtra os publicados). */
export async function imoveisDosPedidos(admin: Admin, corretorId: string, ids: string[]) {
  const mapa: Record<string, { imovel_id: string; score: number; criado_em: string }[]> = {}
  if (!ids.length) return mapa
  const { data } = await admin.from('matches').select('solicitacao_id, imovel_id, score, created_at, status, imovel:imoveis(corretor_id)')
    .in('solicitacao_id', ids).order('score', { ascending: false })
  for (const m of (data || []) as unknown as { solicitacao_id: string; imovel_id: string; score: number; created_at: string; status: string; imovel: { corretor_id: string } | null }[]) {
    if (m.status === 'recusado' || m.imovel?.corretor_id !== corretorId) continue
    ;(mapa[m.solicitacao_id] ||= []).push({ imovel_id: m.imovel_id, score: m.score, criado_em: m.created_at })
  }
  return mapa
}

export function primeiroNome(nome: string | null | undefined): string {
  const p = (nome || '').trim().split(/\s+/)[0] || ''
  return p ? p.charAt(0).toUpperCase() + p.slice(1).toLowerCase() : ''
}

export function resumoPedido(p: Pick<PedidoCliente, 'tipo_negocio' | 'tipo_imovel' | 'cidade' | 'quartos' | 'valor_max'>): string {
  const partes = [`${p.tipo_imovel || 'Imóvel'} para ${p.tipo_negocio === 'Alugar' ? 'alugar' : 'comprar'}`]
  if (p.cidade) partes.push(`em ${p.cidade}`)
  if (p.quartos) partes.push(`${p.quartos}+ quartos`)
  if (p.valor_max) partes.push(`até ${p.valor_max.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })}`)
  return partes.join(', ')
}
