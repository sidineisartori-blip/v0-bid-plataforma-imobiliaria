import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'

export const dynamic = 'force-dynamic'

/**
 * Conclui uma negociacao (PRD 9.2): marca a negociacao dos DOIS corretores
 * como concluida, encerra a parceria e o match, e inativa o imovel em todo o
 * ecossistema (status 'concluido', fora do matching e do site).
 *
 * Roda no servidor porque o imovel normalmente pertence ao outro corretor,
 * e o RLS nao deixa um corretor alterar o imovel do parceiro.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabaseAuth = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => req.cookies.getAll(), setAll: () => {} } }
  )
  const { data: { user } } = await supabaseAuth.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  )

  const { id } = await params
  const { data: neg } = await admin
    .from('negociacoes')
    .select('id, corretor_id, parceria_id, parceria:parcerias(id, match_id, corretor_proponente_id, corretor_receptor_id, match:matches(id, imovel_id, solicitacao_id))')
    .eq('id', id)
    .maybeSingle()

  if (!neg || neg.corretor_id !== user.id) {
    return NextResponse.json({ error: 'Negociação não encontrada' }, { status: 404 })
  }

  const agora = new Date().toISOString()
  const parceria = (Array.isArray(neg.parceria) ? neg.parceria[0] : neg.parceria) as
    | { id: string; match: { id: string; imovel_id: string; solicitacao_id: string } | { id: string; imovel_id: string; solicitacao_id: string }[] | null }
    | null
  const match = parceria ? (Array.isArray(parceria.match) ? parceria.match[0] : parceria.match) : null

  // Negociacao dos dois lados
  if (neg.parceria_id) {
    await admin.from('negociacoes').update({ coluna: 'Concluido', updated_at: agora }).eq('parceria_id', neg.parceria_id)
    await admin.from('parcerias').update({ status: 'concluida' }).eq('id', neg.parceria_id)
  } else {
    await admin.from('negociacoes').update({ coluna: 'Concluido', updated_at: agora }).eq('id', id)
  }

  let imovelInativado = false
  if (match?.imovel_id) {
    const { error } = await admin
      .from('imoveis')
      .update({ status: 'concluido', matching_ativo: false, publico_no_site: false })
      .eq('id', match.imovel_id)
    imovelInativado = !error
    if (error) console.error('[concluir] imovel:', error.message)

    // Outros matches pendentes desse imovel deixam de valer
    await admin.from('matches').update({ status: 'recusado' }).eq('imovel_id', match.imovel_id).eq('status', 'pendente')
  }
  if (match?.solicitacao_id) {
    await admin.from('solicitacoes').update({ status: 'concluida' }).eq('id', match.solicitacao_id)
  }

  return NextResponse.json({ ok: true, imovelInativado })
}
