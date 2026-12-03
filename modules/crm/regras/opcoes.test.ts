import { describe, expect, it } from 'vitest'
import { CONDICOES_PROPOSTA, MOTIVOS_RECUSA_PROPOSTA, juntarEscolhas, motivoEscolhido, separarEscolhas } from './opcoes'

describe('juntarEscolhas', () => {
  it('junta na ordem da lista, ignora o que nao e opcao e soma o detalhe', () => {
    expect(juntarEscolhas(CONDICOES_PROPOSTA, ['Aceita permuta', 'Uso de FGTS', 'inventada'])).toBe('Uso de FGTS; Aceita permuta')
    expect(juntarEscolhas(CONDICOES_PROPOSTA, ['Uso de FGTS'], '  entrada 20% ')).toBe('Uso de FGTS; entrada 20%')
  })
  it('nada marcado e sem detalhe: null', () => {
    expect(juntarEscolhas(CONDICOES_PROPOSTA, [], ' ')).toBeNull()
  })
})

describe('motivoEscolhido', () => {
  it('opcao da lista, com ou sem detalhe', () => {
    expect(motivoEscolhido(MOTIVOS_RECUSA_PROPOSTA, 'Valor abaixo do esperado')).toBe('Valor abaixo do esperado')
    expect(motivoEscolhido(MOTIVOS_RECUSA_PROPOSTA, 'Valor abaixo do esperado', 'pediu 10% menos')).toBe('Valor abaixo do esperado: pediu 10% menos')
  })
  it('"Outro" nao exige detalhe', () => {
    expect(motivoEscolhido(MOTIVOS_RECUSA_PROPOSTA, 'Outro')).toBe('Outro')
    expect(motivoEscolhido(MOTIVOS_RECUSA_PROPOSTA, 'Outro', 'x')).toBe('Outro: x')
  })
  it('sem escolha ou escolha estranha: null', () => {
    expect(motivoEscolhido(MOTIVOS_RECUSA_PROPOSTA, null)).toBeNull()
    expect(motivoEscolhido(MOTIVOS_RECUSA_PROPOSTA, 'qualquer')).toBeNull()
  })
})

describe('separarEscolhas', () => {
  it('reabre texto gravado: opcoes marcadas e o resto como detalhe', () => {
    expect(separarEscolhas(CONDICOES_PROPOSTA, 'Uso de FGTS; entrada 20%')).toEqual({ marcadas: ['Uso de FGTS'], detalhe: 'entrada 20%' })
    expect(separarEscolhas(CONDICOES_PROPOSTA, null)).toEqual({ marcadas: [], detalhe: '' })
  })
})
