import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { mensagemDeErro } from '@/modules/core/equipe/regras/equipe'

export const dynamic = 'force-dynamic'

/** POST — sai da equipe e volta para a organizacao pessoal. */
export async function POST() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const { error } = await supabase.rpc('equipe_sair')
  if (error) return NextResponse.json({ error: mensagemDeErro(error, 'Não foi possível sair.') }, { status: 400 })
  return NextResponse.json({ ok: true })
}
