import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ehMes } from '@/modules/financeiro/regras/razao'
import { dadosDosRepasses } from '@/modules/financeiro/servicos/repasses-servidor'

export const dynamic = 'force-dynamic'

/** GET ?mes=AAAA-MM — ERP -> Repasses: repasses e despesas do proprietário. A RLS decide o que cada papel vê. */
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const pedido = req.nextUrl.searchParams.get('mes')
  const hoje = new Date()
  const mes = ehMes(pedido) ? pedido : `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`
  try {
    return NextResponse.json(await dadosDosRepasses(supabase, user.id, mes))
  } catch {
    return NextResponse.json({ error: 'Não foi possível carregar os repasses.' }, { status: 500 })
  }
}
