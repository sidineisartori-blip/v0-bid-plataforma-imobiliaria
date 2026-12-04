import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { mensagemDeErro } from '@/modules/core/equipe/regras/equipe'
import { ehModelo, validarDivisao } from '@/modules/comissoes/regras/comissoes'

export const dynamic = 'force-dynamic'

/**
 * POST { modelo, captador?, vendedor?, imobiliaria? } — so o dono (D2).
 * Vale para as proximas comissoes; as ja geradas guardam a regra da epoca.
 */
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const b = (await req.json().catch(() => ({}))) as { modelo?: unknown; captador?: unknown; vendedor?: unknown; imobiliaria?: unknown }
  if (!ehModelo(b.modelo)) return NextResponse.json({ error: 'Escolha um modelo da lista.' }, { status: 400 })
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
  const div = { captador: n(b.captador), vendedor: n(b.vendedor), imobiliaria: n(b.imobiliaria) }
  if (b.modelo === 'personalizado') {
    const erro = validarDivisao(div)
    if (erro) return NextResponse.json({ error: erro }, { status: 400 })
  }
  const { error } = await supabase.rpc('comissao_definir_regra', b.modelo === 'personalizado'
    ? { p_modelo: b.modelo, p_captador: div.captador, p_vendedor: div.vendedor, p_imobiliaria: div.imobiliaria }
    : { p_modelo: b.modelo })
  if (error) {
    return NextResponse.json({ error: mensagemDeErro(error, 'Não foi possível salvar a regra.') }, { status: error.code === '42501' ? 403 : 400 })
  }
  return NextResponse.json({ ok: true })
}
