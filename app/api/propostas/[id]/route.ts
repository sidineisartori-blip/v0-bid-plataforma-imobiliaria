import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { validarResposta, type StatusProposta } from '@/modules/crm/regras/propostas'

/**
 * Responde uma proposta em aberto: aceita, recusada ou retirada. Na parceria,
 * os dois corretores podem responder (o gatilho impede mudar valor e termos).
 * Aceitar nao move o card: a tela sugere levar a negociacao para Fechamento.
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const body = await req.json().catch(() => null) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Pedido inválido' }, { status: 400 })
  const status = typeof body.status === 'string' ? body.status : ''
  const motivo = typeof body.motivo_resposta === 'string' ? body.motivo_resposta.trim().slice(0, 500) || null : null

  const { data: atual } = await supabase.from('propostas').select('id, status, negociacao_id').eq('id', id).maybeSingle()
  if (!atual) return NextResponse.json({ error: 'Proposta não encontrada' }, { status: 404 })

  const erro = validarResposta(atual.status as StatusProposta, status, motivo)
  if (erro) return NextResponse.json({ error: erro }, { status: 400 })

  const { data, error } = await supabase.from('propostas')
    .update({ status, motivo_resposta: motivo })
    .eq('id', id).eq('status', 'enviada')
    .select('id, status, respondida_em')
  if (error) {
    console.error('[propostas PATCH]', error)
    return NextResponse.json({ error: 'Não foi possível responder a proposta' }, { status: 400 })
  }
  if (!data?.length) return NextResponse.json({ error: 'Sem permissão para responder esta proposta' }, { status: 403 })

  return NextResponse.json({ ...data[0], sugerir_fechamento: status === 'aceita' && !!atual.negociacao_id })
}
