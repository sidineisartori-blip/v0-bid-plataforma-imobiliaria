import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ehUuid } from '@/modules/crm/regras/linha-do-tempo'
import { mensagemDeErro } from '@/modules/core/equipe/regras/equipe'
import { formaDaLinha } from '@/modules/financeiro/regras/ofx'

export const dynamic = 'force-dynamic'

const ehData = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))
const ORIGENS = ['previsto', 'cobranca', 'parcela_venda', 'repasse', 'realizado']

/**
 * POST { acao: 'casar' | 'criar' | 'ignorar' | 'desfazer', conta, fitid, data, valor, descricao, origem?, alvo?, categoria? }
 * Uma linha do extrato do banco: "É este" (casar), "Criar lançamento", "Ignorar" ou desfazer a marca.
 * Quem pode (dono/financeiro) e o que cada caso lanca no caixa sao decididos no banco (0035).
 */
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  if (!ehUuid(b.conta)) return NextResponse.json({ error: 'Escolha a conta do extrato.' }, { status: 400 })
  const fitid = typeof b.fitid === 'string' ? b.fitid.slice(0, 255) : ''
  if (!fitid) return NextResponse.json({ error: 'Linha do extrato inválida.' }, { status: 400 })

  let r
  if (b.acao === 'desfazer') {
    r = await supabase.rpc('conciliacao_desfazer', { p_conta: b.conta, p_fitid: fitid })
  } else if (b.acao === 'casar' || b.acao === 'criar' || b.acao === 'ignorar') {
    const valor = typeof b.valor === 'number' && Number.isFinite(b.valor) && b.valor !== 0 ? b.valor : null
    if (!ehData(b.data) || valor === null) return NextResponse.json({ error: 'Linha do extrato inválida.' }, { status: 400 })
    const descricao = typeof b.descricao === 'string' ? b.descricao.slice(0, 200) : ''
    if (b.acao === 'casar' && (!ORIGENS.includes(b.origem as string) || !ehUuid(b.alvo))) {
      return NextResponse.json({ error: 'Escolha o lançamento.' }, { status: 400 })
    }
    r = await supabase.rpc('conciliacao_resolver', {
      p_conta: b.conta, p_fitid: fitid, p_data: b.data, p_valor: valor, p_descricao: descricao, p_acao: b.acao,
      p_origem: b.acao === 'casar' ? b.origem : null,
      p_alvo: b.acao === 'casar' ? b.alvo : null,
      p_categoria: b.acao === 'criar' && typeof b.categoria === 'string' ? b.categoria : null,
      p_forma: formaDaLinha(descricao),
    })
  } else {
    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 })
  }
  if (r.error) {
    return NextResponse.json({ error: mensagemDeErro(r.error, 'Não foi possível salvar.') }, { status: r.error.code === '42501' ? 403 : 400 })
  }
  return NextResponse.json({ ok: true, ...(r.data && typeof r.data === 'object' ? r.data : {}) })
}
