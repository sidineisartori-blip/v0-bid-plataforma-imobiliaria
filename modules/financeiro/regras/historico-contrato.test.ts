import { describe, expect, it } from 'vitest'
import { montarNota, rotuloOrigem, validarNota, TAMANHO_MAXIMO_NOTA } from './historico-contrato'

describe('histórico do contrato', () => {
  it('monta nota rápida com complemento', () => {
    expect(montarNota('Visita ao imóvel', '  trocar   chuveiro ')).toBe('Visita ao imóvel — trocar chuveiro')
    expect(montarNota('Proprietário avisado', '')).toBe('Proprietário avisado')
    expect(montarNota(null, 'texto livre')).toBe('texto livre')
    expect(montarNota(null, '   ')).toBe('')
  })
  it('valida', () => {
    expect(validarNota('')).toMatch(/nota rápida/)
    expect(validarNota('ok')).toBeNull()
    expect(validarNota('a'.repeat(TAMANHO_MAXIMO_NOTA + 1))).toMatch(/até/)
  })
  it('rótulo da origem', () => {
    expect(rotuloOrigem('superlogica')).toMatch(/Superlógica/)
    expect(rotuloOrigem('manual')).toBe('BID')
  })
})
