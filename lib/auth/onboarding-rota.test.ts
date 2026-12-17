import { beforeEach, describe, expect, it, vi } from 'vitest'

const estado: { linha: { id: string; creci: string | null } | null; upserts: unknown[] } = { linha: null, upserts: [] }

vi.mock('@/shared/supabase/admin', () => ({
  clienteAdmin: () => ({
    auth: { admin: { getUserById: async (id: string) => ({ data: { user: { id } }, error: null }) } },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: estado.linha, error: null }) }) }),
      upsert: async (dados: unknown) => { estado.upserts.push(dados); return { error: null } },
    }),
  }),
}))

import { POST } from '@/app/api/auth/onboarding/route'

const corpo = {
  user_id: 'u1', full_name: 'Fulano', email: 'f@x.com', creci: '123456', estado_creci: 'PR',
  cidade: 'Jacarezinho', slug: 'fulano',
}
const req = () => new Request('http://x/api/auth/onboarding', { method: 'POST', body: JSON.stringify(corpo) })

describe('POST /api/auth/onboarding', () => {
  beforeEach(() => { estado.linha = null; estado.upserts = [] })

  it('completa o cadastro novo (row vazia do trigger)', async () => {
    estado.linha = { id: 'u1', creci: null }
    const r = await POST(req())
    expect(r.status).toBe(200)
    expect(estado.upserts).toHaveLength(1)
  })

  it('não reescreve corretor que já tem CRECI (login repetido não volta status nem plano)', async () => {
    estado.linha = { id: 'u1', creci: '25226-F' }
    const r = await POST(req())
    expect(await r.json()).toEqual({ success: true, ja_cadastrado: true })
    expect(estado.upserts).toHaveLength(0)
  })
})
