import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { MOTIVOS_RECUSA, validarRecusa, type MotivoRecusa } from '@/modules/crm/regras/leads'

/**
 * POST { imovel_id, motivo, detalhe? }: o cliente recusou o imovel.
 * POST { imovel_id, reconsiderar: true }: desfaz a recusa (volta a aparecer).
 * Grava em interacoes (historico so de acrescimo) com o cliente do usuario:
 * a RLS de interacoes exige que ele seja o responsavel e membro ativo.
 * Nao mexe no score nem no matching (decisao D3): e so filtro na tela do pedido.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id: solicitacaoId } = await params
  const body = await req.json().catch(() => ({})) as Record<string, unknown>
  const imovelId = typeof body.imovel_id === 'string' ? body.imovel_id : null
  if (!imovelId) return NextResponse.json({ error: 'imovel_id é obrigatório' }, { status: 400 })

  const reconsiderar = body.reconsiderar === true
  const motivo = typeof body.motivo === 'string' ? body.motivo : null
  const detalhe = typeof body.detalhe === 'string' ? body.detalhe.trim().slice(0, 500) || null : null
  if (!reconsiderar) {
    const erro = validarRecusa(motivo, detalhe)
    if (erro) return NextResponse.json({ error: erro }, { status: 400 })
  }

  // IDOR: so o responsavel pelo pedido registra a recusa
  const { data: sol } = await supabase.from('solicitacoes')
    .select('id, pessoa_id').eq('id', solicitacaoId).eq('corretor_id', user.id).maybeSingle()
  if (!sol) return NextResponse.json({ error: 'Solicitação não encontrada' }, { status: 404 })

  const texto = reconsiderar
    ? 'Imóvel recolocado nas sugestões (recusa desfeita)'
    : `Cliente recusou o imóvel: ${MOTIVOS_RECUSA[motivo as MotivoRecusa]}${detalhe ? ` — ${detalhe}` : ''}`

  const { data, error } = await supabase.from('interacoes').insert({
    corretor_id: user.id,
    created_by: user.id,
    solicitacao_id: solicitacaoId,
    pessoa_id: sol.pessoa_id,
    imovel_id: imovelId,
    tipo: 'imovel_recusado',
    canal: 'sistema',
    resultado: reconsiderar ? 'reconsiderado' : motivo,
    detalhe: texto,
    metadata: {},
  }).select('id, resultado, ocorreu_em').single()
  if (error || !data) {
    console.error('[solicitacoes/recusar-imovel]', error)
    return NextResponse.json({ error: 'Não foi possível registrar' }, { status: 400 })
  }
  return NextResponse.json(data, { status: 201 })
}
