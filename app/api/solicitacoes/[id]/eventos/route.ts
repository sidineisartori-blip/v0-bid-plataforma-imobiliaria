import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { paraEventoLegado, type Interacao } from '@/modules/crm/regras/interacoes'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id: solicitacaoId } = await params

  // IDOR: garante que a solicitação pertence ao corretor
  const { data: sol, error: solError } = await supabase
    .from('solicitacoes')
    .select('id')
    .eq('id', solicitacaoId)
    .eq('corretor_id', user.id)
    .single()

  if (solError || !sol) {
    return NextResponse.json({ error: 'Solicitação não encontrada' }, { status: 404 })
  }

  // Fase 2: a linha do tempo le de interacoes (copia de solicitacao_eventos e demais
  // registros). Devolve no formato antigo para a tela atual.
  const { data: interacoes, error } = await supabase
    .from('interacoes')
    .select('id, corretor_id, created_by, solicitacao_id, imovel_id, tipo, canal, resultado, detalhe, metadata, ocorreu_em')
    .eq('solicitacao_id', solicitacaoId)
    .order('ocorreu_em', { ascending: false })
    .limit(200)

  if (error) {
    console.error('[solicitacoes/eventos]', error)
    return NextResponse.json({ error: 'Erro ao carregar o histórico' }, { status: 500 })
  }

  return NextResponse.json((interacoes ?? []).map((i) => paraEventoLegado(i as Interacao)))
}
