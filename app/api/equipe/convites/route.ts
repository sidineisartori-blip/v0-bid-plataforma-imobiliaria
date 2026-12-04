import { NextRequest, NextResponse } from 'next/server'
import { createHash, randomBytes } from 'crypto'
import { createClient } from '@/lib/supabase/server'
import { SITE_URL } from '@/lib/site-url'
import { linkWhatsApp, mensagemConvite, mensagemDeErro, validarConvite } from '@/modules/core/equipe/regras/equipe'

export const dynamic = 'force-dynamic'

/**
 * POST — dono/gestor convida alguem para a equipe (0025). Gravado com o cliente
 * do usuario: a RLS de convites confere o papel. So o hash do token fica no
 * banco; o link sai uma vez aqui e o envio e pelo WhatsApp do proprio corretor.
 */
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const dados = validarConvite(await req.json().catch(() => null))
  if ('erro' in dados) return NextResponse.json({ error: dados.erro }, { status: 422 })

  const { data: m } = await supabase.from('membros').select('org_id, papel, organizacoes(nome)')
    .eq('usuario_id', user.id).eq('status', 'ativo').maybeSingle()
  if (!m || !['dono', 'gestor'].includes(m.papel)) {
    return NextResponse.json({ error: 'Somente dono ou gestor convida.' }, { status: 403 })
  }

  // Convite anterior ainda aberto para o mesmo e-mail deixa de valer.
  await supabase.from('convites').update({ cancelado_em: new Date().toISOString() })
    .eq('org_id', m.org_id).eq('email', dados.email).is('aceito_em', null).is('cancelado_em', null)

  const token = randomBytes(24).toString('base64url')
  const token_hash = createHash('sha256').update(token, 'utf8').digest('hex')
  const { error } = await supabase.from('convites').insert({
    org_id: m.org_id, papel: dados.papel, email: dados.email, token_hash, criado_por: user.id,
  })
  if (error) return NextResponse.json({ error: mensagemDeErro(error, 'Não foi possível criar o convite.') }, { status: 400 })

  const org = (m.organizacoes as unknown as { nome: string } | null)?.nome || 'BID'
  const link = `${SITE_URL}/convite/${token}`
  return NextResponse.json({ ok: true, link, whatsappUrl: linkWhatsApp(mensagemConvite(org, dados.papel, link)) })
}
