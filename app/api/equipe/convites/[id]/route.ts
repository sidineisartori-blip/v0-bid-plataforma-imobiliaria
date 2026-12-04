import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

/** DELETE — cancela um convite ainda aberto (nada e apagado: marca cancelado_em). */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const { id } = await params
  const { data, error } = await supabase.from('convites').update({ cancelado_em: new Date().toISOString() })
    .eq('id', id).is('aceito_em', null).is('cancelado_em', null).select('id')
  if (error) return NextResponse.json({ error: 'Não foi possível cancelar.' }, { status: 400 })
  if (!data?.length) return NextResponse.json({ error: 'Convite não encontrado.' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
