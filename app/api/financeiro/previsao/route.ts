import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { lerPrevisao } from '@/modules/intelligence/regras/mercado'

export const dynamic = 'force-dynamic'

/**
 * ERP -> Fechamento -> "Proximos dias" (Fase 5, Etapa 5 / 0037). GET ?dias=30|60|90.
 * Previstos do razao por semana + saldo projetado. Quem ve e decidido no banco
 * (dono, gestor ou financeiro, como o fluxo de caixa).
 */
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const pedido = Number(req.nextUrl.searchParams.get('dias'))
  const dias = [30, 60, 90].includes(pedido) ? pedido : 90
  const { data, error } = await supabase.rpc('financeiro_previsao', { p_dias: dias })
  if (error) {
    if (error.code === '42501') return NextResponse.json({ error: 'A previsão fica com o dono, o gestor e o financeiro.', semAcesso: true }, { status: 403 })
    console.error('[previsao]', error.message)
    return NextResponse.json({ error: 'Não foi possível carregar a previsão.' }, { status: 500 })
  }
  return NextResponse.json({ dias, semanas: lerPrevisao(data as Record<string, unknown>[]) })
}
