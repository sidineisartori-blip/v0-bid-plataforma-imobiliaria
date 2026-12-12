import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { createClient } from '@/lib/supabase/server'
import { clienteAdmin } from '@/shared/supabase/admin'
import { contratoVisivel } from '@/modules/financeiro/servicos/documentos-contrato-servidor'
import { EXTENSAO_POR_MIME, TAMANHO_MAXIMO, mimePelosBytes, nomeSeguro } from '@/modules/crm/regras/documentos'
import { caminhoEhDoContrato, ehTipoDocumentoContrato } from '@/modules/financeiro/regras/documentos-contrato'
import { mensagemDeErro } from '@/modules/core/equipe/regras/equipe'

export const dynamic = 'force-dynamic'

/** GET — documentos do contrato com URL assinada de 10 minutos (a RLS de documentos decide). */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const { id } = await params
  const c = await contratoVisivel(supabase, id)
  if (!c) return NextResponse.json({ error: 'Contrato não encontrado.' }, { status: 404 })

  const { data: docs, error } = await supabase.from('documentos')
    .select('id, tipo, caminho, nome_original, tamanho, mime, enviado_por, created_at')
    .eq('contrato_id', c.id).is('removido_em', null).order('created_at', { ascending: false }).limit(200)
  if (error) return NextResponse.json({ error: 'Não foi possível carregar os documentos.' }, { status: 500 })

  const lista = docs || []
  const urls = new Map<string, string>()
  if (lista.length) {
    const { data } = await clienteAdmin().storage.from('documentos').createSignedUrls(lista.map((d) => d.caminho), 600)
    for (const s of data || []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl)
  }
  return NextResponse.json({
    documentos: lista.map((d) => ({
      id: d.id, tipo: d.tipo, nome: d.nome_original, tamanho: d.tamanho, mime: d.mime, criado_em: d.created_at,
      meu: d.enviado_por === user.id, url: urls.get(d.caminho) ?? null,
    })),
  })
}

/**
 * POST { caminho, tipo, nome } — passo 2: confere o arquivo pelos bytes, calcula o SHA-256 e grava
 * com o cliente do usuário (RLS documentos_enviar). Se algo falhar, o arquivo é apagado do storage.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const { id } = await params
  const c = await contratoVisivel(supabase, id)
  if (!c) return NextResponse.json({ error: 'Contrato não encontrado.' }, { status: 404 })

  const corpo = await req.json().catch(() => ({}))
  const tipo = corpo?.tipo
  if (!ehTipoDocumentoContrato(tipo)) return NextResponse.json({ error: 'Escolha o tipo do documento.' }, { status: 422 })
  if (!caminhoEhDoContrato(corpo?.caminho, c.org_id, c.id)) {
    return NextResponse.json({ error: 'Envio inválido. Tente de novo.' }, { status: 422 })
  }
  const caminho: string = corpo.caminho

  const admin = clienteAdmin()
  const { data: jaExiste } = await admin.from('documentos').select('id').eq('caminho', caminho).maybeSingle()
  if (jaExiste) return NextResponse.json({ ok: true, id: jaExiste.id })

  const descartar = async (msg: string, status = 422) => {
    await admin.storage.from('documentos').remove([caminho])
    return NextResponse.json({ error: msg }, { status })
  }

  const { data: blob, error: errBaixar } = await admin.storage.from('documentos').download(caminho)
  if (errBaixar || !blob) return NextResponse.json({ error: 'O arquivo não chegou. Tente de novo.' }, { status: 422 })
  if (blob.size <= 0 || blob.size > TAMANHO_MAXIMO) return descartar('Arquivo maior que 15 MB.')

  const bytes = new Uint8Array(await blob.arrayBuffer())
  const mime = mimePelosBytes(bytes)
  const ext = caminho.slice(caminho.lastIndexOf('.') + 1)
  if (!mime || EXTENSAO_POR_MIME[mime] !== ext) return descartar('Envie PDF ou foto (JPG, PNG, WEBP ou HEIC).')

  const { data, error } = await supabase.from('documentos').insert({
    org_id: c.org_id, // o gatilho troca pelo org do contrato
    tipo,
    caminho,
    nome_original: nomeSeguro(corpo?.nome),
    tamanho: bytes.length,
    mime,
    hash_sha256: createHash('sha256').update(bytes).digest('hex'),
    enviado_por: user.id,
    contrato_id: c.id,
  }).select('id').single()
  if (error || !data) return descartar(mensagemDeErro(error, 'Não foi possível guardar o documento.'), 400)

  return NextResponse.json({ ok: true, id: data.id })
}
