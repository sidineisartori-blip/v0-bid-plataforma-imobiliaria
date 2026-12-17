import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { SITE_URL } from '@/lib/site-url'
import { dominioDoSlug, ehRotaDoPainel, ehRotaDoSite, slugDoHost } from '@/lib/site/dominios'

// Prazo de atribuicao da slug (PRD 3.1: conforme a autorizacao de venda)
const DIAS_ATRIBUICAO_SLUG = 90

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const pathname = request.nextUrl.pathname

  // Domínio próprio do site (forma A): o site responde na raiz do domínio;
  // o painel continua no endereço do BID.
  const slugDominio = slugDoHost(request.headers.get('host'))
  if (slugDominio) {
    const prefixo = `/s/${slugDominio}`
    if (pathname === prefixo || pathname.startsWith(prefixo + '/')) {
      const url = request.nextUrl.clone()
      url.pathname = pathname.slice(prefixo.length) || '/'
      return NextResponse.redirect(url, 308)
    }
    if (pathname === '/sitemap.xml') {
      const url = request.nextUrl.clone()
      url.pathname = `${prefixo}/sitemap.xml`
      return NextResponse.rewrite(url)
    }
    if (ehRotaDoSite(pathname)) {
      const url = request.nextUrl.clone()
      url.pathname = prefixo + (pathname === '/' ? '' : pathname)
      return NextResponse.rewrite(url)
    }
    // Nunca redirecionar para o próprio domínio do site (evita laço se SITE_URL
    // apontar para ele por engano)
    if (ehRotaDoPainel(pathname) && slugDoHost(new URL(SITE_URL).host) !== slugDominio) {
      return NextResponse.redirect(`${SITE_URL}${pathname}${request.nextUrl.search}`, 307)
    }
  } else {
    // Site com domínio próprio ativo: o endereço antigo /s/<slug> leva para o domínio
    const m = pathname.match(/^\/s\/([a-z0-9-]+)(\/.*)?$/i)
    const dominio = m ? dominioDoSlug(m[1].toLowerCase()) : null
    if (m && dominio) {
      return NextResponse.redirect(`${dominio}${m[2] || ''}${request.nextUrl.search}`, 308)
    }
  }

  // PRD 3.1: visitar a pagina do corretor grava a slug dele; pedidos e imoveis
  // cadastrados na home do BID dentro do prazo sao atribuidos a esse corretor
  const ref = pathname.match(/^\/corretor\/([a-z0-9-]+)\/?$/i)
  if (ref) {
    supabaseResponse.cookies.set('bid_ref', ref[1].toLowerCase(), {
      maxAge: 60 * 60 * 24 * DIAS_ATRIBUICAO_SLUG,
      path: '/',
      sameSite: 'lax',
      httpOnly: true,
      secure: true,
    })
    return supabaseResponse
  }

  // Rotas do admin usam JWT proprio — nao requerem sessao Supabase
  if (pathname.startsWith('/admin')) {
    return supabaseResponse
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Rotas protegidas do dashboard (requerem sessao Supabase)
  const protectedRoutes = [
    '/dashboard',
    '/imoveis',
    '/solicitacoes',
    '/matches',
    '/crm',
    '/chat',
    '/plano',
    '/hub',
    '/site',
    '/avaliacoes',
    '/notificacoes',
    '/credenciamento',
    '/matching',
    '/erp',
    '/negociacoes',
    '/contratos',
    '/leads',
    '/perfil',
    '/relatorios',
    '/demanda',
    '/equipe',
  ]

  // Caminho exato ou subpagina: '/site' nao pode capturar '/sitemap.xml'
  const isProtected = protectedRoutes.some((route) => pathname === route || pathname.startsWith(route + '/'))

  if (!user && isProtected) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('redirect', pathname)
    return NextResponse.redirect(loginUrl)
  }

  // Redireciona usuario autenticado que tenta acessar login/cadastro
  if (user && (pathname === '/login' || pathname === '/cadastro')) {
    const dashboardUrl = new URL('/dashboard', request.url)
    return NextResponse.redirect(dashboardUrl)
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
