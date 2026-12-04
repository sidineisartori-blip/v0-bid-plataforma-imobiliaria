import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ehMes } from '@/modules/financeiro/regras/razao'
import { hojeSP } from '@/modules/crm/regras/propostas'
import { SemAcesso } from '@/modules/financeiro/servicos/razao-servidor'
import { dadosDasContas } from '@/modules/financeiro/servicos/contas-servidor'

export const dynamic = 'force-dynamic'

/**
 * GET ?mes=AAAA-MM — ERP -> A pagar e receber (Fase 4, Etapa 4).
 * Previstos do razao e parcelas de venda em aberto; no mes atual, tambem os atrasados.
 */
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const hoje = hojeSP()
  const pedido = req.nextUrl.searchParams.get('mes')
  const mes = ehMes(pedido) ? pedido : hoje.slice(0, 7)
  try {
    return NextResponse.json(await dadosDasContas(supabase, user.id, mes, hoje))
  } catch (e) {
    if (e instanceof SemAcesso) {
      return NextResponse.json({ error: 'As contas da imobiliária ficam com o dono, o gestor e o financeiro.', semAcesso: true }, { status: 403 })
    }
    return NextResponse.json({ error: 'Não foi possível carregar as contas.' }, { status: 500 })
  }
}
