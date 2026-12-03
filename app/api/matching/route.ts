import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { calcularMatch } from '@/lib/matching'
import { clienteAdmin } from '@/shared/supabase/admin'

export const dynamic = 'force-dynamic'

// POST /api/matching — cria match único por intenção explícita do corretor
// Body: { imovelId, solicitacaoId }
export async function POST(request: NextRequest) {
  const supabaseAuth = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => request.cookies.getAll(), setAll: () => {} } }
  )
  const { data: { user } } = await supabaseAuth.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const supabase = clienteAdmin()

  try {
    const { imovelId, solicitacaoId } = await request.json()

    if (!imovelId || !solicitacaoId) {
      return NextResponse.json({ error: 'imovelId e solicitacaoId obrigatorios' }, { status: 400 })
    }

    const [{ data: imovel }, { data: sol }] = await Promise.all([
      supabase.from('imoveis').select('*').eq('id', imovelId).single(),
      supabase.from('solicitacoes').select('*').eq('id', solicitacaoId).single(),
    ])

    if (!imovel) return NextResponse.json({ error: 'Imóvel não encontrado' }, { status: 404 })
    if (!sol) return NextResponse.json({ error: 'Solicitação não encontrada' }, { status: 404 })

    // So quem e dono de um dos lados pode propor a parceria
    if (imovel.corretor_id !== user.id && sol.corretor_id !== user.id) {
      return NextResponse.json({ error: 'Sem permissão' }, { status: 403 })
    }

    // Verifica se match já existe
    const { data: existente } = await supabase
      .from('matches')
      .select('id')
      .eq('imovel_id', imovelId)
      .eq('solicitacao_id', solicitacaoId)
      .maybeSingle()

    if (existente) {
      return NextResponse.json({ ok: true, jaExistia: true, matchId: existente.id })
    }

    const { score, detalhe } = calcularMatch(imovel, sol)
    if (score === 0) {
      return NextResponse.json({ error: 'Imóvel e solicitação incompatíveis (cidade ou tipo de negócio)' }, { status: 422 })
    }
    const tipo = imovel.corretor_id === sol.corretor_id ? 'interno' : 'externo'

    const { data: novoMatch, error: matchErr } = await supabase
      .from('matches')
      .insert({ imovel_id: imovelId, solicitacao_id: solicitacaoId, score, tipo, status: 'pendente', score_detalhado: detalhe })
      .select('id, lead_bloqueado_plano')
      .single()

    if (matchErr || !novoMatch) {
      return NextResponse.json({ error: matchErr?.message || 'Erro ao criar match' }, { status: 500 })
    }

    // Notifica o outro corretor se parceria externa
    if (tipo === 'externo') {
      // Limite do plano (0017): avisar o dono do imovel que o lead esta travado
      const paraDonoImovel = imovel.corretor_id !== user.id
      const travado = paraDonoImovel && !!novoMatch.lead_bloqueado_plano
      await supabase.from('notificacoes').insert({
        corretor_id: paraDonoImovel ? imovel.corretor_id : sol.corretor_id,
        tipo: 'match_externo',
        titulo: travado ? 'Novo lead bloqueado pelo plano' : 'Proposta de parceria recebida!',
        mensagem: travado
          ? `Um corretor tem interesse no seu imóvel (score ${score}%), mas ele já atingiu o limite de leads do seu plano. Evolua o plano para ver e aceitar.`
          : paraDonoImovel
          ? `Um corretor tem interesse no seu imóvel. Score: ${score}%`
          : `Um corretor tem um imóvel compatível com sua solicitação. Score: ${score}%`,
        ...(travado ? { rota: '/plano' } : {}),
        imovel_id: imovelId,
        solicitacao_id: solicitacaoId,
        metadata: { score, matchId: novoMatch.id },
      })
    }

    // Atualiza match_count do imóvel
    const { count } = await supabase
      .from('matches')
      .select('id', { count: 'exact', head: true })
      .eq('imovel_id', imovelId)

    await supabase.from('imoveis').update({ match_count: count ?? 0 }).eq('id', imovelId)

    return NextResponse.json({ ok: true, matchId: novoMatch.id, score, tipo, leadBloqueadoPlano: !!novoMatch.lead_bloqueado_plano })
  } catch (err) {
    console.error('[matching] erro:', err)
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 })
  }
}
