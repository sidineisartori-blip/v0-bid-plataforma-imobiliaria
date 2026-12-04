import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import RelatoriosCorretorClient from '@/components/relatorios/RelatoriosCorretorClient'
import { podeGerirEquipe } from '@/modules/core/equipe/regras/equipe'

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


  // Painel do gestor (0029): aba Equipe so para dono e gestor (o banco confere de novo)
  const { data: membro } = await supabase
    .from('membros').select('papel').eq('usuario_id', user.id).eq('status', 'ativo').maybeSingle()

  return (
    <RelatoriosCorretorClient
      planoAtual={corretor?.plano || 'free'}
      temAcesso
      gestao={podeGerirEquipe(membro?.papel)}
    />
  )
}
