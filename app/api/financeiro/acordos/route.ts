import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ehUuid } from '@/modules/crm/regras/linha-do-tempo'
import { mensagemDeErro } from '@/modules/core/equipe/regras/equipe'
import { ehOpcaoEncargos, ehParcelas, ehPrimeira } from '@/modules/financeiro/regras/acordo'

export const dynamic = 'force-dynamic'

/** GET ?contrato=<id> — cobranças atrasadas do contrato e parâmetros, para a prévia do acordo. A RLS decide o que aparece. */
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const contrato = req.nextUrl.searchParams.get('contrato')
  if (!ehUuid(contrato)) return NextResponse.json({ error: 'Contrato não encontrado.' }, { status: 404 })

  const [{ data: c }, { data: atrasadas }] = await Promise.all([
    supabase.from('contratos').select('id, cliente_nome, multa_pct, juros_mes_pct').eq('id', contrato).maybeSingle(),
    supabase.from('contrato_parcelas').select('id, competencia, data_vencimento, valor')
      .eq('contrato_id', contrato).eq('tipo', 'aluguel').eq('status', 'atrasado').order('data_vencimento'),
  ])
  if (!c) return NextResponse.json({ error: 'Contrato não encontrado.' }, { status: 404 })
  return NextResponse.json({
    cliente: c.cliente_nome,
    multaPct: Number(c.multa_pct ?? 2),
    jurosMesPct: Number(c.juros_mes_pct ?? 1),
    atrasadas: (atrasadas || []).map((a) => ({ id: a.id, competencia: a.competencia, vencimento: a.data_vencimento, valor: Number(a.valor) })),
  })
}

/** POST { contrato_id, parcelas, encargos, primeira_em } — dono e financeiro; o banco calcula e confere tudo (acordo_criar). */
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  if (!ehUuid(b.contrato_id)) return NextResponse.json({ error: 'Contrato não encontrado.' }, { status: 404 })
  if (!ehParcelas(b.parcelas) || !ehOpcaoEncargos(b.encargos) || !ehPrimeira(b.primeira_em)) {
    return NextResponse.json({ error: 'Escolha as opções do acordo.' }, { status: 400 })
  }
  const r = await supabase.rpc('acordo_criar', {
    p_contrato: b.contrato_id, p_parcelas: b.parcelas, p_encargos: b.encargos, p_primeira_em: b.primeira_em,
  })
  if (r.error) return NextResponse.json({ error: mensagemDeErro(r.error, 'Não foi possível fazer o acordo.') }, { status: r.error.code === '42501' ? 403 : 400 })
  return NextResponse.json({ ok: true, resultado: r.data })
}
