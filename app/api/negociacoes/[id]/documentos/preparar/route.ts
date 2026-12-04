import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { createClient } from '@/lib/supabase/server'
import { clienteAdmin } from '@/shared/supabase/admin'
import { negociacaoVisivel } from '@/modules/crm/servicos/documentos-servidor'
import { caminhoDocumento, validarDeclaracao } from '@/modules/crm/regras/documentos'

export const dynamic = 'force-dynamic'

/**
 * POST { mime, tamanho } — passo 1 do envio (0026). O arquivo vai do navegador
 * direto para o storage (a Vercel nao aceita corpo de 15 MB), por uma URL de
 * envio de uso unico gerada aqui DEPOIS de a RLS mostrar a negociacao.
 * O caminho e gerado no servidor. Nada e gravado em `documentos` ainda.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const { id } = await params
  const neg = await negociacaoVisivel(supabase, id)
  if (!neg) return NextResponse.json({ error: 'Negociação não encontrada.' }, { status: 404 })

  const corpo = await req.json().catch(() => ({}))
  const d = validarDeclaracao(corpo?.mime, corpo?.tamanho)
  if ('erro' in d) return NextResponse.json({ error: d.erro }, { status: 422 })

  const caminho = caminhoDocumento(neg.org_id, neg.id, randomUUID(), d.ext)
  const { data, error } = await clienteAdmin().storage.from('documentos').createSignedUploadUrl(caminho)
  if (error || !data) return NextResponse.json({ error: 'Não foi possível preparar o envio.' }, { status: 500 })
  return NextResponse.json({ caminho, token: data.token })
}
