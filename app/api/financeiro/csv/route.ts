import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ehMes } from '@/modules/financeiro/regras/razao'
import { gerarCsv, nomeDoCsv } from '@/modules/financeiro/regras/fechamento'
import { SemAcesso } from '@/modules/financeiro/servicos/razao-servidor'
import { linhasDoCsv } from '@/modules/financeiro/servicos/fechamento-servidor'

export const dynamic = 'force-dynamic'

/** GET ?mes=AAAA-MM: caixa do mes em CSV (Excel em portugues) para o contador. */
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const mes = req.nextUrl.searchParams.get('mes')
  if (!ehMes(mes)) return NextResponse.json({ error: 'Escolha o mês.' }, { status: 400 })
  try {
    const csv = gerarCsv(await linhasDoCsv(supabase, user.id, mes))
    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${nomeDoCsv(mes)}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    if (e instanceof SemAcesso) return NextResponse.json({ error: 'O caixa fica com o dono, o gestor e o financeiro.' }, { status: 403 })
    return NextResponse.json({ error: 'Não foi possível gerar o arquivo.' }, { status: 500 })
  }
}
