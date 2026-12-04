import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ehUuid } from '@/modules/crm/regras/linha-do-tempo'
import { mensagemDeErro } from '@/modules/core/equipe/regras/equipe'
import { ehCategoriaDespesa } from '@/modules/financeiro/regras/repasses'

export const dynamic = 'force-dynamic'

const ehData = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))

/**
 * POST { contrato, categoria, valor, data?, descricao? } — despesa do proprietário paga pela
 * imobiliária. O banco lança a saída e desconta no repasse pendente do contrato (ou no próximo).
 */
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  if (!ehUuid(b.contrato)) return NextResponse.json({ error: 'Escolha o contrato.' }, { status: 400 })
  if (!ehCategoriaDespesa(b.categoria)) return NextResponse.json({ error: 'Escolha o tipo da despesa.' }, { status: 400 })
  const valor = typeof b.valor === 'number' && Number.isFinite(b.valor) && b.valor > 0 ? b.valor : null
  if (!valor) return NextResponse.json({ error: 'Informe um valor maior que zero.' }, { status: 400 })
  const descricao = typeof b.descricao === 'string' && b.descricao.trim() ? b.descricao.trim().slice(0, 200) : undefined

  const r = await supabase.rpc('despesa_proprietario_lancar', {
    p_contrato: b.contrato, p_categoria: b.categoria, p_valor: valor,
    ...(ehData(b.data) ? { p_data: b.data } : {}), ...(descricao ? { p_descricao: descricao } : {}),
  })
  if (r.error) {
    return NextResponse.json({ error: mensagemDeErro(r.error, 'Não foi possível salvar.') }, { status: r.error.code === '42501' ? 403 : 400 })
  }
  return NextResponse.json({ ok: true, id: r.data })
}
