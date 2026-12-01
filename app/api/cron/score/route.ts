import { NextRequest, NextResponse } from 'next/server'
import { clienteAdmin } from '@/lib/supabase/rota'
import { recalcularScores } from '@/lib/score'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Recalcula o Score BID de todos os corretores (PRD 6). Diario pelo GitHub Actions.
export async function GET(req: NextRequest) {
  const auth = req.headers.get('authorization')
  const secret = process.env.CRON_SECRET
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const r = await recalcularScores(clienteAdmin())
  return NextResponse.json({ corretores: r.length })
}
