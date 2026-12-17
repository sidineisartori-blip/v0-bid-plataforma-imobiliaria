import { describe, expect, it } from 'vitest'
import { enderecoDoBid } from './site-url'

describe('enderecoDoBid', () => {
  it('aceita só endereços do próprio BID', () => {
    expect(enderecoDoBid('v0-bid-plataforma-imobiliaria.vercel.app')).toBe('https://v0-bid-plataforma-imobiliaria.vercel.app')
    expect(enderecoDoBid('bid.app.br')).toBe('https://bid.app.br')
    expect(enderecoDoBid('www.bid.app.br')).toBe('https://www.bid.app.br')
  })
  it('ignora o domínio de um site de corretor (17/12: virou o "production url" da Vercel)', () => {
    expect(enderecoDoBid('www.sartoricorretordeimoveis.com.br')).toBeNull()
    expect(enderecoDoBid('sartoricorretordeimoveis.com.br')).toBeNull()
    expect(enderecoDoBid('bid.app.br.golpe.com')).toBeNull()
    expect(enderecoDoBid(undefined)).toBeNull()
  })
})
