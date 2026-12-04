import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { clienteAdmin } from '@/shared/supabase/admin'
import { ehUuid } from '@/modules/crm/regras/linha-do-tempo'
import { listarComissoes, papelDoUsuario } from '@/modules/comissoes/servicos/comissoes-servidor'

export const dynamic = 'force-dynamic'

/**
 * GET — comissao do negocio no painel da negociacao. Na parceria, cada
 * organizacao ve so o proprio lado (RLS). Vazio enquanto o negocio nao fechou.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const { id } = await params
  if (!ehUuid(id)) return NextResponse.json({ error: 'Negociação não encontrada.' }, { status: 404 })

  const { data: neg } = await supabase.from('negociacoes').select('id, parceria_id').eq('id', id).maybeSingle()
  if (!neg) return NextResponse.json({ error: 'Negociação não encontrada.' }, { status: 404 })
  try {
    const [comissoes, papeis] = await Promise.all([
      listarComissoes(supabase, clienteAdmin(), { chave: (neg.parceria_id as string) || neg.id }),
      papelDoUsuario(supabase, user.id),
    ])
    return NextResponse.json({ comissoes, gestao: papeis.gestao, usuarioId: user.id })
  } catch {
    return NextResponse.json({ error: 'Não foi possível carregar a comissão.' }, { status: 500 })
  }
}
