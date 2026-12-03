import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { calcularMatch } from '@/lib/matching'
import { clienteAdmin } from '@/shared/supabase/admin'

export const dynamic = 'force-dynamic'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Verifica autenticação
  const supabaseAuth = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => request.cookies.getAll(), setAll: () => {} } }
  )
  const { data: { user } } = await supabaseAuth.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const supabase = clienteAdmin()

  try {
    const { id: solicitacaoId } = await params

    // Valida que a solicitação pertence ao usuário
    const { data: solicitacao, error: solErr } = await supabase
      .from('solicitacoes')
      .select('*')
      .eq('id', solicitacaoId)
      .eq('corretor_id', user.id)
      .single()

    if (solErr || !solicitacao) {
      return NextResponse.json({ error: 'Solicitação não encontrada' }, { status: 404 })
    }

    // Busca imóveis compatíveis (mesma cidade, ativos)
    const { data: imoveis } = await supabase
      .from('imoveis')
      .select('*')
      .in('status', ['disponivel', 'ativo'])
      .eq('matching_ativo', true)

    // Busca matches já existentes para esta solicitação em uma única query
    const { data: matchesExistentes } = await supabase
      .from('matches')
      .select('imovel_id')
      .eq('solicitacao_id', solicitacaoId)

    const imoveisComMatch = new Set(matchesExistentes?.map((m) => m.imovel_id) || [])

    const novosMatches: { imovel_id: string; solicitacao_id: string; score: number; tipo: string; status: string; score_detalhado: object }[] = []
    const novasNotificacoes: { corretor_id: string; tipo: string; titulo: string; mensagem: string; imovel_id: string; solicitacao_id: string; rota?: string }[] = []

    for (const imovel of imoveis || []) {
      if (imoveisComMatch.has(imovel.id)) continue

      const { score, detalhe } = calcularMatch(imovel, solicitacao)
      if (score < 70) continue

      const tipo = imovel.corretor_id === solicitacao.corretor_id ? 'interno' : 'externo'

      novosMatches.push({
        imovel_id: imovel.id,
        solicitacao_id: solicitacaoId,
        score,
        tipo,
        status: 'pendente',
        score_detalhado: detalhe,
      })

      if (tipo === 'externo') {
        novasNotificacoes.push({
          corretor_id: imovel.corretor_id,
          tipo: 'match_externo',
          titulo: 'Novo Match!',
          mensagem: `Seu imóvel tem compatibilidade com uma solicitação. Score: ${score}%`,
          imovel_id: imovel.id,
          solicitacao_id: solicitacaoId,
        })
      }
    }

    let travados = new Set<string>()
    if (novosMatches.length > 0) {
      const { data: ins } = await supabase.from('matches').insert(novosMatches).select('id')
      // Consulta separada: no RETURNING do insert as linhas do mesmo lote nao se enxergam
      const { data: tr } = ins?.length
        ? await supabase.from('matches').select('imovel_id, lead_bloqueado_plano').in('id', ins.map((m) => m.id))
        : { data: [] }
      travados = new Set((tr || []).filter((m) => m.lead_bloqueado_plano).map((m) => m.imovel_id as string))
    }
    // Limite do plano (0017): lead alem do limite do imovel chega ao dono como bloqueado
    for (const n of novasNotificacoes) {
      if (!travados.has(n.imovel_id)) continue
      n.titulo = 'Novo lead bloqueado pelo plano'
      n.mensagem = 'Seu imóvel recebeu mais um lead, mas já atingiu o limite de leads do seu plano. Evolua o plano para ver e aceitar.'
      n.rota = '/plano'
    }
    if (novasNotificacoes.length > 0) {
      await supabase.from('notificacoes').insert(novasNotificacoes)
    }

    return NextResponse.json({
      matchesGerados: novosMatches.length,
      matches: novosMatches,
    })
  } catch (err) {
    console.error('[matching/solicitacao] erro:', err)
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 })
  }
}
