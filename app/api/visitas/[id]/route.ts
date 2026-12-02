import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { STATUS_VISITA, validarMudanca, type MudancaVisita, type StatusVisita } from '@/modules/crm/regras/visitas'

/** Conclui (realizada / nao compareceu), cancela ou remarca uma visita agendada. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const body = await req.json().catch(() => null) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Pedido inválido' }, { status: 400 })

  const m: MudancaVisita = {}
  if (typeof body.status === 'string') {
    if (!STATUS_VISITA.includes(body.status as StatusVisita)) return NextResponse.json({ error: 'Status inválido' }, { status: 400 })
    m.status = body.status as StatusVisita
  }
  if (typeof body.agendada_para === 'string') m.agendada_para = body.agendada_para
  if (typeof body.interesse === 'number') m.interesse = body.interesse
  if (typeof body.feedback_cliente === 'string') m.feedback_cliente = body.feedback_cliente.trim().slice(0, 2000) || null
  if (typeof body.motivo_cancelamento === 'string') m.motivo_cancelamento = body.motivo_cancelamento.trim().slice(0, 500) || null

  const { data: atual } = await supabase.from('visitas').select('id, status').eq('id', id).maybeSingle()
  if (!atual) return NextResponse.json({ error: 'Visita não encontrada' }, { status: 404 })

  const erro = validarMudanca(atual.status as StatusVisita, m)
  if (erro) return NextResponse.json({ error: erro }, { status: 400 })

  const mudanca: Record<string, unknown> = {}
  if (m.agendada_para) mudanca.agendada_para = new Date(m.agendada_para).toISOString()
  if (m.status && m.status !== 'agendada') {
    mudanca.status = m.status
    mudanca.concluida_em = new Date().toISOString()
    if (m.status === 'realizada') {
      mudanca.interesse = m.interesse ?? null
      mudanca.feedback_cliente = m.feedback_cliente ?? null
    }
    if (m.status === 'cancelada') mudanca.motivo_cancelamento = m.motivo_cancelamento
  }

  // A RLS decide quem altera (responsavel, dono ou gestor); o parceiro so le
  const { data, error } = await supabase.from('visitas').update(mudanca)
    .eq('id', id).eq('status', 'agendada').select('id, status, agendada_para')
  if (error) {
    console.error('[visitas PATCH]', error)
    return NextResponse.json({ error: 'Não foi possível atualizar a visita' }, { status: 400 })
  }
  if (!data?.length) return NextResponse.json({ error: 'Só o corretor responsável pode alterar esta visita' }, { status: 403 })
  return NextResponse.json(data[0])
}
