import { NextRequest, NextResponse } from 'next/server'
import { clienteAdmin } from '@/lib/supabase/rota'
import { notificarWhatsApp } from '@/lib/whatsapp-envio'
import { whatsappConfigurado } from '@/lib/whatsapp'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * PRD 8.1 — Interacao constante: quem ainda nao teve match recebe
 * "O BID e seus credenciados estao varrendo o mercado para atende-lo".
 * Regras para nao virar spam: so com consentimento, a partir de 3 dias sem
 * match, no maximo a cada 14 dias e 4 vezes por pedido.
 */
const DIAS_PRIMEIRA = 3
const DIAS_ENTRE = 14
const MAXIMO = 4
const LOTE = 50

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (!whatsappConfigurado()) return NextResponse.json({ enviados: 0, motivo: 'whatsapp nao configurado' })

  const admin = clienteAdmin()
  const agora = Date.now()
  const { data: sols } = await admin
    .from('solicitacoes')
    .select('id, cliente_nome, cliente_phone, tipo_imovel, tipo_negocio, cidade, created_at')
    .eq('status', 'ativa')
    .eq('whatsapp_optin', true)
    .lte('created_at', new Date(agora - DIAS_PRIMEIRA * 86400000).toISOString())
    .limit(500)
  if (!sols?.length) return NextResponse.json({ enviados: 0 })

  const ids = sols.map((s) => s.id)
  const [{ data: comMatch }, { data: envios }] = await Promise.all([
    admin.from('matches').select('solicitacao_id').in('solicitacao_id', ids).neq('status', 'recusado'),
    admin.from('whatsapp_mensagens').select('solicitacao_id, created_at').eq('modelo', 'busca_ativa').eq('status', 'enviada').in('solicitacao_id', ids),
  ])
  const temMatch = new Set((comMatch || []).map((m) => m.solicitacao_id))
  const hist = new Map<string, number[]>()
  for (const e of envios || []) hist.set(e.solicitacao_id, [...(hist.get(e.solicitacao_id) || []), new Date(e.created_at).getTime()])

  let enviados = 0
  for (const s of sols) {
    if (enviados >= LOTE) break
    if (temMatch.has(s.id)) continue
    const h = hist.get(s.id) || []
    if (h.length >= MAXIMO) continue
    if (h.length && agora - Math.max(...h) < DIAS_ENTRE * 86400000) continue

    const busca = `${(s.tipo_imovel || 'imóvel').toLowerCase()} para ${(s.tipo_negocio || 'comprar').toLowerCase()}`
    const r = await notificarWhatsApp(admin, s.cliente_phone, 'busca_ativa',
      [(s.cliente_nome || '').split(' ')[0] || 'tudo bem', busca, s.cidade || 'sua região'], { solicitacao_id: s.id })
    if (r.ok) enviados++
  }
  return NextResponse.json({ candidatos: sols.length, enviados })
}
