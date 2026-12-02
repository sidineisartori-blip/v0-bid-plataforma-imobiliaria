import { NextRequest, NextResponse } from 'next/server'
import { cronAutorizado } from '@/lib/cron-auth'
import { clienteAdmin } from '@/shared/supabase/admin'
import { processarEventos, reconciliarEventos } from '@/modules/eventos/processador'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Outbox de eventos: republica o que faltou e processa a fila. A cada 5 min pelo GitHub Actions.
export async function GET(req: NextRequest) {
  if (!cronAutorizado(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const admin = clienteAdmin()
  const reconciliados = await reconciliarEventos(admin)
  const r = await processarEventos(admin, 100)
  return NextResponse.json({ reconciliados, ...r })
}
