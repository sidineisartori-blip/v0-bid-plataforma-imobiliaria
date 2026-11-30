import { NextRequest, NextResponse } from 'next/server'
import { usuarioDaRequisicao, clienteAdmin } from '@/lib/supabase/rota'
import { carregarNegociacao, moverNegociacao } from '@/lib/negociacao'
import { isEtapa } from '@/lib/kanban'

export const dynamic = 'force-dynamic'

// POST { etapa } — move a negociacao dos dois corretores da parceria (PRD 7.1)
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await usuarioDaRequisicao(req)
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const { etapa } = (await req.json().catch(() => ({}))) as { etapa?: unknown }
  if (!isEtapa(etapa)) return NextResponse.json({ error: 'Etapa inválida' }, { status: 400 })

  const admin = clienteAdmin()
  const { id } = await params
  const ctx = await carregarNegociacao(admin, id, user.id)
  if (!ctx) return NextResponse.json({ error: 'Negociação não encontrada' }, { status: 404 })

  try {
    const r = await moverNegociacao(admin, ctx, etapa, user.id)
    return NextResponse.json({ ok: true, ...r })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Erro' }, { status: 500 })
  }
}
