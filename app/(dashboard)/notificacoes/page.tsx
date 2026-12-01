import { createClient } from '@/lib/supabase/server'
export const dynamic = 'force-dynamic'
import { redirect } from 'next/navigation'
import NotificacoesClient from '@/components/notificacoes/NotificacoesClient'
import PainelOportunidades from '@/components/notificacoes/PainelOportunidades'
import { oportunidadesDoCorretor } from '@/lib/oportunidades'
import { clienteAdmin } from '@/lib/supabase/rota'

export default async function NotificacoesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: notificacoes } = await supabase
    .from('notificacoes')
    .select('*')
    .eq('corretor_id', user.id)
    .order('created_at', { ascending: false })
    .limit(50)

  // Painel de oportunidades por faixa (PRD 5.3)
  const oportunidades = await oportunidadesDoCorretor(clienteAdmin(), user.id).catch(() => [])

  return (
    <>
    <PainelOportunidades oportunidades={oportunidades} />
    <NotificacoesClient
      notificacoes={notificacoes || []}
      corretorId={user.id}
    />
    </>
  )
}
