import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ehUuid } from '@/modules/crm/regras/linha-do-tempo'

export const dynamic = 'force-dynamic'

/**
 * DELETE — tira o documento da lista (marca removido_em; o arquivo fica guardado).
 * Pode quem enviou ou dono/gestor da organizacao (RLS documentos_remover).
 */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const { id } = await params
  if (!ehUuid(id)) return NextResponse.json({ error: 'Documento não encontrado.' }, { status: 404 })

  const { data, error } = await supabase.from('documentos').update({ removido_em: new Date().toISOString() })
    .eq('id', id).is('removido_em', null).select('id')
  if (error) return NextResponse.json({ error: 'Não foi possível remover.' }, { status: 400 })
  if (!data?.length) return NextResponse.json({ error: 'Só quem enviou (ou o dono/gestor) remove este documento.' }, { status: 403 })
  return NextResponse.json({ ok: true })
}
