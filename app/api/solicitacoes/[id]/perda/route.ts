import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { validarPerda } from '@/modules/crm/regras/leads'
import { clienteAdmin } from '@/shared/supabase/admin'
import { processarEventos } from '@/modules/eventos/processador'
import { mensagemLimitePlano } from '@/modules/core/planos/regras/limite-plano'

/**
 * POST: marca o lead como perdido (motivo obrigatorio).
 * DELETE: reativa o lead perdido (volta para "Em Contato").
 * O gatilho do banco grava o historico, encerra follow-ups e publica
 * demanda.reativada. A RLS decide quem pode (responsavel, dono ou gestor).
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const body = await req.json().catch(() => ({})) as Record<string, unknown>
  const motivo = typeof body.motivo === 'string' ? body.motivo : null
  const detalhe = typeof body.detalhe === 'string' ? body.detalhe.trim().slice(0, 500) || null : null
  const erro = validarPerda(motivo, detalhe)
  if (erro) return NextResponse.json({ error: erro }, { status: 400 })

  const { data: sol } = await supabase.from('solicitacoes').select('id, status').eq('id', id).maybeSingle()
  if (!sol) return NextResponse.json({ error: 'Lead não encontrado' }, { status: 404 })
  if (sol.status !== 'ativa') return NextResponse.json({ error: 'Só lead ativo pode ser marcado como perdido.' }, { status: 409 })

  const { data, error } = await supabase.from('solicitacoes')
    .update({ status: 'perdida', motivo_perda: motivo, motivo_perda_detalhe: detalhe })
    .eq('id', id).eq('status', 'ativa').select('id, status, perdida_em')
  if (error) {
    console.error('[solicitacoes/perda]', error)
    return NextResponse.json({ error: 'Não foi possível marcar o lead como perdido' }, { status: 400 })
  }
  if (!data?.length) return NextResponse.json({ error: 'Sem permissão para alterar este lead' }, { status: 403 })
  return NextResponse.json(data[0])
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const { data: sol } = await supabase.from('solicitacoes').select('id, status').eq('id', id).maybeSingle()
  if (!sol) return NextResponse.json({ error: 'Lead não encontrado' }, { status: 404 })
  if (sol.status !== 'perdida') return NextResponse.json({ error: 'Este lead não está perdido.' }, { status: 409 })

  const { data, error } = await supabase.from('solicitacoes')
    .update({ status: 'ativa' }).eq('id', id).eq('status', 'perdida')
    .select('id, status, kanban_coluna, reativada_em')
  if (error) {
    // Limite do plano (0018): reativar conta como pedido ativo
    const limite = mensagemLimitePlano(error.message)
    if (limite) return NextResponse.json({ error: limite, limitePlano: true }, { status: 403 })
    console.error('[solicitacoes/reativar]', error)
    return NextResponse.json({ error: 'Não foi possível reativar o lead' }, { status: 400 })
  }
  if (!data?.length) return NextResponse.json({ error: 'Sem permissão para alterar este lead' }, { status: 403 })

  // demanda.reativada avisa o responsavel; processa ja para nao esperar o cron
  try { await processarEventos(clienteAdmin()) } catch (err) { console.error('[solicitacoes/reativar] eventos', err) }
  return NextResponse.json(data[0])
}
