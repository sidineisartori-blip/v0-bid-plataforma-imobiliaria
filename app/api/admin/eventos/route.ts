import { NextRequest, NextResponse } from 'next/server'
import { sessaoAdmin } from '@/lib/admin-auth'
import { clienteAdmin } from '@/shared/supabase/admin'
import { descartarEvento, processarEventos, reprocessarEvento } from '@/modules/eventos/processador'

export const dynamic = 'force-dynamic'

const STATUS = ['pendente', 'processando', 'processado', 'falhou', 'descartado'] as const

// GET: monitor (contagem por status, falhas recentes, erros de publicacao, ultimos eventos)
export async function GET() {
  if (!(await sessaoAdmin())) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const admin = clienteAdmin()
  const contagens = await Promise.all(STATUS.map(async (s) => {
    const { count } = await admin.from('eventos_outbox').select('id', { count: 'exact', head: true }).eq('status', s)
    return [s, count ?? 0] as const
  }))
  const desde = new Date(Date.now() - 7 * 24 * 3600_000).toISOString()
  const [{ data: falhas }, { data: recentes }, { data: errosPublicacao }, { count: reconciliados }] = await Promise.all([
    admin.from('eventos_outbox')
      .select('id, tipo, chave_idempotencia, status, tentativas, ultimo_erro, proxima_tentativa_em, created_at, entregas:eventos_entregas(consumidor, status, tentativas, erro)')
      .in('status', ['falhou', 'pendente']).not('ultimo_erro', 'is', null)
      .order('updated_at', { ascending: false }).limit(50),
    admin.from('eventos_outbox')
      .select('id, tipo, chave_idempotencia, status, tentativas, origem, created_at, processado_em')
      .order('created_at', { ascending: false }).limit(30),
    admin.from('eventos_erros_publicacao')
      .select('id, tipo, agregado, agregado_id, erro, created_at').gte('created_at', desde)
      .order('created_at', { ascending: false }).limit(50),
    admin.from('eventos_outbox').select('id', { count: 'exact', head: true }).eq('origem', 'reconciliacao').gte('created_at', desde),
  ])
  return NextResponse.json({
    contagens: Object.fromEntries(contagens),
    falhas: falhas || [],
    recentes: recentes || [],
    errosPublicacao: errosPublicacao || [],
    reconciliados7d: reconciliados ?? 0,
  })
}

// POST: { acao: 'reprocessar' | 'descartar', id } | { acao: 'processar_agora' }
export async function POST(req: NextRequest) {
  if (!(await sessaoAdmin())) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const body = await req.json().catch(() => ({}))
  const admin = clienteAdmin()
  try {
    if (body?.acao === 'processar_agora') return NextResponse.json(await processarEventos(admin, 100))
    if (typeof body?.id !== 'string') return NextResponse.json({ error: 'id ausente' }, { status: 400 })
    if (body.acao === 'reprocessar') await reprocessarEvento(admin, body.id)
    else if (body.acao === 'descartar') await descartarEvento(admin, body.id)
    else return NextResponse.json({ error: 'Ação inválida' }, { status: 400 })
    return NextResponse.json({ ok: true })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Erro' }, { status: 500 })
  }
}
