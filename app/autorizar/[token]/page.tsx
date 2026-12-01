import { notFound } from 'next/navigation'
import { clienteAdmin } from '@/lib/supabase/rota'
import AutorizarClient from './AutorizarClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Autorização do imóvel — BID', robots: { index: false } }

// PRD 3.2: proprietario le e aprova a Autorizacao de Venda.
export default async function AutorizarPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!/^[0-9a-f-]{36}$/i.test(token)) notFound()
  const { data: im } = await clienteAdmin()
    .from('imoveis')
    .select('autorizacao_texto, authorization_status, autorizada_em, autorizacao_nome, autorizacao_hash')
    .eq('autorizacao_token', token)
    .maybeSingle()
  if (!im?.autorizacao_texto) notFound()
  return (
    <AutorizarClient
      token={token}
      texto={im.autorizacao_texto}
      status={im.authorization_status}
      autorizadaEm={im.autorizada_em}
      autorizadaPor={im.autorizacao_nome}
      hash={im.autorizacao_hash}
    />
  )
}
