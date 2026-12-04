import { createHash, randomBytes } from 'crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { salvarTermoParceria } from '@/lib/termo-db'
import { hashTermo } from '@/lib/termo'
import { SITE_URL } from '@/lib/site-url'
import { gerarTextoContrato, textoDoAceite, type DocumentoTipo, type Parte } from './regras'

/** So no servidor, com o cliente admin, DEPOIS de conferir quem pede (ou o token). */

export const sha256 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex')

export function hashDoAceite(texto: string, nome: string, quando: string): string {
  return sha256(textoDoAceite(texto, nome, quando))
}

export function novoToken(): { token: string; tokenHash: string } {
  const token = randomBytes(24).toString('base64url')
  return { token, tokenHash: sha256(token) }
}

export const linkAceite = (token: string) => `${SITE_URL}/aceite/${token}`

export interface ParteDoc { nome: string | null; fone: string | null; orgId: string | null; usuarioId: string | null }
export interface DocumentoAceite {
  texto: string
  hash: string
  orgId: string | null
  partes: Partial<Record<Parte, ParteDoc>>
}

/** Texto atual do documento, o hash e quem assina cada parte. */
export async function carregarDocumento(admin: SupabaseClient, tipo: DocumentoTipo, id: string): Promise<DocumentoAceite | null> {
  if (tipo === 'termo_parceria') {
    const { data: p } = await admin.from('parcerias')
      .select('id, termo_texto, term_hash, corretor_proponente_id, corretor_receptor_id, org_proponente_id, org_receptor_id')
      .eq('id', id).maybeSingle()
    if (!p) return null
    let texto = p.termo_texto as string | null
    if (!texto) texto = await salvarTermoParceria(admin as never, p.id)
    if (!texto) return null
    const { data: cors } = await admin.from('corretores').select('id, full_name, whatsapp, phone')
      .in('id', [p.corretor_proponente_id, p.corretor_receptor_id])
    const c = (cid: string) => (cors || []).find((x) => x.id === cid)
    const parte = (cid: string, org: string | null): ParteDoc => ({
      nome: c(cid)?.full_name || null, fone: c(cid)?.whatsapp || c(cid)?.phone || null, orgId: org, usuarioId: cid,
    })
    return {
      texto,
      hash: (p.term_hash as string | null) || hashTermo(texto),
      orgId: null,
      partes: {
        proponente: parte(p.corretor_proponente_id, p.org_proponente_id),
        receptor: parte(p.corretor_receptor_id, p.org_receptor_id),
      },
    }
  }

  const { data: c } = await admin.from('contratos')
    .select('id, tipo, org_id, corretor_id, cliente_nome, cliente_cpf_cnpj, cliente_whatsapp, proprietario_nome, proprietario_phone, valor_contrato, valor_aluguel, dia_vencimento, data_inicio, data_fim, indice_reajuste, garantia, forma_pagamento, observacoes, imovel:imoveis(titulo, bairro, cidade)')
    .eq('id', id).maybeSingle()
  if (!c) return null
  const { data: cor } = await admin.from('corretores').select('full_name, creci').eq('id', c.corretor_id).maybeSingle()
  const texto = gerarTextoContrato({
    ...c,
    imovel: (c.imovel as unknown as { titulo: string | null; bairro: string | null; cidade: string | null } | null) ?? null,
    corretor: { nome: cor?.full_name || 'Corretor', creci: cor?.creci || null },
  })
  return {
    texto,
    hash: sha256(texto),
    orgId: c.org_id,
    partes: {
      cliente: { nome: c.cliente_nome, fone: c.cliente_whatsapp, orgId: c.org_id, usuarioId: null },
      proprietario: { nome: c.proprietario_nome, fone: c.proprietario_phone, orgId: c.org_id, usuarioId: null },
    },
  }
}
