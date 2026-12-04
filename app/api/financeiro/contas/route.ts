import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ehUuid } from '@/modules/crm/regras/linha-do-tempo'
import { mensagemDeErro } from '@/modules/core/equipe/regras/equipe'

export const dynamic = 'force-dynamic'

/**
 * POST { id?, nome, tipo: 'banco'|'caixa', saldoInicial? } — "Adicionar conta" (D7).
 * O saldo inicial vale a partir de hoje. Quem pode (dono/financeiro) e decidido no banco.
 */
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const nome = typeof b.nome === 'string' ? b.nome.trim() : ''
  if (!nome || nome.length > 60) return NextResponse.json({ error: 'Dê um nome para a conta (até 60 letras).' }, { status: 400 })
  const tipo = b.tipo === 'caixa' ? 'caixa' : 'banco'
  const saldo = typeof b.saldoInicial === 'number' && Number.isFinite(b.saldoInicial) ? b.saldoInicial : 0
  const id = ehUuid(b.id) ? b.id : null

  const { data, error } = await supabase.rpc('conta_salvar', {
    p_id: id as string, p_nome: nome, p_tipo: tipo, p_saldo_inicial: saldo, p_ativa: b.ativa !== false,
  })
  if (error) {
    return NextResponse.json({ error: mensagemDeErro(error, 'Não foi possível salvar a conta.') }, { status: error.code === '42501' ? 403 : 400 })
  }
  return NextResponse.json({ ok: true, id: data })
}
