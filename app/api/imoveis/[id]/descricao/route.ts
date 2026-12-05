import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

// Fase 5, Etapa 2: "Usar no anuncio". Grava a descricao escolhida pelo corretor, so com o clique dele,
// com o cliente do usuario (a RLS decide quem pode alterar o imovel).
const Corpo = z.object({ descricao: z.string().trim().min(10).max(4000) })

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const { id } = await params
  const c = Corpo.safeParse(await req.json().catch(() => null))
  if (!z.string().uuid().safeParse(id).success || !c.success) {
    return NextResponse.json({ error: 'Pedido inválido' }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('imoveis')
    .update({ descricao: c.data.descricao })
    .eq('id', id)
    .eq('corretor_id', user.id)
    .select('id')
  if (error) return NextResponse.json({ error: 'Não foi possível salvar' }, { status: 500 })
  if (!data?.length) return NextResponse.json({ error: 'Imóvel não encontrado' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
