import { notFound } from 'next/navigation'
import { clienteAdmin } from '@/lib/supabase/rota'
import EscolhaCorretorClient from './EscolhaCorretorClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Seu corretor — BID', robots: { index: false } }

// PRD 3.2: proprietario ve os dados do corretor sugerido e aceita ou troca.
export default async function EscolhaCorretorPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!/^[0-9a-f-]{36}$/i.test(token)) notFound()
  const admin = clienteAdmin()
  const { data: im } = await admin
    .from('imoveis')
    .select('id, tipo_imovel, tipo_negocio, cidade, bairro, gestor_status, corretor:corretores(full_name, creci, creci_estado, avatar_url, nota_media, total_avaliacoes, deals_closed, score, bio)')
    .eq('gestor_token', token)
    .maybeSingle()
  if (!im) notFound()
  const corretor = (Array.isArray(im.corretor) ? im.corretor[0] : im.corretor) || null
  return (
    <EscolhaCorretorClient
      token={token}
      status={im.gestor_status}
      imovel={{ tipo: im.tipo_imovel, negocio: im.tipo_negocio, cidade: im.cidade, bairro: im.bairro }}
      corretor={corretor}
    />
  )
}
