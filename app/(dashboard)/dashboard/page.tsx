import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import DashboardClient from '@/components/dashboard/DashboardClient'
import type { Match, Imovel, Solicitacao, Negociacao } from '@/types/bid'

export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Buscar IDs de imoveis e solicitacoes do corretor para filtrar matches
  const [
    { data: corretor },
    { data: imoveis },
    { data: solicitacoes },
    { data: negociacoes },
    { data: contratos },
    { data: cobrancasAtrasadas },
    { data: repassesPendentes },
  ] = await Promise.all([
    supabase.from('corretores').select('*, status_financeiro').eq('id', user.id).single(),
    // So as colunas que o painel mostra (sem fotos/descricao)
    supabase.from('imoveis').select('id, titulo, status, bairro, cidade, valor, tipo_imovel, lancamento, created_at').eq('corretor_id', user.id).order('created_at', { ascending: false }),
    supabase.from('solicitacoes').select('id, status').eq('corretor_id', user.id).eq('status', 'ativa'),
    supabase.from('negociacoes').select('id, coluna, parceria_id, updated_at').eq('corretor_id', user.id).order('updated_at', { ascending: false }),
    // Contratos ativos para alertas
    supabase
      .from('contratos')
      .select('id, tipo, status, data_inicio, data_fim, indice_reajuste, cliente_nome, valor_aluguel')
      .eq('corretor_id', user.id)
      .eq('status', 'ativo'),
    // Cobranças atrasadas
    supabase
      .from('contrato_parcelas')
      .select('id, valor, competencia')
      .eq('corretor_id', user.id)
      .eq('status', 'atrasado'),
    // Repasses pendentes
    supabase
      .from('repasses')
      .select('id, valor_liquido')
      .eq('corretor_id', user.id)
      .eq('status', 'pendente'),
  ])

  // Matches pendentes em que o corretor esta de um dos lados (colunas
  // preenchidas por trigger), sem montar listas de IDs na URL
  const { data: matchesData } = await supabase
    .from('matches')
    .select('id,imovel_id,solicitacao_id,score,tipo,status,created_at,imovel:imoveis(titulo,bairro,cidade,valor),solicitacao:solicitacoes(cliente_nome,cidade)')
    .eq('status', 'pendente')
    .or(`request_corretor_id.eq.${user.id},property_corretor_id.eq.${user.id}`)
    .order('score', { ascending: false })
    .limit(50)

  const matches = (matchesData || []).map((m: Record<string, unknown>) => ({
    ...m,
    imovel: Array.isArray(m.imovel) ? m.imovel[0] || null : m.imovel,
    solicitacao: Array.isArray(m.solicitacao) ? m.solicitacao[0] || null : m.solicitacao,
  })) as Match[]

  return (
    <DashboardClient
      corretor={corretor}
      imoveis={(imoveis || []) as unknown as Imovel[]}
      solicitacoes={(solicitacoes || []) as unknown as Solicitacao[]}
      matches={matches}
      negociacoes={(negociacoes || []) as unknown as Negociacao[]}
      contratos={contratos || []}
      cobrancasAtrasadas={cobrancasAtrasadas || []}
      repassesPendentes={repassesPendentes || []}
    />
  )
}
