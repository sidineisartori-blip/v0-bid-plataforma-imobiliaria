import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

/** Atualiza na hora a capa do site do corretor logado depois de mexer nos banners. */
export async function POST() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const { data: corretor } = await supabase.from('corretores').select('slug').eq('id', user.id).single()
  if (corretor?.slug) revalidatePath(`/s/${corretor.slug}`)
  return NextResponse.json({ ok: true })
}
