import { createClient } from '@/lib/supabase/server'
export const dynamic = 'force-dynamic'
import { redirect } from 'next/navigation'
import PlanoClient from '@/components/plano/PlanoClient'
import { STATUS_IMOVEL_NO_LIMITE, ORIGENS_DISTRIBUIDAS } from '@/modules/core/planos/regras/limite-plano'

export default async function PlanoPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Uso conta igual ao gatilho do banco (0018): imoveis ativos/aguardando, pedidos proprios ativos
  const [{ data: corretor }, { data: assinatura }, { count: imoveisUsados }, { count: solicitacoesUsadas }, { data: limites }] =
    await Promise.all([
      supabase.from('corretores').select('plano, created_at, deals_closed, nota_media, total_avaliacoes').eq('id', user.id).single(),
      supabase.from('assinaturas').select('*').eq('corretor_id', user.id).single(),
      supabase.from('imoveis').select('*', { count: 'exact', head: true }).eq('corretor_id', user.id).in('status', STATUS_IMOVEL_NO_LIMITE),
      supabase.from('solicitacoes').select('*', { count: 'exact', head: true }).eq('corretor_id', user.id).eq('status', 'ativa')
        .or(`source.is.null,source.not.in.(${ORIGENS_DISTRIBUIDAS.join(',')})`),
      supabase.from('planos').select('id, limite_imoveis, limite_solicitacoes, limite_leads_por_imovel, limite_parcerias_por_lead'),
    ])

  return (
    <PlanoClient
      corretor={corretor}
      assinatura={assinatura}
      imoveisUsados={imoveisUsados || 0}
      solicitacoesUsadas={solicitacoesUsadas || 0}
      limites={limites || []}
    />
  )
}
