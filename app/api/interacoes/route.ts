import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ehUuid, validarNovaInteracao } from '@/modules/crm/regras/linha-do-tempo'

const CAMPOS = 'id, tipo, canal, resultado, detalhe, ocorreu_em, created_by, solicitacao_id, negociacao_id, parceria_id, imovel_id, imovel:imoveis(id, titulo, tipo_imovel, bairro, cidade)'

/**
 * Linha do tempo do painel de detalhe (lead ou negociacao).
 * Le com o cliente do usuario: a RLS de interacoes so mostra o que e dele
 * (ou da equipe, pelo papel). O parceiro nao ve o historico do outro lado.
 */
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const p = req.nextUrl.searchParams
  const filtros = (['solicitacao_id', 'negociacao_id', 'parceria_id'] as const)
    .map((k) => [k, p.get(k)] as const)
    .filter(([, v]) => v)
  if (!filtros.length) return NextResponse.json({ error: 'Informe o lead ou a negociação' }, { status: 400 })
  // Valida antes de montar o filtro .or() (evita injecao no filtro)
  if (filtros.some(([, v]) => !ehUuid(v))) return NextResponse.json({ error: 'Identificador inválido' }, { status: 400 })

  const { data, error } = await supabase.from('interacoes').select(CAMPOS)
    .or(filtros.map(([k, v]) => `${k}.eq.${v}`).join(','))
    .order('ocorreu_em', { ascending: false })
    .limit(200)
  if (error) {
    console.error('[interacoes GET]', error)
    return NextResponse.json({ error: 'Erro ao carregar o histórico' }, { status: 500 })
  }
  return NextResponse.json(data ?? [])
}

/**
 * Registra contato ou nota numa negociacao, ou nota num lead. Contato de lead usa
 * /api/solicitacoes/[id]/contato (tambem atualiza ultimo_contato_em).
 * Responsavel e sempre o proprio usuario; o vinculo e lido com a RLS dele.
 */
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json().catch(() => null) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Pedido inválido' }, { status: 400 })
  const erro = validarNovaInteracao({ tipo: body.tipo, canal: body.canal, detalhe: body.detalhe })
  if (erro) return NextResponse.json({ error: erro }, { status: 400 })

  let vinculo: { negociacao_id: string | null; parceria_id: string | null; solicitacao_id: string | null }
  if (ehUuid(body.negociacao_id)) {
    const { data: neg } = await supabase.from('negociacoes').select('id, parceria_id').eq('id', body.negociacao_id).maybeSingle()
    if (!neg) return NextResponse.json({ error: 'Negociação não encontrada' }, { status: 404 })
    vinculo = { negociacao_id: neg.id, parceria_id: neg.parceria_id, solicitacao_id: null }
  } else if (ehUuid(body.solicitacao_id) && body.tipo === 'nota') {
    const { data: sol } = await supabase.from('solicitacoes').select('id').eq('id', body.solicitacao_id).maybeSingle()
    if (!sol) return NextResponse.json({ error: 'Lead não encontrado' }, { status: 404 })
    vinculo = { negociacao_id: null, parceria_id: null, solicitacao_id: sol.id }
  } else {
    return NextResponse.json({ error: 'Informe a negociação (ou o lead, para nota)' }, { status: 400 })
  }

  const { data, error } = await supabase.from('interacoes').insert({
    corretor_id: user.id,
    created_by: user.id,
    ...vinculo,
    tipo: body.tipo as string,
    canal: body.tipo === 'contato' ? body.canal as string : null,
    detalhe: typeof body.detalhe === 'string' ? body.detalhe.trim().slice(0, 1000) || null : null,
    metadata: { origem: 'painel' },
  }).select(CAMPOS).single()
  if (error || !data) {
    console.error('[interacoes POST]', error)
    return NextResponse.json({ error: 'Não foi possível registrar' }, { status: 400 })
  }
  return NextResponse.json(data, { status: 201 })
}
