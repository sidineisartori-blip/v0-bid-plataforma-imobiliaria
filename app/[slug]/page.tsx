import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

// Link curto do corretor (PRD 3.1): bid.app.br/{slug} -> pagina do corretor,
// que grava o cookie de atribuicao. Rotas fixas do app tem prioridade.
export default async function SlugCurtoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (!/^[a-z0-9-]+$/i.test(slug)) notFound()
  const supabase = await createClient()
  const { data } = await supabase
    .from('corretores')
    .select('slug')
    .eq('slug', slug.toLowerCase())
    .eq('is_active', true)
    .maybeSingle()
  if (!data) notFound()
  redirect(`/corretor/${data.slug}`)
}
