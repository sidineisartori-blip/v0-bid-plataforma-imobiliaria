import { notFound } from 'next/navigation'
import { clienteAdmin } from '@/shared/supabase/admin'
import { ROTULO_DOCUMENTO, ROTULO_PARTE, TOKEN_ACEITE, type DocumentoTipo, type Parte } from '@/modules/core/aceites/regras'
import { carregarDocumento, sha256 } from '@/modules/core/aceites/servidor'
import AceiteClient from './AceiteClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Aceite eletrônico — BID', robots: { index: false } }

/**
 * Pagina publica do aceite (0027). O token do link e a credencial; mostra o
 * texto congelado no envio. Se o documento mudou depois, o link nao vale mais.
 */
export default async function AceitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!TOKEN_ACEITE.test(token)) notFound()
  const admin = clienteAdmin()
  const { data: a } = await admin.from('aceites')
    .select('documento_tipo, documento_id, parte, texto, hash_documento, expira_em, aceito_em, recusado_em, cancelado_em, nome_conferido, hash_aceite')
    .eq('token_hash', sha256(token)).maybeSingle()
  if (!a) notFound()

  let situacao: 'aberto' | 'aceito' | 'recusado' | 'substituido' | 'vencido' | 'mudou' = 'aberto'
  if (a.aceito_em) situacao = 'aceito'
  else if (a.recusado_em) situacao = 'recusado'
  else if (a.cancelado_em) situacao = 'substituido'
  else if (new Date(a.expira_em) < new Date()) situacao = 'vencido'
  else {
    const doc = await carregarDocumento(admin, a.documento_tipo as DocumentoTipo, a.documento_id)
    if (!doc || doc.hash !== a.hash_documento) situacao = 'mudou'
  }

  return (
    <AceiteClient
      token={token}
      titulo={ROTULO_DOCUMENTO[a.documento_tipo as DocumentoTipo]}
      parte={ROTULO_PARTE[a.parte as Parte]}
      texto={a.texto}
      hashDocumento={a.hash_documento}
      situacao={situacao}
      aceitoEm={a.aceito_em}
      aceitoPor={a.nome_conferido}
      hashAceite={a.hash_aceite}
    />
  )
}
