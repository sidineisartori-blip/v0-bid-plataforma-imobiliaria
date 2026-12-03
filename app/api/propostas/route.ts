import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { clienteAdmin } from '@/shared/supabase/admin'
import { processarEventos } from '@/modules/eventos/processador'
import { resolverVinculos } from '@/modules/crm/servicos/vinculos'
import { ladoDaContraproposta, validarNovaProposta, type AutorProposta } from '@/modules/crm/regras/propostas'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const CAMPOS_PROPOSTA = `id, status, autor, valor, forma_pagamento, condicoes, validade, motivo_resposta,
  respondida_em, created_at, corretor_id, created_by, proposta_anterior_id, solicitacao_id, negociacao_id, parceria_id,
  imovel:imoveis(id, titulo, tipo_imovel, bairro, cidade)`

/**
 * Propostas de um lead, de uma negociacao ou de uma parceria (o que a RLS
 * deixa ver). Na parceria cada corretor tem o seu card de negociacao: o card
 * do parceiro acha a cadeia pelo parceria_id.
 */
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const p = req.nextUrl.searchParams
  const filtros = (['solicitacao_id', 'negociacao_id', 'parceria_id'] as const)
    .map((c) => [c, p.get(c)] as const)
    .filter((f): f is readonly [typeof f[0], string] => !!f[1])
  if (!filtros.length) return NextResponse.json({ error: 'Informe o lead ou a negociação' }, { status: 400 })
  if (filtros.some(([, v]) => !UUID.test(v))) return NextResponse.json({ error: 'Identificador inválido' }, { status: 400 })

  const { data, error } = await supabase.from('propostas').select(CAMPOS_PROPOSTA)
    .or(filtros.map(([c, v]) => `${c}.eq.${v}`).join(','))
    .order('created_at', { ascending: true }).limit(200)
  if (error) {
    console.error('[propostas GET]', error)
    return NextResponse.json({ error: 'Erro ao carregar as propostas' }, { status: 500 })
  }
  return NextResponse.json(data ?? [])
}

/** Registra proposta nova ou contraproposta (com proposta_anterior_id). */
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json().catch(() => null) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Pedido inválido' }, { status: 400 })

  const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) || null : null)
  const entrada = {
    imovel_id: texto(body.imovel_id, 64),
    valor: typeof body.valor === 'number' ? body.valor : null,
    autor: texto(body.autor, 20) || 'cliente',
    forma_pagamento: texto(body.forma_pagamento, 20),
    validade: texto(body.validade, 10),
    solicitacao_id: texto(body.solicitacao_id, 64),
    negociacao_id: texto(body.negociacao_id, 64),
    proposta_anterior_id: texto(body.proposta_anterior_id, 64),
  }
  const erro = validarNovaProposta(entrada)
  if (erro) return NextResponse.json({ error: erro }, { status: 400 })

  const comum = {
    corretor_id: user.id,
    created_by: user.id,
    valor: entrada.valor!,
    forma_pagamento: entrada.forma_pagamento,
    condicoes: texto(body.condicoes, 2000),
    validade: entrada.validade,
  }

  let linha
  if (entrada.proposta_anterior_id) {
    // Contraproposta: vem do outro lado; imovel e vinculos sao herdados no banco
    const { data: ant } = await supabase.from('propostas')
      .select('id, status, autor, imovel_id').eq('id', entrada.proposta_anterior_id).maybeSingle()
    if (!ant) return NextResponse.json({ error: 'Proposta não encontrada' }, { status: 404 })
    if (ant.status !== 'enviada') return NextResponse.json({ error: 'Esta proposta já foi respondida.' }, { status: 409 })
    linha = { ...comum, imovel_id: ant.imovel_id, autor: ladoDaContraproposta(ant.autor as AutorProposta), proposta_anterior_id: ant.id }
  } else {
    const r = await resolverVinculos(supabase, entrada)
    if (!r.ok) return NextResponse.json({ error: r.erro }, { status: r.status })
    linha = { ...comum, ...r.vinculos, imovel_id: entrada.imovel_id!, autor: entrada.autor }
  }

  const { data, error } = await supabase.from('propostas').insert(linha).select(CAMPOS_PROPOSTA).single()
  if (error || !data) {
    console.error('[propostas POST]', error)
    // 23505: alguem ja fez contraproposta a esta proposta
    const msg = error?.code === '23505' ? 'Esta proposta já recebeu contraproposta.' : 'Não foi possível registrar a proposta'
    return NextResponse.json({ error: msg }, { status: error?.code === '23505' ? 409 : 400 })
  }

  // Aviso ao parceiro sai pelo outbox; processa ja para nao esperar o cron
  try { await processarEventos(clienteAdmin()) } catch (err) { console.error('[propostas POST] eventos', err) }

  return NextResponse.json(data, { status: 201 })
}
