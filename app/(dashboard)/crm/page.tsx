import { createServerSupabaseClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import CRMTabs from '@/components/crm/CRMTabs'
import type { ItemRevisao } from '@/components/crm/RevisaoContatos'
import type { VisitaAgenda } from '@/components/crm/AgendaVisitas'

export const dynamic = 'force-dynamic'

export default async function CRMPage() {
  const supabase = await createServerSupabaseClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const desde = new Date(Date.now() - 30 * 86400000).toISOString()

  const [{ data: negociacoes }, { data: leads }, { data: revisoes }, { data: visitas }] = await Promise.all([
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
        'id, cliente_nome, cliente_phone, cliente_email, tipo_negocio, tipo_imovel, cidade, bairro_desejado, valor_min, valor_max, status, kanban_coluna, created_at, updated_at',
      )
      .eq('corretor_id', user.id)
      .neq('status', 'cancelada')
      .order('created_at', { ascending: false }),

    // Contatos para revisar: a RLS ja limita ao responsavel, dono ou gestor.
    supabase
      .from('pessoas_revisao')
      .select('id, motivo, created_at, candidatos, pessoa:pessoas(id, nome, telefone, email)')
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
  ])

  return (
    <CRMTabs
      negociacoes={negociacoes || []}
      leads={leads || []}
      corretorId={user.id}
      revisoes={(revisoes || []) as unknown as ItemRevisao[]}
      visitas={(visitas || []) as unknown as VisitaAgenda[]}
    />
  )
}
