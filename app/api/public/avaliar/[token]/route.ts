import { NextRequest, NextResponse } from 'next/server'
import { clienteAdmin } from '@/lib/supabase/rota'
import { recalcularScores } from '@/lib/score'

export const dynamic = 'force-dynamic'

// PRD 6 (Q): proprietario/solicitante da nota de 1 a 5 ao corretor.
// O token do link e a credencial; cada link vale uma unica resposta.
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!/^[0-9a-f-]{36}$/i.test(token)) return NextResponse.json({ error: 'Link inválido' }, { status: 404 })
  const { nota, comentario } = (await req.json().catch(() => ({}))) as { nota?: number; comentario?: string }
  if (!Number.isInteger(nota) || nota! < 1 || nota! > 5) return NextResponse.json({ error: 'Escolha uma nota de 1 a 5' }, { status: 400 })

  const admin = clienteAdmin()
  const { data, error } = await admin
    .from('avaliacoes_cliente')
    .update({ nota, comentario: (comentario || '').slice(0, 1000) || null, respondida_em: new Date().toISOString() })
    .eq('token', token)
    .is('respondida_em', null)
    .select('id')
  if (error) return NextResponse.json({ error: 'Erro ao salvar' }, { status: 500 })
  if (!data?.length) return NextResponse.json({ error: 'Esta avaliação já foi respondida ou o link é inválido.' }, { status: 409 })

  await recalcularScores(admin).catch((e) => console.error('[avaliar] score:', e))
  return NextResponse.json({ ok: true })
}
