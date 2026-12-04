import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Fotos de chamados e vistorias (buckets privados desde a 0026, RSK-53).
 *
 * No banco fica sempre a forma "canonica" da URL (/object/public/<bucket>/<caminho>),
 * que sozinha nao abre mais nada. Quem mostra a foto passa a lista por
 * `assinarUrls` no servidor, depois de conferir o acesso ao registro. Quem
 * grava passa por `canonizarUrls`, para uma URL assinada (que expira) nunca
 * ir para o banco.
 */

export const BUCKETS_PRIVADOS = ['chamados', 'vistorias'] as const
type BucketPrivado = (typeof BUCKETS_PRIVADOS)[number]

const RE = /\/storage\/v1\/object\/(?:public|sign|authenticated)\/(chamados|vistorias)\/([^?#]+)/

export function caminhoPrivado(url: unknown): { bucket: BucketPrivado; caminho: string } | null {
  if (typeof url !== 'string') return null
  const m = RE.exec(url)
  if (!m) return null
  return { bucket: m[1] as BucketPrivado, caminho: decodeURIComponent(m[2]) }
}

function base(): string {
  return (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '')
}

export function urlCanonica(bucket: BucketPrivado, caminho: string): string {
  return `${base()}/storage/v1/object/public/${bucket}/${caminho.split('/').map(encodeURIComponent).join('/')}`
}

/**
 * Para gravar: tira token/assinatura e descarta o que nao e texto. Com `prefixo`,
 * so aceita arquivos privados da pasta daquele registro (ex.: `<contrato_id>/`),
 * para ninguem apontar para a foto de outro registro e receber a URL assinada.
 */
export function canonizarUrls(urls: unknown, prefixo?: string): string[] {
  if (!Array.isArray(urls)) return []
  const out: string[] = []
  for (const u of urls) {
    if (typeof u !== 'string' || u.length === 0 || u.length >= 1000) continue
    const p = caminhoPrivado(u)
    if (!p) { out.push(u); continue }
    if (p.caminho.includes('..')) continue
    if (prefixo && !p.caminho.startsWith(prefixo)) continue
    out.push(urlCanonica(p.bucket, p.caminho))
  }
  return out.slice(0, 30)
}

/** Para mostrar: troca as URLs dos buckets privados por URLs assinadas (1 hora). */
export async function assinarUrls(admin: SupabaseClient, urls: string[] | null | undefined, segundos = 3600): Promise<string[]> {
  const lista = Array.isArray(urls) ? urls : []
  const porBucket = new Map<BucketPrivado, string[]>()
  for (const u of lista) {
    const p = caminhoPrivado(u)
    if (p) porBucket.set(p.bucket, [...(porBucket.get(p.bucket) || []), p.caminho])
  }
  if (porBucket.size === 0) return lista

  const assinadas = new Map<string, string>()
  for (const [bucket, caminhos] of porBucket) {
    const { data } = await admin.storage.from(bucket).createSignedUrls([...new Set(caminhos)], segundos)
    for (const d of data || []) if (d.path && d.signedUrl) assinadas.set(`${bucket}/${d.path}`, d.signedUrl)
  }
  return lista.map((u) => {
    const p = caminhoPrivado(u)
    return p ? assinadas.get(`${p.bucket}/${p.caminho}`) ?? u : u
  })
}

/** Assina um campo de lista em varios registros (ex.: midia_urls de chamados). */
export async function assinarCampo<T extends object>(admin: SupabaseClient, registros: T[], campo: keyof T): Promise<T[]> {
  return Promise.all(registros.map(async (r) => ({ ...r, [campo]: await assinarUrls(admin, r[campo] as unknown as string[]) })))
}
