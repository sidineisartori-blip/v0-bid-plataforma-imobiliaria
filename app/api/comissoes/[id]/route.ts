import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ehUuid } from '@/modules/crm/regras/linha-do-tempo'
import { mensagemDeErro } from '@/modules/core/equipe/regras/equipe'
import { ehAcao } from '@/modules/comissoes/regras/comissoes'

export const dynamic = 'force-dynamic'

/**
 * POST { acao, origem?, valor?, percentual? }
 *   informar: corretor que fechou ou gestao (origem 'anuncio' | 'manual' e/ou percentual)
 *   conferir | reabrir | cancelar: dono/gestor/financeiro
 *   pagar { data? AAAA-MM-DD } | desfazer: dono/financeiro; lancam e estornam no razao (0033)
 * Quem pode o que e decidido pelas funcoes do banco (0028/0028b).
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const { id } = await params
  if (!ehUuid(id)) return NextResponse.json({ error: 'Comissão não encontrada.' }, { status: 404 })

  const b = (await req.json().catch(() => ({}))) as { acao?: unknown; origem?: unknown; valor?: unknown; percentual?: unknown; data?: unknown }
  if (!ehAcao(b.acao)) return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 })

  let r
  if (b.acao === 'informar') {
    const origem = b.origem === 'anuncio' || b.origem === 'manual' ? b.origem : null
    const valor = typeof b.valor === 'number' && Number.isFinite(b.valor) ? b.valor : null
    const percentual = typeof b.percentual === 'number' && Number.isFinite(b.percentual) ? b.percentual : null
    if (!origem && percentual === null) return NextResponse.json({ error: 'Escolha o valor ou o percentual.' }, { status: 400 })
    if (origem === 'manual' && valor === null) return NextResponse.json({ error: 'Digite o valor do negócio.' }, { status: 400 })
    r = await supabase.rpc('comissao_informar', { p_id: id, p_origem: origem as string, p_valor: valor as number, p_percentual: percentual as number })
  } else if (b.acao === 'pagar') {
    if (b.data !== undefined && (typeof b.data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(b.data))) {
      return NextResponse.json({ error: 'Escolha a data do pagamento.' }, { status: 400 })
    }
    r = await supabase.rpc('comissao_pagar', { p_id: id, ...(typeof b.data === 'string' ? { p_data: b.data } : {}) })
  } else if (b.acao === 'desfazer') {
    r = await supabase.rpc('comissao_desfazer_pagamento', { p_id: id })
  } else {
    const fn = { conferir: 'comissao_conferir', reabrir: 'comissao_reabrir', cancelar: 'comissao_cancelar' }[b.acao] as
      'comissao_conferir' | 'comissao_reabrir' | 'comissao_cancelar'
    r = await supabase.rpc(fn, { p_id: id })
  }
  if (r.error) {
    const status = r.error.code === '42501' ? 403 : 400
    return NextResponse.json({ error: mensagemDeErro(r.error, 'Não foi possível salvar a comissão.') }, { status })
  }
  return NextResponse.json({ ok: true })
}
