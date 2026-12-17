/**
 * Área do proprietário no site (0052): relatório de cada imóvel que ele anuncia com o
 * corretor — visualizações e contatos pelo site, clientes compatíveis no BID, visitas e
 * propostas. O proprietário é reconhecido pelo WhatsApp do cadastro do imóvel. Só servidor.
 */
import type { clienteAdmin } from '@/shared/supabase/admin'
import { chaveFone } from './area-cliente'

type Admin = ReturnType<typeof clienteAdmin>

export interface ImovelDono {
  id: string
  codigo: string | null
  titulo: string | null
  tipo_imovel: string | null
  tipo_negocio: string | null
  cidade: string | null
  bairro: string | null
  valor: number | null
  valor_aluguel: number | null
  image_urls: string[] | null
  status: string | null
  publico_no_site: boolean | null
  prop_nome: string | null
  prop_whatsapp: string | null
  prop_conjuge_whatsapp: string | null
  created_at: string
}

const CAMPOS = 'id, codigo, titulo, tipo_imovel, tipo_negocio, cidade, bairro, valor, valor_aluguel, image_urls, status, publico_no_site, prop_nome, prop_whatsapp, prop_conjuge_whatsapp, created_at'

export async function imoveisDoDono(admin: Admin, corretorId: string, chave: string): Promise<ImovelDono[]> {
  const { data } = await admin.from('imoveis').select(CAMPOS).eq('corretor_id', corretorId)
    .order('created_at', { ascending: false }).limit(5000)
  return ((data || []) as ImovelDono[]).filter((i) => chaveFone(i.prop_whatsapp) === chave || chaveFone(i.prop_conjuge_whatsapp) === chave)
}

export interface Relatorio {
  visualizacoes: number
  visualizacoes30: number
  contatos: number
  contatos30: number
  compativeis: number
  visitas: { data: string; status: string; interesse: number | null; feedback: string | null }[]
  propostas: { data: string; valor: number; forma: string | null; status: string; autor: string }[]
  semanas: { inicio: string; visualizacoes: number; contatos: number }[]
}

function inicioSemana(d: Date) {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
  x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7))
  return x.toISOString().slice(0, 10)
}

export async function relatorios(admin: Admin, ids: string[]): Promise<Record<string, Relatorio>> {
  const out: Record<string, Relatorio> = {}
  for (const id of ids) out[id] = { visualizacoes: 0, visualizacoes30: 0, contatos: 0, contatos30: 0, compativeis: 0, visitas: [], propostas: [], semanas: [] }
  if (!ids.length) return out

  const [met, mat, vis, pro] = await Promise.all([
    admin.from('imovel_metricas_dia').select('imovel_id, dia, visualizacoes, contatos').in('imovel_id', ids),
    admin.from('matches').select('imovel_id, status, solicitacao:solicitacoes(status)').in('imovel_id', ids),
    admin.from('visitas').select('imovel_id, agendada_para, status, interesse, feedback_cliente').in('imovel_id', ids).order('agendada_para', { ascending: false }).limit(500),
    admin.from('propostas').select('imovel_id, created_at, valor, forma_pagamento, status, autor').in('imovel_id', ids).order('created_at', { ascending: false }).limit(500),
  ])

  const limite30 = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)
  const hoje = new Date()
  const semanasBase: string[] = []
  for (let k = 7; k >= 0; k--) semanasBase.push(inicioSemana(new Date(hoje.getTime() - k * 7 * 864e5)))
  const porSemana: Record<string, Record<string, { v: number; c: number }>> = {}

  for (const m of (met.data || []) as { imovel_id: string; dia: string; visualizacoes: number; contatos: number }[]) {
    const r = out[m.imovel_id]
    r.visualizacoes += m.visualizacoes
    r.contatos += m.contatos
    if (m.dia >= limite30) { r.visualizacoes30 += m.visualizacoes; r.contatos30 += m.contatos }
    const s = inicioSemana(new Date(m.dia + 'T12:00:00Z'))
    const alvo = ((porSemana[m.imovel_id] ||= {})[s] ||= { v: 0, c: 0 })
    alvo.v += m.visualizacoes
    alvo.c += m.contatos
  }
  for (const id of ids) out[id].semanas = semanasBase.map((s) => ({ inicio: s, visualizacoes: porSemana[id]?.[s]?.v || 0, contatos: porSemana[id]?.[s]?.c || 0 }))

  for (const m of (mat.data || []) as unknown as { imovel_id: string; status: string; solicitacao: { status: string } | null }[]) {
    if (m.status !== 'recusado' && m.solicitacao?.status === 'ativa') out[m.imovel_id].compativeis += 1
  }
  for (const v of (vis.data || []) as { imovel_id: string; agendada_para: string; status: string; interesse: number | null; feedback_cliente: string | null }[]) {
    out[v.imovel_id].visitas.push({ data: v.agendada_para, status: v.status, interesse: v.interesse, feedback: v.status === 'realizada' ? v.feedback_cliente : null })
  }
  for (const p of (pro.data || []) as { imovel_id: string; created_at: string; valor: number; forma_pagamento: string | null; status: string; autor: string }[]) {
    out[p.imovel_id].propostas.push({ data: p.created_at, valor: Number(p.valor), forma: p.forma_pagamento, status: p.status, autor: p.autor })
  }
  return out
}

export const PEDIDOS_DONO = {
  preco: 'Quero conversar sobre o preço',
  fotos: 'Quero atualizar fotos ou informações',
  pausar: 'Quero pausar o anúncio',
  negociado: 'Já vendi ou aluguei o imóvel',
} as const
export type PedidoDono = keyof typeof PEDIDOS_DONO
