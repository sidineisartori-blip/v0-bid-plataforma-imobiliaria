import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ehUuid } from '@/modules/crm/regras/linha-do-tempo'
import { mensagemDeErro } from '@/modules/core/equipe/regras/equipe'

export const dynamic = 'force-dynamic'

/** POST { acao: 'desfazer' } — só sem parcela do acordo recebida (o banco confere). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const { id } = await params
  if (!ehUuid(id)) return NextResponse.json({ error: 'Acordo não encontrado.' }, { status: 404 })
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  if (b.acao !== 'desfazer') return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 })
  const r = await supabase.rpc('acordo_desfazer', { p_acordo: id })
  if (r.error) return NextResponse.json({ error: mensagemDeErro(r.error, 'Não foi possível desfazer o acordo.') }, { status: r.error.code === '42501' ? 403 : 400 })
  return NextResponse.json({ ok: true })
}
