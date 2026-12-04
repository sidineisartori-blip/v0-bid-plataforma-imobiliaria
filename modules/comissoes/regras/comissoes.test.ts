import { describe, expect, it } from 'vitest'
import { acentuar } from '@/modules/core/equipe/regras/equipe'
import { MODELOS, acoesPermitidas, ehAcao, ehModelo, lerPercentual, lerValor, textoPendencia, validarDivisao } from './comissoes'

describe('comissoes', () => {
  it('modelos prontos somam 100 e batem com o banco', () => {
    for (const m of MODELOS) expect(validarDivisao(m.divisao)).toBeNull()
    expect(MODELOS[0].chave).toBe('corretor_100')
  })

  it('divisao personalizada precisa somar 100 com vendedor', () => {
    expect(validarDivisao({ captador: 20, vendedor: 50, imobiliaria: 30 })).toBeNull()
    expect(validarDivisao({ captador: 20, vendedor: 50, imobiliaria: 20 })).toMatch(/somam 90%/)
    expect(validarDivisao({ captador: 50, vendedor: 0, imobiliaria: 50 })).toMatch(/vendedor/)
    expect(validarDivisao({ captador: -1, vendedor: 101 })).toMatch(/entre 0 e 100/)
  })

  it('le valores no formato brasileiro', () => {
    expect(lerValor('300.000')).toBe(300000)
    expect(lerValor('R$ 1.234,50')).toBe(1234.5)
    expect(lerValor('550000')).toBe(550000)
    expect(lerValor('1234.5')).toBe(1234.5)
    expect(lerValor('')).toBeNull()
    expect(lerValor('0')).toBeNull()
    expect(lerValor('abc')).toBeNull()
  })

  it('le percentuais', () => {
    expect(lerPercentual('6')).toBe(6)
    expect(lerPercentual('6,5%')).toBe(6.5)
    expect(lerPercentual('0')).toBeNull()
    expect(lerPercentual('101')).toBeNull()
  })

  it('acoes por status e papel', () => {
    expect(acoesPermitidas('prevista', null, false)).toEqual([])
    expect(acoesPermitidas('prevista', 'valor', true)).toEqual(['cancelar'])
    expect(acoesPermitidas('prevista', null, true)).toEqual(['conferir', 'cancelar'])
    expect(acoesPermitidas('conferida', null, true)).toEqual(['reabrir', 'cancelar'])
    expect(acoesPermitidas('conferida', null, true, true)).toEqual(['pagar', 'reabrir', 'cancelar'])
    expect(acoesPermitidas('paga', null, true, true)).toEqual(['desfazer'])
    expect(ehAcao('desfazer')).toBe(true)
    expect(acoesPermitidas('paga', null, true)).toEqual([])
  })

  it('pendencia e guardas de entrada', () => {
    expect(textoPendencia('valor')).toMatch(/valor/)
    expect(textoPendencia(null)).toBeNull()
    expect(ehModelo('corretor_50')).toBe(true)
    expect(ehModelo('x')).toBe(false)
    expect(ehAcao('pagar')).toBe(true)
    expect(ehAcao('apagar')).toBe(false)
  })

  it('mensagens do banco voltam acentuadas', () => {
    expect(acentuar('So comissao conferida pode ser reaberta.')).toBe('Só comissão conferida pode ser reaberta.')
    expect(acentuar('O imovel nao tem valor no anuncio: digite o valor.')).toBe('O imóvel não tem valor no anúncio: digite o valor.')
  })
})
