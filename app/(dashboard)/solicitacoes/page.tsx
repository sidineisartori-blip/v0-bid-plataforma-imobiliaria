import { createClient } from '@/lib/supabase/server'
export const dynamic = 'force-dynamic'
import { redirect } from 'next/navigation'
import SolicitacoesClient from '@/components/solicitacoes/SolicitacoesClient'
import { CarteiraEquipe, SeletorCarteira } from '@/components/equipe/CarteiraEquipe'
import { minhaEquipe } from '@/modules/core/equipe/servidor'
import { podeVerCarteiraEquipe } from '@/modules/core/equipe/regras/equipe'

const reais = (v: number | null) => (v ? `até R$ ${Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}` : null)

export default async function SolicitacoesPage({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Fase 3, Etapa 2: dono, gestor e assistente veem os pedidos da equipe (so leitura)
  const equipe = await minhaEquipe(supabase, user.id)
  const temEquipe = podeVerCarteiraEquipe(equipe.papel) && equipe.ativos.size > 1 && !!equipe.orgId
  const verEquipe = temEquipe && (await searchParams).ver === 'equipe'

  if (verEquipe) {
    const { data } = await supabase.from('solicitacoes')
      .select('id, cliente_nome, tipo_imovel, tipo_negocio, cidade, valor_max, status, corretor_id')
      .eq('org_id', equipe.orgId!).order('created_at', { ascending: false })
    return (
      <>
        <SeletorCarteira base="/solicitacoes" atual="equipe" pessoas={equipe.ativos.size} />
        <CarteiraEquipe titulo="Solicitações" vazio="A equipe ainda não tem solicitações."
          linhas={(data || []).map((s) => ({
            id: s.id,
            titulo: s.cliente_nome || 'Cliente',
            detalhe: [s.tipo_imovel, s.tipo_negocio, s.cidade, reais(s.valor_max)].filter(Boolean).join(' · '),
            situacao: s.status || '—',
            responsavel: equipe.nomes.get(s.corretor_id) || 'Sem responsável',
          }))} />
      </>
    )
  }

  const [{ data: solicitacoes }, { data: cidades }] = await Promise.all([
    supabase
      .from('solicitacoes')
      .select('*, ultimo_contato_em, qtd_imoveis_enviados, ultimo_followup_status, ultimo_followup_em')
      .eq('corretor_id', user.id)
      .order('created_at', { ascending: false }),
    supabase.from('cities').select('id, name, state').eq('active', true).order('name'),
  ])

  return (
    <>
      {temEquipe && <SeletorCarteira base="/solicitacoes" atual="minha" pessoas={equipe.ativos.size} />}
      <SolicitacoesClient
        solicitacoes={solicitacoes || []}
        cidades={cidades || []}
        corretorId={user.id}
      />
    </>
  )
}
