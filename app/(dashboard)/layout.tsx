import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { calcReajuste } from '@/lib/vencimento'
import SidebarWrapper from '@/components/layout/SidebarWrapper'
import DashboardShell from '@/components/layout/DashboardShell'
import { menuOculto } from '@/modules/core/equipe/regras/equipe'

export const dynamic = 'force-dynamic'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  // Contadores da sidebar. Antes eram 8 consultas (com listas de IDs na URL)
  // e a ordem do Promise.all trocava notificacoes por contratos; agora 5
  // consultas independentes, todas limitadas ao proprio corretor (RLS + filtro).
  const [
    { data: corretor },
    { count: matchesPendentes },
    { count: chatNaoLidos },
    { count: notifsNaoLidas },
    { data: contratosAtivos },
    { data: membro },
  ] = await Promise.all([
    supabase.from('corretores').select('full_name, creci, plano, role').eq('id', user.id).single(),
    supabase.from('matches').select('id', { count: 'exact', head: true })
      .eq('status', 'pendente')
      .or(`request_corretor_id.eq.${user.id},property_corretor_id.eq.${user.id}`),
    // RLS de mensagens ja limita as conversas (negociacoes e parcerias) do corretor
    supabase.from('mensagens').select('id', { count: 'exact', head: true })
      .eq('lida', false).neq('remetente_id', user.id),
    supabase.from('notificacoes').select('id', { count: 'exact', head: true })
      .eq('corretor_id', user.id).eq('lida', false),
    supabase.from('contratos').select('data_inicio, indice_reajuste')
      .eq('corretor_id', user.id).eq('status', 'ativo'),
    supabase.from('membros').select('papel').eq('usuario_id', user.id).eq('status', 'ativo').maybeSingle(),
  ])

  // Alertas do ERP: contratos que precisam de reajuste
  const erpAlertas = (contratosAtivos || []).filter((c: { data_inicio: string | null; indice_reajuste: string | null }) =>
    calcReajuste(c.data_inicio, c.indice_reajuste).precisaReajuste
  ).length

  const corretorNome = corretor?.full_name || user.email || 'Corretor'
  const corretorCreci = corretor?.creci || '—'
  // Sem planos por enquanto (03/12): mensalidade unica com acesso livre
  const corretorSelo = 'Membro BID'

  return (
    <DashboardShell
      sidebar={
        <SidebarWrapper
          corretorNome={corretorNome}
          corretorCreci={corretorCreci}
          corretorSelo={corretorSelo}
          corretorId={user.id}
          matchesPendentes={matchesPendentes || 0}
          chatNaoLidos={chatNaoLidos || 0}
          notifsNaoLidas={notifsNaoLidas || 0}
          planoAtual={corretor?.plano || 'free'}
          erpAlertas={erpAlertas}
          isAdmin={corretor?.role === 'admin'}
          ocultos={menuOculto(membro?.papel)}
        />
      }
    >
      {children}
    </DashboardShell>
  )
}
