import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { clienteAdmin } from '@/shared/supabase/admin'
import { ehUuid } from '@/modules/crm/regras/linha-do-tempo'
import { linkWhatsApp } from '@/modules/core/equipe/regras/equipe'
import {
  PARTES_DO_DOCUMENTO, ehDocumentoTipo, mensagemAceite, situacaoDasPartes, type DocumentoTipo, type LinhaAceite, type Parte,
} from '@/modules/core/aceites/regras'
import { carregarDocumento, linkAceite, novoToken } from '@/modules/core/aceites/servidor'

export const dynamic = 'force-dynamic'

type Supa = Awaited<ReturnType<typeof createClient>>

/**
 * Confere com o cliente DO USUARIO (RLS) que ele ve o documento. No termo, so os
 * dois corretores da parceria; no contrato, quem a RLS de contratos deixa ler.
 * Devolve o lado do usuario no termo (proponente/receptor).
 */
async function acessoAoDocumento(supabase: Supa, userId: string, tipo: DocumentoTipo, id: string) {
  if (!ehUuid(id)) return null
  if (tipo === 'termo_parceria') {
    const { data } = await supabase.from('parcerias').select('id, corretor_proponente_id, corretor_receptor_id').eq('id', id).maybeSingle()
    if (!data) return null
    const meuLado: Parte | null = data.corretor_proponente_id === userId ? 'proponente' : data.corretor_receptor_id === userId ? 'receptor' : null
    return meuLado ? { meuLado } : null
  }
  const { data } = await supabase.from('contratos').select('id').eq('id', id).maybeSingle()
  return data ? { meuLado: null as Parte | null } : null
}

/** GET ?documento_tipo=&documento_id= — situacao de cada parte (para a tela). */
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const sp = new URL(req.url).searchParams
  const tipo = sp.get('documento_tipo')
  const id = sp.get('documento_id') || ''
  if (!ehDocumentoTipo(tipo)) return NextResponse.json({ error: 'Documento inválido.' }, { status: 422 })
  const acesso = await acessoAoDocumento(supabase, user.id, tipo, id)
  if (!acesso) return NextResponse.json({ error: 'Documento não encontrado.' }, { status: 404 })

  const { data: linhas } = await supabase.from('aceites')
    .select('parte, created_at, expira_em, aceito_em, recusado_em, cancelado_em, nome_conferido, hash_documento')
    .eq('documento_tipo', tipo).eq('documento_id', id)
  const doc = await carregarDocumento(clienteAdmin(), tipo, id)
  return NextResponse.json({
    meuLado: acesso.meuLado,
    partes: situacaoDasPartes(PARTES_DO_DOCUMENTO[tipo], (linhas || []) as LinhaAceite[], doc?.hash ?? null).map((p) => ({
      ...p, faltaNome: !doc?.partes[p.parte]?.nome, temFone: !!doc?.partes[p.parte]?.fone,
    })),
  })
}

/**
 * POST { documento_tipo, documento_id, parte } — gera o link de aceite de uma
 * parte e a mensagem pronta para o WhatsApp. O texto e congelado agora; gerar de
 * novo cancela o link anterior ainda aberto. No termo, `parte` e 'eu' ou 'parceiro'.
 */
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const corpo = await req.json().catch(() => ({}))
  const tipo = corpo?.documento_tipo
  const id = typeof corpo?.documento_id === 'string' ? corpo.documento_id : ''
  if (!ehDocumentoTipo(tipo)) return NextResponse.json({ error: 'Documento inválido.' }, { status: 422 })
  const acesso = await acessoAoDocumento(supabase, user.id, tipo, id)
  if (!acesso) return NextResponse.json({ error: 'Documento não encontrado.' }, { status: 404 })

  let parte: Parte
  if (tipo === 'termo_parceria') {
    if (corpo?.parte !== 'eu' && corpo?.parte !== 'parceiro') return NextResponse.json({ error: 'Escolha quem aceita.' }, { status: 422 })
    parte = corpo.parte === 'eu' ? acesso.meuLado! : acesso.meuLado === 'proponente' ? 'receptor' : 'proponente'
  } else {
    if (corpo?.parte !== 'cliente' && corpo?.parte !== 'proprietario') return NextResponse.json({ error: 'Escolha quem aceita.' }, { status: 422 })
    parte = corpo.parte
  }

  const admin = clienteAdmin()
  const doc = await carregarDocumento(admin, tipo, id)
  if (!doc) return NextResponse.json({ error: 'Documento não encontrado.' }, { status: 404 })
  const quem = doc.partes[parte]
  if (!quem?.nome || quem.nome.trim().length < 2) {
    return NextResponse.json({ error: parte === 'proprietario' ? 'Cadastre o nome do proprietário no contrato antes de enviar.' : 'Falta o nome de quem vai aceitar.' }, { status: 422 })
  }

  const { data: jaAceito } = await admin.from('aceites').select('id')
    .eq('documento_tipo', tipo).eq('documento_id', id).eq('parte', parte)
    .eq('hash_documento', doc.hash).not('aceito_em', 'is', null).limit(1)
  if (jaAceito?.length) return NextResponse.json({ error: 'Esta parte já aceitou este documento.' }, { status: 409 })

  // Link anterior ainda aberto deixa de valer
  await admin.from('aceites').update({ cancelado_em: new Date().toISOString() })
    .eq('documento_tipo', tipo).eq('documento_id', id).eq('parte', parte)
    .is('aceito_em', null).is('recusado_em', null).is('cancelado_em', null)

  const { token, tokenHash } = novoToken()
  const { error } = await admin.from('aceites').insert({
    documento_tipo: tipo, documento_id: id, parte, org_id: quem.orgId ?? doc.orgId,
    texto: doc.texto, hash_documento: doc.hash, nome_esperado: quem.nome.trim().slice(0, 200),
    token_hash: tokenHash, criado_por: user.id,
  })
  if (error) {
    const msg = error.code === '23505' ? 'Outro link acabou de ser gerado. Tente de novo.' : 'Não foi possível gerar o link.'
    return NextResponse.json({ error: msg }, { status: error.code === '23505' ? 409 : 500 })
  }

  const link = linkAceite(token)
  const ehEu = tipo === 'termo_parceria' && parte === acesso.meuLado
  return NextResponse.json({
    ok: true,
    link,
    whatsappUrl: ehEu ? null : linkWhatsApp(mensagemAceite(tipo, quem.nome, link), quem.fone),
  })
}
