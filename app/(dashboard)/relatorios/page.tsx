import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import RelatoriosCorretorClient from '@/components/relatorios/RelatoriosCorretorClient'

export const dynamic = 'force-dynamic'

// Acesso livre para todo assinante (decisao do usuario em 03/12).

export default async function RelatoriosPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: corretor } = await supabase
    .from('corretores')
    .select('plano, full_name')
    .eq('id', user.id)
    .single()


  return (
    <RelatoriosCorretorClient
      planoAtual={corretor?.plano || 'free'}
      temAcesso
    />
  )
}
