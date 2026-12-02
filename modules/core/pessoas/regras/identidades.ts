import { createHmac } from 'node:crypto'

/**
 * Identidades de pessoas (plano da Fase 1, 13.2).
 *
 * A chave de identidade e um HMAC-SHA256 do valor normalizado (documento ou
 * telefone ja normalizados pelo banco em pessoas.documento_norm/telefone_norm).
 * O segredo (IDENTIDADE_HMAC_KEY) vive so no servidor: nunca no banco, nunca
 * NEXT_PUBLIC_. Sem o segredo, o hash nao permite recuperar o dado.
 */

export type TipoChave = 'documento' | 'telefone'

export const VERSAO_CHAVE = 1

export interface ChaveIdentidade {
  tipo: TipoChave
  hash: string
}

/** HMAC-SHA256 em hexa do par tipo:valor. Mesmo valor + mesmo segredo = mesmo hash. */
export function hashIdentidade(tipo: TipoChave, valorNormalizado: string, segredo: string): string {
  if (!segredo) throw new Error('Segredo de identidade ausente.')
  return createHmac('sha256', segredo).update(`${tipo}:${valorNormalizado}`).digest('hex')
}

/** Chaves de uma pessoa a partir das colunas normalizadas (ignora as vazias). */
export function chavesDaPessoa(
  p: { documento_norm: string | null; telefone_norm: string | null },
  segredo: string,
): ChaveIdentidade[] {
  const chaves: ChaveIdentidade[] = []
  if (p.documento_norm) chaves.push({ tipo: 'documento', hash: hashIdentidade('documento', p.documento_norm, segredo) })
  if (p.telefone_norm) chaves.push({ tipo: 'telefone', hash: hashIdentidade('telefone', p.telefone_norm, segredo) })
  return chaves
}
