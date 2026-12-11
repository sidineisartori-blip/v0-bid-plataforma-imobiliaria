import { describe, expect, it } from 'vitest'
import { inicioDaJanela, ipDaRequisicao, loginBloqueado } from './admin-tentativas'

describe('limite de tentativas do login admin', () => {
  it('libera ate 4 falhas e bloqueia a partir de 5 (e-mail ou IP)', () => {
    expect(loginBloqueado(4, 4)).toBe(false)
    expect(loginBloqueado(5, 0)).toBe(true)
    expect(loginBloqueado(0, 5)).toBe(true)
  })

  it('janela de 15 minutos', () => {
    const agora = new Date('2026-12-11T12:00:00Z')
    expect(inicioDaJanela(agora)).toBe('2026-12-11T11:45:00.000Z')
  })

  it('pega o primeiro IP do x-forwarded-for', () => {
    expect(ipDaRequisicao('200.1.2.3, 10.0.0.1')).toBe('200.1.2.3')
    expect(ipDaRequisicao(null)).toBe('')
  })
})
