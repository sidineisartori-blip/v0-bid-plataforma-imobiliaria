import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { lerDadosDaArte } from '@/modules/site/servicos/arte-servidor'

export const dynamic = 'force-dynamic'

// Arte do post (feed e story): devolve só o que pode ir para a arte. O desenho é no navegador.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const { id } = await params
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: 'Pedido inválido' }, { status: 400 })

  const r = await lerDadosDaArte(supabase, id, user.id)
  if (!r) return NextResponse.json({ error: 'Imóvel não encontrado' }, { status: 404 })
  return NextResponse.json(r, { headers: { 'Cache-Control': 'private, no-store' } })
}
