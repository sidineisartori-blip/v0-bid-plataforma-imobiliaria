import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { ehUuid } from '@/modules/crm/regras/linha-do-tempo'
import { mensagemDeErro } from '@/modules/core/equipe/regras/equipe'
import { OfxInvalido } from '@/modules/financeiro/regras/ofx'
import { SemAcesso } from '@/modules/financeiro/servicos/razao-servidor'
import { contasParaConciliar, lerEConciliar } from '@/modules/financeiro/servicos/conciliacao-servidor'

export const dynamic = 'force-dynamic'

const SEM_ACESSO = 'A conferência com o banco fica com o dono, o gestor e o financeiro.'
const LIMITE = 2 * 1024 * 1024

/** GET: contas para escolher e se o usuario pode resolver (dono/financeiro). */
export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  try {
    return NextResponse.json(await contasParaConciliar(supabase, user.id))
  } catch (e) {
    if (e instanceof SemAcesso) return NextResponse.json({ error: SEM_ACESSO, semAcesso: true }, { status: 403 })
    return NextResponse.json({ error: 'Não foi possível carregar as contas.' }, { status: 500 })
  }
}

/**
 * POST multipart { arquivo (OFX), conta }: le o extrato no servidor (o arquivo nao e guardado)
 * e devolve cada linha com o que ela pode pagar ou receber (conciliacao_sugestoes).
 */
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const form = await req.formData().catch(() => null)
  const arquivo = form?.get('arquivo')
  const conta = form?.get('conta')
  if (!ehUuid(conta)) return NextResponse.json({ error: 'Escolha a conta do extrato.' }, { status: 400 })
  if (!(arquivo instanceof File) || arquivo.size === 0) return NextResponse.json({ error: 'Escolha o arquivo OFX do banco.' }, { status: 400 })
  if (arquivo.size > LIMITE) return NextResponse.json({ error: 'Arquivo grande demais (até 2 MB). Exporte um período menor.' }, { status: 400 })
  try {
    const bytes = new Uint8Array(await arquivo.arrayBuffer())
    return NextResponse.json(await lerEConciliar(supabase, conta, bytes))
  } catch (e) {
    if (e instanceof SemAcesso) return NextResponse.json({ error: SEM_ACESSO, semAcesso: true }, { status: 403 })
    if (e instanceof OfxInvalido || e instanceof RangeError) return NextResponse.json({ error: e.message }, { status: 400 })
    const err = e as { code?: string; message?: string }
    return NextResponse.json({ error: mensagemDeErro(err, 'Não foi possível ler o arquivo.') }, { status: 400 })
  }
}
