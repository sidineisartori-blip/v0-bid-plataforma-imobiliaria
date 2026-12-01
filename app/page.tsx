import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import HomePublica from '@/components/home/HomePublica'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'BID — Balcão Imobiliário Digital',
  description: 'Disponibilize seu imóvel ou peça o imóvel que procura. Corretores credenciados cruzam sua necessidade com o mercado.',
}

// Home publica (PRD 3.1/3.3): cadastro de imovel e de pedido. Corretor
// logado vai direto para o painel.
export default async function RootPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (user) redirect('/dashboard')
  return <HomePublica />
}
