import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { negociacaoVisivel } from '@/modules/crm/servicos/documentos-servidor'
import { ehChaveChecklist } from '@/modules/crm/regras/documentos'

export const dynamic = 'force-dynamic'

/**
 * POST { chave, feito } — marca/desmarca um item do checklist da negociacao
 * (negociacoes.checklist, 0026). Grava com o cliente do usuario: a RLS de
 * negociacoes decide quem pode alterar.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const { id } = await params
  const neg = await negociacaoVisivel(supabase, id)
  if (!neg) return NextResponse.json({ error: 'Negociação não encontrada.' }, { status: 404 })

  const corpo = await req.json().catch(() => ({}))
  if (!ehChaveChecklist(corpo?.chave) || typeof corpo?.feito !== 'boolean') {
    return NextResponse.json({ error: 'Item inválido.' }, { status: 422 })
  }

  const atual = neg.checklist && typeof neg.checklist === 'object' && !Array.isArray(neg.checklist)
    ? (neg.checklist as Record<string, unknown>) : {}
  const { data, error } = await supabase.from('negociacoes')
    .update({ checklist: { ...atual, [corpo.chave]: corpo.feito } })
    .eq('id', neg.id).select('id')
  if (error || !data?.length) return NextResponse.json({ error: 'Não foi possível salvar o checklist.' }, { status: 403 })
  return NextResponse.json({ ok: true })
}
