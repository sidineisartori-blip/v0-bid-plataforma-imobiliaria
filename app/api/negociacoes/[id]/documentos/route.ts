import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { createClient } from '@/lib/supabase/server'
import { clienteAdmin } from '@/shared/supabase/admin'
import { negociacaoVisivel } from '@/modules/crm/servicos/documentos-servidor'
import {
  EXTENSAO_POR_MIME, TAMANHO_MAXIMO, caminhoEhDaNegociacao, ehTipoDocumento, itensFeitos, mimePelosBytes, nomeSeguro,
} from '@/modules/crm/regras/documentos'
import { mensagemDeErro } from '@/modules/core/equipe/regras/equipe'

export const dynamic = 'force-dynamic'

/**
 * GET — documentos da negociacao (e do outro lado da parceria) com URL
 * assinada de 10 minutos, mais o checklist ja juntado com os documentos.
 * Le com o cliente do usuario: a RLS de `documentos` decide o que aparece.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const { id } = await params
  const neg = await negociacaoVisivel(supabase, id)
  if (!neg) return NextResponse.json({ error: 'Negociação não encontrada.' }, { status: 404 })

  let q = supabase.from('documentos')
    .select('id, tipo, caminho, nome_original, tamanho, mime, enviado_por, negociacao_id, created_at')
    .is('removido_em', null).order('created_at', { ascending: false }).limit(100)
  q = neg.parceria_id ? q.or(`negociacao_id.eq.${neg.id},parceria_id.eq.${neg.parceria_id}`) : q.eq('negociacao_id', neg.id)
  const { data: docs, error } = await q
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
      meu: d.enviado_por === user.id, doParceiro: d.negociacao_id !== neg.id, url: urls.get(d.caminho) ?? null,
    })),
    checklist: itensFeitos(neg.checklist, lista.map((d) => d.tipo)),
  })
}

/**
 * POST { caminho, tipo, nome } — passo 2 do envio. O servidor le o arquivo que
 * acabou de subir, confere tamanho e tipo pelos bytes, calcula o SHA-256 e grava
 * em `documentos` com o cliente do usuario (RLS documentos_enviar). Se algo
 * falhar, o arquivo e apagado do storage.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const { id } = await params
  const neg = await negociacaoVisivel(supabase, id)
  if (!neg) return NextResponse.json({ error: 'Negociação não encontrada.' }, { status: 404 })

  const corpo = await req.json().catch(() => ({}))
  const tipo = corpo?.tipo
  if (!ehTipoDocumento(tipo)) return NextResponse.json({ error: 'Escolha o tipo do documento.' }, { status: 422 })
  if (!caminhoEhDaNegociacao(corpo?.caminho, neg.org_id, neg.id)) {
    return NextResponse.json({ error: 'Envio inválido. Tente de novo.' }, { status: 422 })
  }
  const caminho: string = corpo.caminho

  const admin = clienteAdmin()
  // Confirmacao repetida: o arquivo ja e de um documento gravado e nao pode ser apagado.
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
    org_id: neg.org_id, // o gatilho troca pelo org da negociacao
    tipo,
    caminho,
    nome_original: nomeSeguro(corpo?.nome),
    tamanho: bytes.length,
    mime,
    hash_sha256: createHash('sha256').update(bytes).digest('hex'),
    enviado_por: user.id,
    negociacao_id: neg.id,
  }).select('id').single()
  if (error || !data) return descartar(mensagemDeErro(error, 'Não foi possível guardar o documento.'), 400)

  return NextResponse.json({ ok: true, id: data.id })
}
