import type { SupabaseClient } from '@supabase/supabase-js'
import { chavesDaPessoa, VERSAO_CHAVE } from '../regras/identidades'

export interface ResultadoIdentidades {
  pessoas: number
  identidades: number
  vinculos: number
}

/**
 * Gera as identidades (HMAC) das pessoas que ainda nao tem nenhuma.
 * Roda com o cliente admin (identidades e pessoas_identidades nao tem
 * politica de RLS: so o servidor le e grava). Idempotente.
 */
export async function gerarIdentidadesPendentes(
  admin: SupabaseClient,
  segredo: string,
  limite = 500,
): Promise<ResultadoIdentidades> {
  const { data: pessoas, error } = await admin
    .from('pessoas')
    .select('id, documento_norm, telefone_norm, pessoas_identidades(pessoa_id)')
    .is('pessoas_identidades', null)
    .or('documento_norm.not.is.null,telefone_norm.not.is.null')
    .order('created_at')
    .limit(limite)
  if (error) throw new Error(`identidades: leitura de pessoas falhou: ${error.message}`)
  if (!pessoas?.length) return { pessoas: 0, identidades: 0, vinculos: 0 }

  const porPessoa = pessoas.map((p) => ({ id: p.id as string, chaves: chavesDaPessoa(p, segredo) }))

  const unicas = new Map<string, { chave_hash: string; tipo_chave: string; versao_chave: number }>()
  for (const p of porPessoa) {
    for (const c of p.chaves) unicas.set(c.hash, { chave_hash: c.hash, tipo_chave: c.tipo, versao_chave: VERSAO_CHAVE })
  }

  const { data: ids, error: e2 } = await admin
    .from('identidades')
    .upsert([...unicas.values()], { onConflict: 'chave_hash' })
    .select('id, chave_hash')
  if (e2) throw new Error(`identidades: gravacao falhou: ${e2.message}`)
  const idPorHash = new Map((ids ?? []).map((r) => [r.chave_hash as string, r.id as string]))

  const vinculos = porPessoa.flatMap((p) =>
    p.chaves
      .map((c) => idPorHash.get(c.hash))
      .filter((id): id is string => !!id)
      .map((identidade_id) => ({ pessoa_id: p.id, identidade_id })),
  )
  if (vinculos.length) {
    const { error: e3 } = await admin
      .from('pessoas_identidades')
      .upsert(vinculos, { onConflict: 'pessoa_id,identidade_id', ignoreDuplicates: true })
    if (e3) throw new Error(`identidades: vinculos falharam: ${e3.message}`)
  }

  return { pessoas: pessoas.length, identidades: unicas.size, vinculos: vinculos.length }
}
