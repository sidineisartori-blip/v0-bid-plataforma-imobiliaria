import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import ChatClient from '@/components/chat/ChatClient'

export const dynamic = 'force-dynamic'

export default async function ChatPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Filtra negociações onde o corretor é proponente ou receptor
  const { data: negociacoes } = await supabase
    .from('negociacoes')
    .select(`
      id, coluna, updated_at,
      parceria:parcerias(
        id, comissao_split,
        corretor_proponente_id, corretor_receptor_id,
        match:matches(
          imovel:imoveis(titulo, bairro, cidade),
          solicitacao:solicitacoes(cliente_nome)
        ),
        proponente:corretores!parcerias_corretor_proponente_id_fkey(id, full_name, avatar_url),
        receptor:corretores!parcerias_corretor_receptor_id_fkey(id, full_name, avatar_url)
      )
    `)
    .eq('corretor_id', user.id)
    .order('updated_at', { ascending: false })

  // Mensagens sao da parceria (os dois corretores conversam nela); mapeia
  // de volta para a negociacao deste corretor para o contador de nao lidas.
  const negPorParceria = new Map<string, string>()
  for (const n of (negociacoes || []) as unknown as { id: string; parceria: { id: string } | null }[]) {
    if (n.parceria?.id) negPorParceria.set(n.parceria.id, n.id)
  }
  const parceriaIds = [...negPorParceria.keys()]

  const { data: brutas } = parceriaIds.length
    ? await supabase
        .from('mensagens')
        .select('parceria_id')
        .in('parceria_id', parceriaIds)
        .eq('lida', false)
        .neq('remetente_id', user.id)
    : { data: [] }
  const naoLidas = (brutas || []).map((m: { parceria_id: string }) => ({ negociacao_id: negPorParceria.get(m.parceria_id) || '' }))

  return (
    <ChatClient
      negociacoes={(negociacoes || []) as unknown as React.ComponentProps<typeof ChatClient>['negociacoes']}
      naoLidas={naoLidas || []}
      corretorId={user.id}
    />
  )
}
