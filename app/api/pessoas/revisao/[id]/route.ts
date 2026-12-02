import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { clienteAdmin } from '@/shared/supabase/admin'
import { resolverRevisao, type Decisao } from '@/modules/core/pessoas/servicos/revisao'

export const dynamic = 'force-dynamic'

// Resolve um item de "Contatos para revisar".
// Body: { decisao: 'mesma_pessoa' | 'pessoas_diferentes', pessoa_id?: string }
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Nao autenticado' }, { status: 401 })

  const body = await req.json().catch(() => ({}))
  const decisao = body?.decisao as Decisao
  if (decisao !== 'mesma_pessoa' && decisao !== 'pessoas_diferentes') {
    return NextResponse.json({ error: 'Decisao invalida' }, { status: 400 })
  }

  // Permissao: a revisao precisa estar visivel pela RLS do proprio usuario
  // (responsavel pelo contato, dono ou gestor da organizacao).
  const { data: revisao } = await supabase
    .from('pessoas_revisao')
    .select('id, org_id, pessoa_id, candidatos, status')
    .eq('id', id)
    .maybeSingle()
  if (!revisao) return NextResponse.json({ error: 'Revisao nao encontrada' }, { status: 404 })
  if (revisao.status !== 'pendente') return NextResponse.json({ error: 'Revisao ja resolvida' }, { status: 409 })

  try {
    await resolverRevisao(clienteAdmin(), revisao, decisao, user.id, body?.pessoa_id)
    return NextResponse.json({ ok: true })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Falha ao resolver' }, { status: 400 })
  }
}
