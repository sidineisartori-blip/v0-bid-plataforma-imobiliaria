import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * Imoveis que podem ser visitados por um lead: os ativos do proprio corretor e
 * os que deram match com o pedido. Tudo pelo cliente do usuario (RLS).
 */
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const solicitacaoId = req.nextUrl.searchParams.get('solicitacao_id')

  type Op = { id: string; titulo: string | null; tipo_imovel: string | null; bairro: string | null; cidade: string | null }
  const opcoes = new Map<string, Op & { origem: 'match' | 'carteira' }>()

  if (solicitacaoId) {
    const { data: ms } = await supabase.from('matches')
      .select('score, imovel:imoveis(id, titulo, tipo_imovel, bairro, cidade)')
      .eq('solicitacao_id', solicitacaoId).order('score', { ascending: false }).limit(30)
    for (const m of ms || []) {
      const im = m.imovel as unknown as Op | null
      if (im) opcoes.set(im.id, { ...im, origem: 'match' })
    }
  }

  const { data: proprios } = await supabase.from('imoveis')
    .select('id, titulo, tipo_imovel, bairro, cidade')
    .eq('corretor_id', user.id).in('status', ['disponivel', 'ativo'])
    .order('updated_at', { ascending: false }).limit(100)
  for (const im of proprios || []) if (!opcoes.has(im.id)) opcoes.set(im.id, { ...im, origem: 'carteira' })

  return NextResponse.json([...opcoes.values()])
}
