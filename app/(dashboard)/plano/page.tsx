import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import PlanoClient from '@/components/plano/PlanoClient'

export const dynamic = 'force-dynamic'

// Assinatura unica (03/12): sem planos nem limites, uma mensalidade so
export default async function PlanoPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: assinatura } = await supabase
    .from('assinaturas')
    .select('id, plano, status, created_at, valor, mp_subscription_id, mp_status')
    .eq('corretor_id', user.id)
    .maybeSingle()

  return <PlanoClient assinatura={assinatura} />
}
