import { afterEach, describe, expect, it, vi } from 'vitest'
import { sendEmail } from './email'

const payload = { to: 'pessoa@exemplo.com', subject: 'Teste', html: '<p>oi</p>' }

describe('sendEmail (N-07, N-29)', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })

  it('sem chave nao envia e devolve false', async () => {
    vi.stubEnv('RESEND_API_KEY', '')
    expect(await sendEmail(payload)).toBe(false)
  })

  it('devolve true quando o Resend aceita', async () => {
    vi.stubEnv('RESEND_API_KEY', 'chave-de-teste')
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"id":"x"}', { status: 200 })))
    expect(await sendEmail(payload)).toBe(true)
  })

  it('devolve false na recusa e nao loga o corpo (que pode ter o e-mail)', async () => {
    vi.stubEnv('RESEND_API_KEY', 'chave-de-teste')
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"name":"validation_error","message":"pessoa@exemplo.com invalido"}', { status: 422 })))
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await sendEmail(payload)).toBe(false)
    const escrito = JSON.stringify(log.mock.calls)
    expect(escrito).toContain('validation_error')
    expect(escrito).not.toContain('pessoa@exemplo.com')
  })

  it('devolve false quando a rede falha', async () => {
    vi.stubEnv('RESEND_API_KEY', 'chave-de-teste')
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed') }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await sendEmail(payload)).toBe(false)
  })
})
