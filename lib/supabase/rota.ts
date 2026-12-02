import { NextRequest } from 'next/server'
import { clienteAdmin } from '@/shared/supabase/admin'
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

/** Reexportado por compatibilidade: o cliente admin vive em shared/supabase/admin.ts. */
export { clienteAdmin }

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
