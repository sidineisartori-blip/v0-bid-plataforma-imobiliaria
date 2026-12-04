import { beforeAll, describe, expect, it } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { assinarUrls, caminhoPrivado, canonizarUrls } from './arquivos-privados'

const BASE = 'https://exemplo.supabase.co'
beforeAll(() => { process.env.NEXT_PUBLIC_SUPABASE_URL = BASE })

const pub = (b: string, c: string) => `${BASE}/storage/v1/object/public/${b}/${c}`
const sign = (b: string, c: string) => `${BASE}/storage/v1/object/sign/${b}/${c}?token=abc`

describe('arquivos privados (chamados/vistorias)', () => {
  it('reconhece so os buckets privados', () => {
    expect(caminhoPrivado(pub('chamados', 'c1/foto.jpg'))).toEqual({ bucket: 'chamados', caminho: 'c1/foto.jpg' })
    expect(caminhoPrivado(sign('vistorias', 'v1/i1/a%20b.jpg'))).toEqual({ bucket: 'vistorias', caminho: 'v1/i1/a b.jpg' })
    expect(caminhoPrivado(pub('imoveis', 'x.jpg'))).toBeNull()
    expect(caminhoPrivado(null)).toBeNull()
  })

  it('grava sempre a forma canonica, sem token', () => {
    expect(canonizarUrls([sign('chamados', 'c1/f.jpg')])).toEqual([pub('chamados', 'c1/f.jpg')])
    expect(canonizarUrls('x')).toEqual([])
    expect(canonizarUrls([1, '', pub('imoveis', 'x.jpg')])).toEqual([pub('imoveis', 'x.jpg')])
  })

  it('com prefixo, recusa foto de outro registro', () => {
    const r = canonizarUrls([pub('chamados', 'c1/a.jpg'), pub('chamados', 'c2/b.jpg'), pub('chamados', 'c1/../c2/b.jpg')], 'c1/')
    expect(r).toEqual([pub('chamados', 'c1/a.jpg')])
  })

  it('assina so o que e privado e mantem a ordem', async () => {
    const admin = {
      storage: {
        from: (b: string) => ({
          createSignedUrls: async (caminhos: string[]) => ({
            data: caminhos.map((c) => ({ path: c, signedUrl: `assinada:${b}/${c}`, error: null })),
            error: null,
          }),
        }),
      },
    } as unknown as SupabaseClient
    const r = await assinarUrls(admin, [pub('chamados', 'c1/a.jpg'), 'https://outro/x.jpg', pub('vistorias', 'v/b.jpg')])
    expect(r).toEqual(['assinada:chamados/c1/a.jpg', 'https://outro/x.jpg', 'assinada:vistorias/v/b.jpg'])
    expect(await assinarUrls(admin, null)).toEqual([])
  })
})
