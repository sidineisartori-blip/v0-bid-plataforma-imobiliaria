import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { clienteAdmin } from '@/shared/supabase/admin'
import { processarEventos } from '@/modules/eventos/processador'
import { validarNovaVisita } from '@/modules/crm/regras/visitas'

const CAMPOS = `id, status, agendada_para, duracao_min, local_encontro, observacoes, feedback_cliente, interesse,
  motivo_cancelamento, concluida_em, corretor_id, created_by, solicitacao_id, negociacao_id, parceria_id,
  imovel:imoveis(id, titulo, tipo_imovel, bairro, cidade),
  solicitacao:solicitacoes(id, cliente_nome)`

/** Agenda: visitas que o usuario ve (as suas, da equipe pelo papel, e de parcerias). */
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const p = req.nextUrl.searchParams
  const de = p.get('de') ? new Date(p.get('de')!) : new Date(Date.now() - 30 * 86400000)
  const ate = p.get('ate') ? new Date(p.get('ate')!) : new Date(Date.now() + 90 * 86400000)
  if (Number.isNaN(de.getTime()) || Number.isNaN(ate.getTime())) {
    return NextResponse.json({ error: 'Período inválido' }, { status: 400 })
  }

  let q = supabase.from('visitas').select(CAMPOS)
    .gte('agendada_para', de.toISOString()).lte('agendada_para', ate.toISOString())
    .order('agendada_para', { ascending: true }).limit(300)
  const sol = p.get('solicitacao_id')
  const neg = p.get('negociacao_id')
  if (sol) q = q.eq('solicitacao_id', sol)
  if (neg) q = q.eq('negociacao_id', neg)

  const { data, error } = await q
  if (error) {
    console.error('[visitas GET]', error)
    return NextResponse.json({ error: 'Erro ao carregar a agenda' }, { status: 500 })
  }
  return NextResponse.json(data ?? [])
}

/** Agenda uma visita para um lead (solicitacao) ou uma negociacao. */
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json().catch(() => null) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Pedido inválido' }, { status: 400 })

  const entrada = {
    imovel_id: typeof body.imovel_id === 'string' ? body.imovel_id : null,
    agendada_para: typeof body.agendada_para === 'string' ? body.agendada_para : null,
    duracao_min: typeof body.duracao_min === 'number' ? body.duracao_min : 60,
    solicitacao_id: typeof body.solicitacao_id === 'string' ? body.solicitacao_id : null,
    negociacao_id: typeof body.negociacao_id === 'string' ? body.negociacao_id : null,
  }
  const erro = validarNovaVisita(entrada)
  if (erro) return NextResponse.json({ error: erro }, { status: 400 })

  // Vinculos lidos com o cliente do usuario: so o que a RLS deixa ver
  let pessoaId: string | null = null
  let solicitacaoId = entrada.solicitacao_id
  let parceriaId: string | null = null
  if (entrada.negociacao_id) {
    const { data: n } = await supabase.from('negociacoes')
      .select('id, parceria_id, parceria:parcerias(dados_liberados, match:matches(solicitacao_id))')
      .eq('id', entrada.negociacao_id).maybeSingle()
    if (!n) return NextResponse.json({ error: 'Negociação não encontrada' }, { status: 404 })
    const par = n.parceria as unknown as { dados_liberados: boolean | null; match: { solicitacao_id: string | null } | null } | null
    // Parceiro so passa a ver a visita depois que os dados foram liberados
    if (n.parceria_id && par?.dados_liberados) parceriaId = n.parceria_id
    solicitacaoId = solicitacaoId || par?.match?.solicitacao_id || null
  }
  if (solicitacaoId) {
    const { data: s } = await supabase.from('solicitacoes').select('id, pessoa_id').eq('id', solicitacaoId).maybeSingle()
    if (s) pessoaId = s.pessoa_id
    else if (entrada.solicitacao_id) return NextResponse.json({ error: 'Lead não encontrado' }, { status: 404 })
    else solicitacaoId = null // pedido do parceiro: fica so o vinculo com a negociacao
  }

  const { data: visita, error: e } = await supabase.from('visitas').insert({
    corretor_id: user.id,
    created_by: user.id,
    imovel_id: entrada.imovel_id!,
    agendada_para: new Date(entrada.agendada_para!).toISOString(),
    duracao_min: entrada.duracao_min,
    local_encontro: typeof body.local_encontro === 'string' ? body.local_encontro.trim().slice(0, 300) || null : null,
    observacoes: typeof body.observacoes === 'string' ? body.observacoes.trim().slice(0, 2000) || null : null,
    solicitacao_id: solicitacaoId,
    negociacao_id: entrada.negociacao_id,
    parceria_id: parceriaId,
    pessoa_id: pessoaId,
  }).select(CAMPOS).single()
  if (e || !visita) {
    console.error('[visitas POST]', e)
    return NextResponse.json({ error: 'Não foi possível agendar a visita' }, { status: 400 })
  }

  // Aviso ao parceiro sai pelo outbox; processa ja para nao esperar o cron
  try { await processarEventos(clienteAdmin()) } catch (err) { console.error('[visitas POST] eventos', err) }

  return NextResponse.json(visita, { status: 201 })
}
