import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import EquipeClient, { type ConvitePendente, type Membro } from '@/components/equipe/EquipeClient'

export const dynamic = 'force-dynamic'

// Fase 3, Etapa 1: equipe da organizacao ativa (0025)
export default async function EquipePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login?redirect=/equipe')

  const { data: minha } = await supabase.from('membros')
    .select('org_id, papel, organizacoes(nome, tipo, criada_por)')
    .eq('usuario_id', user.id).eq('status', 'ativo').maybeSingle()
  const org = minha?.organizacoes as unknown as { nome: string; tipo: string; criada_por: string | null } | null

  const { data: membros } = await supabase.rpc('equipe_listar')

  let convites: ConvitePendente[] = []
  if (minha && ['dono', 'gestor'].includes(minha.papel)) {
    const { data } = await supabase.from('convites')
      .select('id, email, papel, created_at, expira_em')
      .eq('org_id', minha.org_id).is('aceito_em', null).is('cancelado_em', null)
      .gt('expira_em', new Date().toISOString())
      .order('created_at', { ascending: false })
    convites = (data || []) as ConvitePendente[]
  }

  return (
    <EquipeClient
      orgNome={org?.nome || 'Minha organização'}
      meuPapel={minha?.papel || null}
      orgPropria={org?.criada_por === user.id}
      membros={(membros || []) as Membro[]}
      convites={convites}
    />
  )
}
