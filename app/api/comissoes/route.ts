import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { clienteAdmin } from '@/shared/supabase/admin'
import { FILTROS_STATUS, type StatusComissao } from '@/modules/comissoes/regras/comissoes'
import { listarComissoes, papelDoUsuario, regraDaOrg } from '@/modules/comissoes/servicos/comissoes-servidor'

export const dynamic = 'force-dynamic'

/**
 * GET ?status=prevista|conferida|paga|cancelada — ERP -> Comissoes.
 * Dono/gestor/financeiro veem as da organizacao; o corretor, as dele (RLS).
 */
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const pedido = req.nextUrl.searchParams.get('status') || 'prevista'
  const status = (FILTROS_STATUS as string[]).includes(pedido) ? (pedido as StatusComissao) : 'prevista'
  try {
    const papeis = await papelDoUsuario(supabase, user.id)
    const [comissoes, regra] = await Promise.all([
      listarComissoes(supabase, clienteAdmin(), { status }),
      regraDaOrg(supabase, papeis.orgId),
    ])
    return NextResponse.json({ comissoes, regra, gestao: papeis.gestao, dono: papeis.dono, financeiro: papeis.financeiro, usuarioId: user.id })
  } catch {
    return NextResponse.json({ error: 'Não foi possível carregar as comissões.' }, { status: 500 })
  }
}
