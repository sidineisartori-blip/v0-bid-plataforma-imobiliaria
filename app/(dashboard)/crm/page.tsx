import { createServerSupabaseClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import CRMTabs from '@/components/crm/CRMTabs'
import type { ItemRevisao } from '@/components/crm/RevisaoContatos'
import type { VisitaAgenda, PropostaVencendo } from '@/components/crm/AgendaVisitas'
import { hojeSP } from '@/modules/crm/regras/propostas'
import type { FollowUpAgenda } from '@/modules/crm/regras/agenda'
import { normalizarEtapa } from '@/lib/kanban'
import { CarteiraEquipe, SeletorCarteira } from '@/components/equipe/CarteiraEquipe'
import { minhaEquipe } from '@/modules/core/equipe/servidor'
import { podeVerCarteiraEquipe } from '@/modules/core/equipe/regras/equipe'

export const dynamic = 'force-dynamic'

export default async function CRMPage({ searchParams }: { searchParams: Promise<{ aba?: string; ver?: string }> }) {
  const { aba, ver } = await searchParams
  const supabase = await createServerSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // N-20 (decisao do usuario em 11/12): dono, gestor e assistente veem o funil da
  // equipe, so leitura, como em Imoveis e Solicitacoes. O banco ja limita a org.
  const equipe = await minhaEquipe(supabase, user.id)
  const temEquipe = podeVerCarteiraEquipe(equipe.papel) && equipe.ativos.size > 1 && !!equipe.orgId
  if (temEquipe && ver === 'equipe') {
    const { data } = await supabase.from('negociacoes')
      .select('id, coluna, titulo, detalhe, corretor_id, parceria_id, updated_at, parceria:parcerias(match:matches(tipo, imovel:imoveis(titulo, bairro, cidade)))')
      .eq('org_id', equipe.orgId!).order('updated_at', { ascending: false })
    type Linha = { id: string; coluna: string | null; titulo: string | null; detalhe: string | null; corretor_id: string; parceria_id: string | null; parceria: { match: { tipo: string | null; imovel: { titulo: string | null; bairro: string | null; cidade: string | null } | null } | null } | null }
    return (
      <>
        <SeletorCarteira base="/crm" atual="equipe" pessoas={equipe.ativos.size} />
        <CarteiraEquipe titulo="Negociações" vazio="A equipe ainda não tem negociações."
          nota="Só leitura: cada corretor move os próprios cards."
          linhas={((data || []) as unknown as Linha[]).map((n) => {
            const im = n.parceria?.match?.imovel
            return {
              id: n.id,
              titulo: im?.titulo || n.titulo || (n.parceria_id ? 'Negociação de match' : 'Negociação'),
              detalhe: [im?.bairro, im?.cidade, n.parceria?.match?.tipo === 'externo' ? 'parceria' : null, !im ? n.detalhe : null].filter(Boolean).join(' · '),
              situacao: normalizarEtapa(n.coluna),
              responsavel: equipe.nomes.get(n.corretor_id) || 'Sem responsável',
            }
          })} />
      </>
    )
  }

  const desde = new Date(Date.now() - 30 * 86400000).toISOString()

  const [{ data: negociacoes }, { data: leads }, { data: revisoes }, { data: visitas }, { data: propostas }, { data: followUps }] = await Promise.all([
    supabase
      .from('negociacoes')
      .select(
        `
        *,
        parceria:parcerias(
          id, comissao_split, status, dados_liberados,
          corretor_proponente_id, corretor_receptor_id,
          match:matches(
            score, tipo,
            imovel:imoveis(id, titulo, bairro, cidade, valor),
            solicitacao:solicitacoes(cliente_nome, cidade)
          )
        )
      `,
      )
      .eq('corretor_id', user.id)
      .order('updated_at', { ascending: false }),

    supabase
      .from('solicitacoes')
      .select(
        'id, cliente_nome, cliente_phone, cliente_email, tipo_negocio, tipo_imovel, cidade, bairro_desejado, valor_min, valor_max, status, kanban_coluna, created_at, updated_at, perdida_em, motivo_perda, reativada_em, ultima_interacao_em',
      )
      .eq('corretor_id', user.id)
      .neq('status', 'cancelada')
      .order('created_at', { ascending: false }),

    // Contatos para revisar: a RLS ja limita ao responsavel, dono ou gestor.
    supabase
      .from('pessoas_revisao')
      .select('id, motivo, created_at, candidatos, dados_novos, registro, pessoa:pessoas(id, nome, telefone, email, documento)')
      .eq('status', 'pendente')
      .order('created_at', { ascending: false })
      .limit(100),

    // Agenda: a RLS mostra as visitas do corretor, da equipe (pelo papel) e de parcerias liberadas
    supabase
      .from('visitas')
      .select('id, status, agendada_para, duracao_min, local_encontro, observacoes, feedback_cliente, interesse, motivo_cancelamento, corretor_id, parceria_id, imovel:imoveis(id, titulo, tipo_imovel, bairro, cidade), solicitacao:solicitacoes(id, cliente_nome)')
      .or(`status.eq.agendada,agendada_para.gte.${desde}`)
      .order('agendada_para', { ascending: true })
      .limit(300),

    // Agenda: propostas em aberto que vencem nos proximos 3 dias
    supabase
      .from('propostas')
      .select('id, valor, autor, validade, imovel:imoveis(titulo, tipo_imovel, bairro, cidade)')
      .eq('status', 'enviada')
      .gte('validade', hojeSP())
      .lte('validade', hojeSP(new Date(Date.now() + 3 * 86400000)))
      .order('validade', { ascending: true })
      .limit(50),

    // Agenda: follow-ups automaticos pendentes do corretor ate daqui a 8 dias
    supabase
      .from('follow_ups')
      .select('id, solicitacao_id, cliente_nome, cliente_phone, tipo_negocio, cidade, agendado_para, status, contador')
      .eq('corretor_id', user.id)
      .eq('status', 'pendente')
      .lte('agendado_para', new Date(Date.now() + 8 * 86400000).toISOString())
      .order('agendado_para', { ascending: true })
      .limit(100),
  ])

  return (
    <>
    {temEquipe && <SeletorCarteira base="/crm" atual="minha" pessoas={equipe.ativos.size} />}
    <CRMTabs
      negociacoes={negociacoes || []}
      leads={leads || []}
      corretorId={user.id}
      revisoes={(revisoes || []) as unknown as ItemRevisao[]}
      visitas={(visitas || []) as unknown as VisitaAgenda[]}
      propostas={(propostas || []) as unknown as PropostaVencendo[]}
      followUps={(followUps || []) as FollowUpAgenda[]}
      abaInicial={aba}
    />
    </>
  )
}
