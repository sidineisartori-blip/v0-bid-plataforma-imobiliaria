import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { mensagemDeErro } from '@/modules/core/equipe/regras/equipe'

export const dynamic = 'force-dynamic'

/** POST { token } — aceita o convite (D3: a membresia atual fica suspensa). */
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Entre na sua conta para aceitar.' }, { status: 401 })
  const b = (await req.json().catch(() => ({}))) as { token?: string }
  const { data, error } = await supabase.rpc('aceitar_convite', { p_token: String(b.token || '') })
  if (error) return NextResponse.json({ error: mensagemDeErro(error, 'Não foi possível aceitar o convite.') }, { status: 400 })
  return NextResponse.json({ ok: true, ...(data as object) })
}
