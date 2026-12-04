import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { mensagemDeErro } from '@/modules/core/equipe/regras/equipe'

export const dynamic = 'force-dynamic'

/** POST { nome } — o dono renomeia a equipe (nome da imobiliaria). */
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const b = (await req.json().catch(() => ({}))) as { nome?: string }
  const { error } = await supabase.rpc('equipe_renomear', { p_nome: String(b.nome || '') })
  if (error) return NextResponse.json({ error: mensagemDeErro(error, 'Não foi possível renomear.') }, { status: 400 })
  return NextResponse.json({ ok: true })
}
