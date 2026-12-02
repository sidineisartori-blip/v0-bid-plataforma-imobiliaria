import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

/**
 * Link curto do corretor (PRD 3.1): bid.app.br/{slug} -> /corretor/{slug},
 * pagina que grava o cookie de atribuicao. Rotas fixas do app tem prioridade.
 *
 * E um route handler (e nao uma pagina) para responder com redirecionamento
 * HTTP de verdade (307): numa pagina, o loading.tsx faz o Next transmitir a
 * resposta e o redirect vira 200 + script, que previas de link do WhatsApp e
 * buscadores nao seguem. Slug inexistente volta para a home.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const destino = new URL('/', req.url)

  if (/^[a-z0-9-]+$/i.test(slug)) {
    const supabase = await createClient()
    const { data } = await supabase
      .from('corretores')
      .select('slug')
      .eq('slug', slug.toLowerCase())
      .eq('is_active', true)
      .maybeSingle()
    if (data?.slug) destino.pathname = `/corretor/${data.slug}`
  }

  // Preserva utm_* e demais parametros do link divulgado
  destino.search = req.nextUrl.search
  return NextResponse.redirect(destino, 307)
}
