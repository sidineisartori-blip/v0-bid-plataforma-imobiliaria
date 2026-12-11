import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ehUuid } from '@/modules/crm/regras/linha-do-tempo'
import { mensagemDeErro } from '@/modules/core/equipe/regras/equipe'
import { ehFormaRecebimento, ehMotivoIsencao } from '@/modules/financeiro/regras/cobrancas'

export const dynamic = 'force-dynamic'

const ehData = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))

/**
 * POST { acao: 'receber', forma, data?, valor? } | { acao: 'isentar', motivo } | { acao: 'desfazer' } | { acao: 'lembrete' }
 * Tudo pelas funções do banco (D8): multa, juros, razão e evento são calculados lá.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const { id } = await params
  if (!ehUuid(id)) return NextResponse.json({ error: 'Cobrança não encontrada.' }, { status: 404 })

  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  let r
  if (b.acao === 'receber') {
    if (!ehFormaRecebimento(b.forma)) return NextResponse.json({ error: 'Escolha a forma de recebimento.' }, { status: 400 })
    const valor = typeof b.valor === 'number' && Number.isFinite(b.valor) && b.valor > 0 ? b.valor : undefined
    r = await supabase.rpc('cobranca_receber', {
      p_id: id, p_forma: b.forma, ...(ehData(b.data) ? { p_data: b.data } : {}), ...(valor ? { p_valor: valor } : {}),
    })
  } else if (b.acao === 'isentar') {
    if (!ehMotivoIsencao(b.motivo)) return NextResponse.json({ error: 'Escolha o motivo.' }, { status: 400 })
    r = await supabase.rpc('cobranca_isentar', { p_id: id, p_motivo: b.motivo })
  } else if (b.acao === 'lembrete') {
    // 0041: histórico automático do lembrete pelo WhatsApp (a RLS confere quem vê a cobrança)
    r = await supabase.from('cobranca_lembretes').insert({ parcela_id: id })
  } else if (b.acao === 'desfazer') {
    r = await supabase.rpc('cobranca_desfazer', { p_id: id })
  } else {
    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 })
  }
  if (r.error) {
    return NextResponse.json({ error: mensagemDeErro(r.error, 'Não foi possível salvar.') }, { status: r.error.code === '42501' ? 403 : 400 })
  }
  return NextResponse.json({ ok: true, resultado: r.data ?? null })
}
