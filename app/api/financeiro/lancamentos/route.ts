import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ehUuid } from '@/modules/crm/regras/linha-do-tempo'
import { mensagemDeErro } from '@/modules/core/equipe/regras/equipe'
import { ehCategoria } from '@/modules/financeiro/regras/razao'

export const dynamic = 'force-dynamic'

const ehData = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))

/**
 * POST { tipo, categoria, valor, data, descricao?, conta?, realizado?, recorrencia? }
 * Lancamento manual no livro-razao. Quem pode (dono/financeiro) e decidido no banco.
 */
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  if (!ehCategoria(b.tipo, b.categoria)) return NextResponse.json({ error: 'Escolha o tipo e a categoria.' }, { status: 400 })
  const valor = typeof b.valor === 'number' && Number.isFinite(b.valor) && b.valor > 0 ? b.valor : null
  if (valor === null) return NextResponse.json({ error: 'Informe um valor maior que zero.' }, { status: 400 })
  if (!ehData(b.data)) return NextResponse.json({ error: 'Escolha a data.' }, { status: 400 })
  const conta = ehUuid(b.conta) ? b.conta : null
  const descricao = typeof b.descricao === 'string' ? b.descricao.slice(0, 200) : ''
  const recorrencia = b.recorrencia === 'mensal' ? 'mensal' : 'unica'

  const { data, error } = await supabase.rpc('lancamento_criar', {
    p_tipo: b.tipo as string, p_categoria: b.categoria as string, p_descricao: descricao, p_valor: valor,
    p_data: b.data, p_realizado: b.realizado !== false, p_conta: conta as string, p_recorrencia: recorrencia,
  })
  if (error) {
    return NextResponse.json({ error: mensagemDeErro(error, 'Não foi possível lançar.') }, { status: error.code === '42501' ? 403 : 400 })
  }
  return NextResponse.json({ ok: true, id: data })
}
