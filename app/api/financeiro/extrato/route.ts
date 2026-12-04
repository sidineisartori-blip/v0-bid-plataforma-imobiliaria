import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ehMes } from '@/modules/financeiro/regras/razao'
import { SemAcesso, dadosDoExtrato } from '@/modules/financeiro/servicos/razao-servidor'

export const dynamic = 'force-dynamic'

/**
 * GET ?mes=AAAA-MM — ERP -> Extrato (livro-razao, Fase 4).
 * Dono, gestor e financeiro veem; o banco confere o papel.
 */
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const pedido = req.nextUrl.searchParams.get('mes')
  const hoje = new Date()
  const mes = ehMes(pedido) ? pedido : `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`
  try {
    return NextResponse.json(await dadosDoExtrato(supabase, user.id, mes))
  } catch (e) {
    if (e instanceof SemAcesso) {
      return NextResponse.json({ error: 'O caixa da imobiliária fica com o dono, o gestor e o financeiro.', semAcesso: true }, { status: 403 })
    }
    return NextResponse.json({ error: 'Não foi possível carregar o extrato.' }, { status: 500 })
  }
}
