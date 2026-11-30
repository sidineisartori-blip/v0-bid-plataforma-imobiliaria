import { NextRequest } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'

/** Usuario logado da requisicao (ou null). */
export async function usuarioDaRequisicao(req: NextRequest) {
  const supabaseAuth = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => req.cookies.getAll(), setAll: () => {} } }
  )
  const { data: { user } } = await supabaseAuth.auth.getUser()
  return user
}

/** Cliente com service role — so em rotas de servidor, sempre depois de checar o usuario. */
export function clienteAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  )
}

type Admin = ReturnType<typeof clienteAdmin>

/** Carrega o match com os donos dos dois lados e diz de que lado(s) o usuario esta. */
export async function matchComLados(admin: Admin, matchId: string, userId: string) {
  const { data: match } = await admin
    .from('matches')
    .select('*, imovel:imoveis(id, titulo, corretor_id), solicitacao:solicitacoes(id, corretor_id)')
    .eq('id', matchId)
    .maybeSingle()
  if (!match) return null
  const im = match.imovel as { id: string; titulo: string | null; corretor_id: string } | null
  const sol = match.solicitacao as { id: string; corretor_id: string } | null
  const ladoImovel = im?.corretor_id === userId
  const ladoSolicitacao = sol?.corretor_id === userId
  return { match, im, sol, ladoImovel, ladoSolicitacao }
}
