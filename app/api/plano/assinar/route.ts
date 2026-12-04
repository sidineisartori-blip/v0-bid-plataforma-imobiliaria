import { NextRequest, NextResponse } from 'next/server'
import { MercadoPagoConfig, PreApproval } from 'mercadopago'
import { createClient } from '@/lib/supabase/server'
import { SITE_URL } from '@/lib/site-url'
import { ASSINATURA, planoDaAssinatura } from '@/modules/core/planos/regras/assinatura'

// Assinatura unica (03/12): sem planos, mensalidade com acesso livre a tudo
const info = { nome: ASSINATURA.descricaoCobranca, valor: ASSINATURA.valor }

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const plano = planoDaAssinatura(await req.json().catch(() => ({})))

  const token = process.env.MERCADOPAGO_ACCESS_TOKEN
  if (!token) return NextResponse.json({ error: 'MP não configurado' }, { status: 500 })

  const siteUrl =
    SITE_URL

  try {
    const client = new MercadoPagoConfig({ accessToken: token })
    const preApproval = new PreApproval(client)

    const result = await preApproval.create({
      body: {
        reason: info.nome,
        auto_recurring: {
          frequency: 1,
          frequency_type: 'months',
          transaction_amount: info.valor,
          currency_id: 'BRL',
        },
        payer_email: user.email!,
        back_url: `${siteUrl}/plano`,
        external_reference: JSON.stringify({ userId: user.id, plano }),
        status: 'pending',
      },
    })

    // Persist or update subscription reference
    const { data: existing } = await supabase
      .from('assinaturas')
      .select('id')
      .eq('corretor_id', user.id)
      .maybeSingle()

    if (existing) {
      await supabase
        .from('assinaturas')
        .update({
          plano,
          status: 'pendente',
          valor: info.valor,
          mp_subscription_id: result.id,
          mp_status: result.status,
          mp_checkout_url: result.init_point,
        })
        .eq('id', existing.id)
    } else {
      await supabase.from('assinaturas').insert({
        corretor_id: user.id,
        plano,
        status: 'pendente',
        valor: info.valor,
        mp_subscription_id: result.id,
        mp_status: result.status,
        mp_checkout_url: result.init_point,
      })
    }

    return NextResponse.json({ checkout_url: result.init_point })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Erro MP'
    console.error('[MP assinar]', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
