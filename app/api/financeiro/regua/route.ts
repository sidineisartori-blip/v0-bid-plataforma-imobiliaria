import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { whatsappConfigurado } from '@/lib/whatsapp'
import { ehModeloRegua } from '@/modules/financeiro/regras/regua'

export const dynamic = 'force-dynamic'

async function contexto() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  const { data: m } = await supabase.from('membros').select('org_id, papel')
    .eq('usuario_id', user.id).eq('status', 'ativo').maybeSingle()
  return { supabase, user, membro: m as { org_id: string; papel: string } | null }
}

/** GET — régua de cobrança da imobiliária: modelo ligado, quem pode trocar e canais prontos. */
export async function GET() {
  const ctx = await contexto()
  if (!ctx) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  if (!ctx.membro) return NextResponse.json({ modelo: null, podeEscolher: false, semImobiliaria: true })
  const { data } = await ctx.supabase.from('regua_cobranca').select('modelo, ligada_em').eq('org_id', ctx.membro.org_id).maybeSingle()
  return NextResponse.json({
    modelo: data?.modelo ?? null,
    ligadaEm: data?.ligada_em ?? null,
    podeEscolher: ctx.membro.papel === 'dono' || ctx.membro.papel === 'financeiro',
    canais: { whatsapp: whatsappConfigurado(), email: !!process.env.RESEND_API_KEY },
  })
}

/** POST { modelo: 'suave' | 'padrao' | 'firme' | 'desligada' } — só dono e financeiro (a RLS confere de novo). */
export async function POST(req: NextRequest) {
  const ctx = await contexto()
  if (!ctx) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  if (!ctx.membro) return NextResponse.json({ error: 'Você não faz parte de uma imobiliária.' }, { status: 403 })
  if (ctx.membro.papel !== 'dono' && ctx.membro.papel !== 'financeiro') {
    return NextResponse.json({ error: 'Só o dono ou o financeiro pode mudar a cobrança automática.' }, { status: 403 })
  }
  const corpo = await req.json().catch(() => ({}))
  const modelo = corpo?.modelo
  if (modelo !== 'desligada' && !ehModeloRegua(modelo)) return NextResponse.json({ error: 'Escolha inválida.' }, { status: 400 })

  const org = ctx.membro.org_id
  if (modelo === 'desligada') {
    const { error } = await ctx.supabase.from('regua_cobranca').delete().eq('org_id', org)
    if (error) return NextResponse.json({ error: 'Não foi possível desligar.' }, { status: 403 })
    return NextResponse.json({ modelo: null })
  }
  const { data, error } = await ctx.supabase.from('regua_cobranca')
    .upsert({ org_id: org, modelo, ligada_por: ctx.user.id, ligada_em: new Date().toISOString() }, { onConflict: 'org_id' })
    .select('modelo').maybeSingle()
  if (error || !data) return NextResponse.json({ error: 'Só o dono ou o financeiro pode ligar a cobrança automática.' }, { status: 403 })
  return NextResponse.json({ modelo: data.modelo })
}
