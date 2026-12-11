import { describe, expect, it } from 'vitest'
import { ehParceriaReal } from './parceria'

describe('ehParceriaReal (N-15)', () => {
  it('sem parceria nao e parceria', () => {
    expect(ehParceriaReal(null)).toBe(false)
    expect(ehParceriaReal({})).toBe(false)
  })
  it('match interno nao e parceria', () => {
    expect(ehParceriaReal({ id: 'p', corretor_proponente_id: 'A', corretor_receptor_id: 'A', match: { tipo: 'interno' } })).toBe(false)
  })
  it('mesmo corretor nos dois lados nao e parceria, mesmo sem o tipo do match', () => {
    expect(ehParceriaReal({ id: 'p', corretor_proponente_id: 'A', corretor_receptor_id: 'A' })).toBe(false)
  })
  it('corretores diferentes e parceria', () => {
    expect(ehParceriaReal({ id: 'p', corretor_proponente_id: 'A', corretor_receptor_id: 'B', match: { tipo: 'externo' } })).toBe(true)
  })
})
