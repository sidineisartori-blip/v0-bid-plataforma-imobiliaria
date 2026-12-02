import { NextRequest, NextResponse } from 'next/server'
import { cronAutorizado } from '@/lib/cron-auth'
import { clienteAdmin } from '@/shared/supabase/admin'
import { gerarIdentidadesPendentes } from '@/modules/core/pessoas/servicos/identidades'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Gera as chaves de identidade (HMAC) das pessoas novas. De hora em hora pelo GitHub Actions.
export async function GET(req: NextRequest) {
  if (!cronAutorizado(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const segredo = (process.env.IDENTIDADE_HMAC_KEY || '').trim()
  if (!segredo) {
    // Sem o segredo configurado nao ha o que fazer; nao e erro do cron.
    return NextResponse.json({ ignorado: 'IDENTIDADE_HMAC_KEY nao configurada' })
  }
  try {
    const r = await gerarIdentidadesPendentes(clienteAdmin(), segredo)
    return NextResponse.json(r)
  } catch (e) {
    console.error('[cron identidades]', e)
    return NextResponse.json({ error: 'Falha ao gerar identidades' }, { status: 500 })
  }
}
