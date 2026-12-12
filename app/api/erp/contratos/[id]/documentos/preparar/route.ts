import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { createClient } from '@/lib/supabase/server'
import { clienteAdmin } from '@/shared/supabase/admin'
import { contratoVisivel } from '@/modules/financeiro/servicos/documentos-contrato-servidor'
import { validarDeclaracao } from '@/modules/crm/regras/documentos'
import { caminhoDocumentoContrato } from '@/modules/financeiro/regras/documentos-contrato'

export const dynamic = 'force-dynamic'

/**
 * POST { mime, tamanho } — passo 1 do envio de documento do contrato (0045). Mesmo fluxo dos
 * documentos do negócio: URL de envio de uso único, gerada só depois de a RLS mostrar o contrato.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const { id } = await params
  const c = await contratoVisivel(supabase, id)
  if (!c) return NextResponse.json({ error: 'Contrato não encontrado.' }, { status: 404 })

  const corpo = await req.json().catch(() => ({}))
  const d = validarDeclaracao(corpo?.mime, corpo?.tamanho)
  if ('erro' in d) return NextResponse.json({ error: d.erro }, { status: 422 })

  const caminho = caminhoDocumentoContrato(c.org_id, c.id, randomUUID(), d.ext)
  const { data, error } = await clienteAdmin().storage.from('documentos').createSignedUploadUrl(caminho)
  if (error || !data) return NextResponse.json({ error: 'Não foi possível preparar o envio.' }, { status: 500 })
  return NextResponse.json({ caminho, token: data.token })
}
