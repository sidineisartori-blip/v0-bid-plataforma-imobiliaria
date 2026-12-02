import { describe, expect, it } from 'vitest'
import { chavesDaPessoa, hashIdentidade } from './identidades'
import { candidatosDaRevisao } from '../servicos/revisao'

describe('identidades HMAC', () => {
  it('mesmo valor e mesmo segredo geram o mesmo hash', () => {
    expect(hashIdentidade('telefone', '47999990000', 's1')).toBe(hashIdentidade('telefone', '47999990000', 's1'))
  })
  it('segredo, tipo ou valor diferente mudam o hash', () => {
    const base = hashIdentidade('telefone', '47999990000', 's1')
    expect(hashIdentidade('telefone', '47999990000', 's2')).not.toBe(base)
    expect(hashIdentidade('documento', '47999990000', 's1')).not.toBe(base)
    expect(hashIdentidade('telefone', '47999990001', 's1')).not.toBe(base)
  })
  it('hash nao contem o valor original', () => {
    const h = hashIdentidade('documento', '12345678909', 's1')
    expect(h).toMatch(/^[0-9a-f]{64}$/)
    expect(h).not.toContain('12345678909')
  })
  it('sem segredo, falha', () => {
    expect(() => hashIdentidade('telefone', '1', '')).toThrow()
  })
  it('gera so as chaves presentes', () => {
    expect(chavesDaPessoa({ documento_norm: null, telefone_norm: null }, 's')).toEqual([])
    expect(chavesDaPessoa({ documento_norm: '123', telefone_norm: null }, 's').map((c) => c.tipo)).toEqual(['documento'])
    expect(chavesDaPessoa({ documento_norm: '123', telefone_norm: '47' }, 's')).toHaveLength(2)
  })
})

describe('candidatos da revisao', () => {
  it('aceita so itens com id', () => {
    expect(candidatosDaRevisao({ candidatos: [{ id: 'a' }, { nome: 'x' }, null] })).toEqual([{ id: 'a' }])
    expect(candidatosDaRevisao({ candidatos: null })).toEqual([])
  })
})
