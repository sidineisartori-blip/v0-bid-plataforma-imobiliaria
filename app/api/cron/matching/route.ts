import { NextRequest, NextResponse } from 'next/server'
import { clienteAdmin } from '@/lib/supabase/rota'
import { gerarMatchesAutomaticos } from '@/lib/match-auto'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Instant Match: cruza o que entrou ou mudou nas ultimas horas (cadastros
// feitos pelo painel do corretor). A home e a autorizacao ja disparam na hora.
const JANELA_HORAS = 3

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const admin = clienteAdmin()
  const desde = new Date(Date.now() - JANELA_HORAS * 3600000).toISOString()
  const [{ data: sols }, { data: ims }] = await Promise.all([
    admin.from('solicitacoes').select('id').eq('status', 'ativa').gte('updated_at', desde),
    admin.from('imoveis').select('id').in('status', ['disponivel', 'ativo']).eq('matching_ativo', true).gte('updated_at', desde),
  ])
  const r = await gerarMatchesAutomaticos(admin, {
    solicitacaoIds: (sols || []).map((s) => s.id),
    imovelIds: (ims || []).map((i) => i.id),
  })
  return NextResponse.json({ analisados: (sols?.length || 0) + (ims?.length || 0), ...r })
}
