import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ehMes } from '@/modules/financeiro/regras/razao'
import { ehMotivoReabertura } from '@/modules/financeiro/regras/fechamento'
import { hojeSP } from '@/modules/crm/regras/propostas'
import { mensagemDeErro } from '@/modules/core/equipe/regras/equipe'
import { SemAcesso } from '@/modules/financeiro/servicos/razao-servidor'
import { dadosDoFechamento } from '@/modules/financeiro/servicos/fechamento-servidor'

export const dynamic = 'force-dynamic'

/**
 * ERP -> Fechamento (Fase 4, Etapa 5 / 0034).
 * GET ?mes=AAAA-MM: resultado do mes por categoria, fluxo de 6 meses, inadimplencia e situacao do mes.
 * POST { acao: 'fechar', mes } | { acao: 'reabrir', mes, motivo }: quem pode e decidido no banco
 * (fecha dono ou financeiro; reabre so o dono, com motivo).
 */
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const hoje = hojeSP()
  const pedido = req.nextUrl.searchParams.get('mes')
  const mes = ehMes(pedido) ? pedido : hoje.slice(0, 7)
  try {
    return NextResponse.json(await dadosDoFechamento(supabase, user.id, mes, hoje))
  } catch (e) {
    if (e instanceof SemAcesso) {
      return NextResponse.json({ error: 'O fechamento fica com o dono, o gestor e o financeiro.', semAcesso: true }, { status: 403 })
    }
    return NextResponse.json({ error: 'Não foi possível carregar o fechamento.' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  if (!ehMes(b.mes)) return NextResponse.json({ error: 'Escolha o mês.' }, { status: 400 })
  const p_mes = `${b.mes}-01`
  let r
  if (b.acao === 'fechar') {
    r = await supabase.rpc('mes_fechar', { p_mes })
  } else if (b.acao === 'reabrir') {
    if (!ehMotivoReabertura(b.motivo)) return NextResponse.json({ error: 'Escolha o motivo.' }, { status: 400 })
    r = await supabase.rpc('mes_reabrir', { p_mes, p_motivo: b.motivo })
  } else {
    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 })
  }
  if (r.error) {
    return NextResponse.json({ error: mensagemDeErro(r.error, 'Não foi possível salvar.') }, { status: r.error.code === '42501' ? 403 : 400 })
  }
  return NextResponse.json({ ok: true })
}
