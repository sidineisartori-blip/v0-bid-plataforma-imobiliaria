import { NextRequest, NextResponse } from 'next/server'
import { usuarioDaRequisicao, clienteAdmin, matchComLados } from '@/lib/supabase/rota'

export const dynamic = 'force-dynamic'

// Recusa um match pendente. Roda no servidor porque matches nao tem policy de UPDATE.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await usuarioDaRequisicao(req)
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const admin = clienteAdmin()
  const { id } = await params
  const ctx = await matchComLados(admin, id, user.id)
  if (!ctx || (!ctx.ladoImovel && !ctx.ladoSolicitacao)) {
    return NextResponse.json({ error: 'Match não encontrado' }, { status: 404 })
  }
  if (ctx.match.status !== 'pendente') {
    return NextResponse.json({ error: `Match já está ${ctx.match.status}` }, { status: 409 })
  }
  const { error } = await admin.from('matches').update({ status: 'recusado', updated_at: new Date().toISOString() }).eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
