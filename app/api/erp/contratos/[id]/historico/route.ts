import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { clienteAdmin } from '@/shared/supabase/admin'
import { contratoVisivel } from '@/modules/financeiro/servicos/documentos-contrato-servidor'
import { validarNota } from '@/modules/financeiro/regras/historico-contrato'

export const dynamic = 'force-dynamic'

/** GET — histórico do contrato, mais recente primeiro (a RLS de contrato_historico decide). */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const { id } = await params
  const c = await contratoVisivel(supabase, id)
  if (!c) return NextResponse.json({ error: 'Contrato não encontrado.' }, { status: 404 })

  const { data, error } = await supabase.from('contrato_historico')
    .select('id, ocorrido_em, texto, origem, autor_id, autor_nome')
    .eq('contrato_id', c.id).order('ocorrido_em', { ascending: false }).limit(500)
  if (error) return NextResponse.json({ error: 'Não foi possível carregar o histórico.' }, { status: 500 })

  const linhas = data || []
  // Só os nomes de quem escreveu linhas que o usuário já pode ver.
  const ids = [...new Set(linhas.map((l) => l.autor_id).filter((x): x is string => !!x))]
  const nomes = new Map<string, string>()
  if (ids.length) {
    const { data: cs } = await clienteAdmin().from('corretores').select('id, nome, full_name').in('id', ids)
    for (const p of cs || []) nomes.set(p.id, (p.full_name || p.nome || '').trim())
  }
  return NextResponse.json({
    historico: linhas.map((l) => ({
      id: l.id, ocorrido_em: l.ocorrido_em, texto: l.texto, origem: l.origem,
      autor: l.autor_nome || (l.autor_id ? nomes.get(l.autor_id) || null : null),
    })),
  })
}

/** POST { texto } — nota no histórico, gravada com o cliente do usuário (RLS historico_anotar). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const { id } = await params
  const c = await contratoVisivel(supabase, id)
  if (!c) return NextResponse.json({ error: 'Contrato não encontrado.' }, { status: 404 })

  const corpo = await req.json().catch(() => ({}))
  const texto = typeof corpo?.texto === 'string' ? corpo.texto.trim() : ''
  const erro = validarNota(texto)
  if (erro) return NextResponse.json({ error: erro }, { status: 422 })

  const { error } = await supabase.from('contrato_historico')
    .insert({ contrato_id: c.id, texto, origem: 'manual', autor_id: user.id })
  if (error) return NextResponse.json({ error: 'Não foi possível gravar a nota.' }, { status: 500 })
  return NextResponse.json({ ok: true }, { status: 201 })
}
