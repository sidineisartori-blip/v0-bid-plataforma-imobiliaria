import { NextRequest, NextResponse } from 'next/server'
import { usuarioDaRequisicao, clienteAdmin } from '@/lib/supabase/rota'
import { carregarNegociacao, moverNegociacao } from '@/lib/negociacao'
import { ETAPA_FINAL } from '@/lib/kanban'

export const dynamic = 'force-dynamic'

// Atalho do botao "Concluir": move para Fechamento, que inativa o imovel (PRD 9.2)
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await usuarioDaRequisicao(req)
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const admin = clienteAdmin()
  const { id } = await params
  const ctx = await carregarNegociacao(admin, id, user.id)
  if (!ctx) return NextResponse.json({ error: 'Negociação não encontrada' }, { status: 404 })

  try {
    const r = await moverNegociacao(admin, ctx, ETAPA_FINAL, user.id)
    return NextResponse.json({ ok: true, ...r })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Erro' }, { status: 500 })
  }
}
