import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { mensagemDeErro } from '@/modules/core/equipe/regras/equipe'

export const dynamic = 'force-dynamic'

/** POST { papel?, status? } — muda o papel ou suspende/reativa (guardas na funcao do banco). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const { id } = await params
  const b = (await req.json().catch(() => ({}))) as { papel?: string; status?: string }
  const { error } = await supabase.rpc('equipe_alterar_membro', {
    p_membro: id, p_papel: b.papel ?? undefined, p_status: b.status ?? undefined,
  })
  if (error) return NextResponse.json({ error: mensagemDeErro(error, 'Não foi possível alterar.') }, { status: 400 })
  return NextResponse.json({ ok: true })
}
