import { describe, expect, it } from 'vitest'
import { decidirAposFalha, MAX_TENTATIVAS, textoErro } from './regras'

const t0 = new Date('2026-12-02T12:00:00Z')
const minutosDepois = (d: Date) => (d.getTime() - t0.getTime()) / 60_000

describe('backoff do processador de eventos', () => {
  it('reagenda em 1, 5, 15 e 60 minutos', () => {
    const esperas = [0, 1, 2, 3].map((antes) => {
      const d = decidirAposFalha(antes, t0)
      if (d.status !== 'pendente') throw new Error('deveria reagendar')
      return minutosDepois(d.proximaTentativaEm)
    })
    expect(esperas).toEqual([1, 5, 15, 60])
  })
  it('na 5a falha vira falhou', () => {
    expect(decidirAposFalha(MAX_TENTATIVAS - 1, t0)).toEqual({ status: 'falhou', tentativas: 5 })
    expect(decidirAposFalha(9, t0).status).toBe('falhou')
  })
  it('conta a tentativa', () => {
    expect(decidirAposFalha(0, t0).tentativas).toBe(1)
  })
})

describe('texto de erro', () => {
  it('aceita Error, texto e objeto, e corta em 1000', () => {
    expect(textoErro(new Error('x'))).toBe('x')
    expect(textoErro('y')).toBe('y')
    expect(textoErro({ a: 1 })).toBe('{"a":1}')
    expect(textoErro('z'.repeat(2000))).toHaveLength(1000)
  })
})
