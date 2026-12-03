import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { calcularMatch, bandaMatch, imovelSigiloso, solicitacaoSigilosa } from '@/lib/matching'
import { clienteAdmin } from '@/shared/supabase/admin'
import { situacaoImoveis } from '@/modules/crm/regras/leads'

export const dynamic = 'force-dynamic'

// Preview de compatibilidade para o corretor DONO do imovel ou da solicitacao.
// Dados do outro lado saem sem nome/contato/endereco (PRD 4.2) e com a faixa
// forte/medio/fraco (PRD 5.3). Score 0 (cidade ou negocio incompativel) nao aparece.
export async function GET(req: NextRequest) {
  const supabaseAuth = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => req.cookies.getAll(), setAll: () => {} } }
  )
  const { data: { user } } = await supabaseAuth.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const supabase = clienteAdmin()

  const { searchParams } = new URL(req.url)
  const imovelId = searchParams.get('imovelId')
  const solicitacaoId = searchParams.get('solicitacaoId')

  if (!imovelId && !solicitacaoId) {
    return NextResponse.json({ error: 'imovelId ou solicitacaoId obrigatorio' }, { status: 400 })
  }

  try {
    if (imovelId) {
      const { data: imovel } = await supabase
        .from('imoveis').select('*').eq('id', imovelId).eq('corretor_id', user.id).maybeSingle()
      if (!imovel) return NextResponse.json({ error: 'Imóvel não encontrado' }, { status: 404 })

      const [{ data: solicitacoes }, { data: matchesExistentes }] = await Promise.all([
        supabase.from('solicitacoes').select('*').eq('status', 'ativa'),
        supabase.from('matches').select('solicitacao_id').eq('imovel_id', imovelId),
      ])

      const comMatch = new Set(matchesExistentes?.map((m) => m.solicitacao_id) || [])

      const compativeis = (solicitacoes || [])
        .map((sol) => {
          const { score, detalhe } = calcularMatch(imovel, sol)
          return { ...solicitacaoSigilosa(sol, user.id), score, banda: bandaMatch(score), score_detalhado: detalhe, jaTemMatch: comMatch.has(sol.id) }
        })
        .filter((s) => s.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 30)

      return NextResponse.json({ tipo: 'imovel', compativeis })
    }

    const { data: sol } = await supabase
      .from('solicitacoes').select('*').eq('id', solicitacaoId!).eq('corretor_id', user.id).maybeSingle()
    if (!sol) return NextResponse.json({ error: 'Solicitação não encontrada' }, { status: 404 })

    const [{ data: imoveis }, { data: matchesExistentes }, { data: historico }] = await Promise.all([
      supabase.from('imoveis').select('*').in('status', ['disponivel', 'ativo']).eq('matching_ativo', true),
      supabase.from('matches').select('imovel_id').eq('solicitacao_id', solicitacaoId!),
      // Fase 2: enviados e recusados deste pedido (so marca; o score nao muda)
      supabase.from('interacoes').select('tipo, imovel_id, resultado, ocorreu_em')
        .eq('solicitacao_id', solicitacaoId!).in('tipo', ['imovel_enviado', 'imovel_recusado']),
    ])
    const situacao = situacaoImoveis(historico || [])

    const comMatch = new Set(matchesExistentes?.map((m) => m.imovel_id) || [])

    const compativeis = (imoveis || [])
      .map((im) => {
        const { score, detalhe } = calcularMatch(im, sol)
        const sit = situacao.get(im.id)
        return { ...imovelSigiloso(im, user.id), score, banda: bandaMatch(score), score_detalhado: detalhe, jaTemMatch: comMatch.has(im.id),
          enviado: !!sit?.enviado, recusado: !!sit?.recusado, motivoRecusa: sit?.motivo ?? null }
      })
      .filter((i) => i.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 30)

    return NextResponse.json({ tipo: 'solicitacao', compativeis })
  } catch (err) {
    console.error('[matching/preview] erro:', err)
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 })
  }
}
