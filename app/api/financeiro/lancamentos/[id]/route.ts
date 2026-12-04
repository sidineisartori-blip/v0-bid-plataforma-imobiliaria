import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ehUuid } from '@/modules/crm/regras/linha-do-tempo'
import { mensagemDeErro } from '@/modules/core/equipe/regras/equipe'
import { ehMotivoEstorno } from '@/modules/financeiro/regras/razao'

export const dynamic = 'force-dynamic'

const ehData = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))

/**
 * POST { acao: 'estornar', motivo } | { acao: 'realizar', data?, valor? } | { acao: 'cancelar' }
 *   | { acao: 'cancelar_proximos' } (este previsto e os seguintes da serie 'Todo mes'; 0033)
 * Realizado nao se apaga: corrige-se com estorno (motivo em botoes). Quem pode e decidido no banco.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const { id } = await params
  if (!ehUuid(id)) return NextResponse.json({ error: 'Lançamento não encontrado.' }, { status: 404 })

  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  let r
  if (b.acao === 'estornar') {
    if (!ehMotivoEstorno(b.motivo)) return NextResponse.json({ error: 'Escolha o motivo do estorno.' }, { status: 400 })
    r = await supabase.rpc('lancamento_estornar', { p_id: id, p_motivo: b.motivo })
  } else if (b.acao === 'realizar') {
    const valor = typeof b.valor === 'number' && Number.isFinite(b.valor) && b.valor > 0 ? b.valor : undefined
    r = await supabase.rpc('lancamento_realizar', { p_id: id, ...(ehData(b.data) ? { p_data: b.data } : {}), ...(valor ? { p_valor: valor } : {}) })
  } else if (b.acao === 'cancelar') {
    r = await supabase.rpc('lancamento_cancelar', { p_id: id })
  } else if (b.acao === 'cancelar_proximos') {
    r = await supabase.rpc('lancamento_cancelar_proximos', { p_id: id })
  } else {
    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 })
  }
  if (r.error) {
    return NextResponse.json({ error: mensagemDeErro(r.error, 'Não foi possível salvar.') }, { status: r.error.code === '42501' ? 403 : 400 })
  }
  return NextResponse.json({ ok: true })
}
