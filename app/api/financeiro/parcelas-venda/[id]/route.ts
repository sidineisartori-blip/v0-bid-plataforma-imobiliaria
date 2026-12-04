import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ehUuid } from '@/modules/crm/regras/linha-do-tempo'
import { mensagemDeErro } from '@/modules/core/equipe/regras/equipe'

export const dynamic = 'force-dynamic'

const ehData = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))
const FORMAS = ['pix', 'boleto', 'transferencia', 'dinheiro']

/**
 * POST { acao: 'receber', data?, forma? } | { acao: 'desfazer' }
 * Parcela de venda (entrada, parcela, intermediaria) recebida -> entrada no razao (0033).
 * Quem pode (dono/financeiro) e decidido no banco.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const { id } = await params
  if (!ehUuid(id)) return NextResponse.json({ error: 'Parcela não encontrada.' }, { status: 404 })

  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  let r
  if (b.acao === 'receber') {
    const forma = typeof b.forma === 'string' && FORMAS.includes(b.forma) ? b.forma : 'pix'
    r = await supabase.rpc('parcela_venda_receber', { p_id: id, p_forma: forma, ...(ehData(b.data) ? { p_data: b.data } : {}) })
  } else if (b.acao === 'desfazer') {
    r = await supabase.rpc('parcela_venda_desfazer', { p_id: id })
  } else {
    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 })
  }
  if (r.error) {
    return NextResponse.json({ error: mensagemDeErro(r.error, 'Não foi possível salvar.') }, { status: r.error.code === '42501' ? 403 : 400 })
  }
  return NextResponse.json({ ok: true })
}
