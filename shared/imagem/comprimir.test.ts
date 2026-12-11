import { describe, expect, it } from 'vitest'
import { deveComprimir, medidaReduzida } from './comprimir'

describe('compressao de fotos (N-28)', () => {
  it('reduz o lado maior para 1600 mantendo a proporcao', () => {
    expect(medidaReduzida(4000, 3000)).toEqual({ largura: 1600, altura: 1200 })
    expect(medidaReduzida(3000, 4000)).toEqual({ largura: 1200, altura: 1600 })
  })
  it('nunca aumenta imagem pequena', () => {
    expect(medidaReduzida(800, 600)).toEqual({ largura: 800, altura: 600 })
  })
  it('so comprime foto grande', () => {
    expect(deveComprimir('image/jpeg', 3_000_000)).toBe(true)
    expect(deveComprimir('image/jpeg', 200_000)).toBe(false)
    expect(deveComprimir('image/gif', 3_000_000)).toBe(false)
    expect(deveComprimir('application/pdf', 3_000_000)).toBe(false)
  })
})
