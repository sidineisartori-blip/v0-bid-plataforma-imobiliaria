import { describe, expect, it } from 'vitest'
import { custoUsd, tokensEntrada } from './custo'

describe('custoUsd', () => {
  it('Opus 5.5: entrada 4 e saida 20 por milhao', () => {
    expect(custoUsd('claude-opus-5-5', { input_tokens: 1500, output_tokens: 2500 })).toBe(0.056)
  })
  it('cache: escrita 1,25x e leitura barata', () => {
    expect(custoUsd('claude-opus-5-5', { cache_creation_input_tokens: 1_000_000 })).toBe(5)
    expect(custoUsd('claude-opus-5-5', { cache_read_input_tokens: 1_000_000 })).toBe(0.2)
  })
  it('modelo desconhecido usa o mais caro', () => {
    expect(custoUsd('modelo-novo', { input_tokens: 1_000_000 })).toBe(5)
  })
  it('valores ausentes, nulos ou negativos valem zero', () => {
    expect(custoUsd('claude-opus-5-5', {})).toBe(0)
    expect(custoUsd('claude-opus-5-5', { input_tokens: null, output_tokens: -5 })).toBe(0)
  })
  it('soma tokens de entrada com cache', () => {
    expect(tokensEntrada({ input_tokens: 10, cache_read_input_tokens: 5, cache_creation_input_tokens: 2 })).toBe(17)
  })
})
