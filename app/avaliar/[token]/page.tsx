import { notFound } from 'next/navigation'
import { clienteAdmin } from '@/lib/supabase/rota'
import AvaliarClient from './AvaliarClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Avalie seu corretor — BID', robots: { index: false } }

export default async function AvaliarPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!/^[0-9a-f-]{36}$/i.test(token)) notFound()
  const { data } = await clienteAdmin()
    .from('avaliacoes_cliente')
    .select('respondida_em, origem, corretor:corretores(full_name)')
    .eq('token', token)
    .maybeSingle()
  if (!data) notFound()
  const c = Array.isArray(data.corretor) ? data.corretor[0] : data.corretor
  return <AvaliarClient token={token} corretor={c?.full_name || 'seu corretor'} jaRespondida={!!data.respondida_em} />
}
