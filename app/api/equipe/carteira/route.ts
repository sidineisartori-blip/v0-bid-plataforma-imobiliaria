import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { mensagemDeErro } from '@/modules/core/equipe/regras/equipe'

export const dynamic = 'force-dynamic'

/** POST { de, para } — dono/gestor passa a carteira de um membro para outro (0025b). */
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const b = (await req.json().catch(() => ({}))) as { de?: string; para?: string }
  const { data, error } = await supabase.rpc('equipe_transferir_carteira', { p_de: String(b.de || ''), p_para: String(b.para || '') })
  if (error) return NextResponse.json({ error: mensagemDeErro(error, 'Não foi possível passar a carteira.') }, { status: 400 })
  return NextResponse.json({ ok: true, ...(data as object) })
}
