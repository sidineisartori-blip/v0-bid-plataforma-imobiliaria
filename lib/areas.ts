import { normalizar } from '@/lib/matching'

/**
 * Areas de atuacao do corretor (PRD 6.0.1 — proximidade).
 * Varias cidades; em cada uma o corretor atende a cidade toda ou bairros
 * especificos. Guardado em corretores.areas_atuacao (jsonb).
 */
export interface AreaAtuacao {
  cidade: string
  toda: boolean
  bairros: string[]
}

/** Areas do corretor; cai para os campos antigos (city / bairros_atuacao). */
export function areasDoCorretor(c: { areas_atuacao?: unknown; city?: string | null; bairros_atuacao?: unknown }): AreaAtuacao[] {
  const lista = Array.isArray(c.areas_atuacao) ? (c.areas_atuacao as Partial<AreaAtuacao>[]) : []
  const validas = lista
    .filter((a) => a && typeof a.cidade === 'string' && a.cidade.trim())
    .map((a) => ({
      cidade: String(a.cidade).trim(),
      bairros: Array.isArray(a.bairros) ? a.bairros.map((b) => String(b).trim()).filter(Boolean) : [],
      toda: a.toda !== false,
    }))
    .map((a) => ({ ...a, toda: a.toda || a.bairros.length === 0 }))
  if (validas.length) return validas

  if (c.city?.trim()) {
    const bairros = Array.isArray(c.bairros_atuacao) ? (c.bairros_atuacao as string[]).filter(Boolean) : []
    return [{ cidade: c.city.trim(), toda: bairros.length === 0, bairros }]
  }
  return []
}

/**
 * Proximidade do corretor a um imovel/pedido:
 *   2 = declarou o bairro exato
 *   1 = atende a cidade (toda, ou outros bairros dela)
 *   0 = nao atua na cidade
 */
export function proximidade(areas: AreaAtuacao[], cidade: string | null | undefined, bairro?: string | null): number {
  const c = normalizar(cidade)
  if (!c) return 0
  const area = areas.find((a) => normalizar(a.cidade) === c)
  if (!area) return 0
  const b = normalizar(bairro)
  if (b && area.bairros.some((x) => normalizar(x) === b)) return 2
  return 1
}

/** Cidade principal (a primeira da lista) — usada no Volume do score e no mapa. */
export function cidadePrincipal(areas: AreaAtuacao[]): string | null {
  return areas[0]?.cidade || null
}
