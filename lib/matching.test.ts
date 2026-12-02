// Fixa o comportamento ATUAL do motor de match (PRD 4.1.1). Mudar a regra
// exige aprovacao do usuario e atualizacao consciente destes testes.
import { describe, expect, it } from 'vitest'
import { calcularMatch, bandaMatch, normalizar, bairrosPedidos, type ImovelMatch, type SolicitacaoMatch } from './matching'

const imovel = (o: Partial<ImovelMatch> = {}): ImovelMatch => ({
  tipo_imovel: 'Casa', cidade: 'Jacarezinho', bairro: 'Centro', tipo_negocio: 'Venda',
  quartos: 3, banheiros: 2, valor: 300000, piscina: false, mobiliado: false, tem_quintal: true, ...o,
})
const pedido = (o: Partial<SolicitacaoMatch> = {}): SolicitacaoMatch => ({
  tipo_imovel: 'Casa', cidade: 'Jacarezinho', bairros_desejados: ['Centro'], tipo_negocio: 'Comprar',
  quartos: 3, banheiros: 2, valor_max: 300000, ...o,
})

describe('calcularMatch', () => {
  it('match perfeito soma 100 (25 preco + 20 quartos + 20 banheiros + 20 bairro + 15 extras)', () => {
    const r = calcularMatch(imovel(), pedido())
    expect(r.score).toBe(100)
    expect(r.detalhe).toEqual({ cidade: true, preco: 25, quartos: 20, banheiros: 20, bairro: 20, extras: 15 })
  })

  it('cidade diferente elimina (score 0)', () => {
    expect(calcularMatch(imovel({ cidade: 'Ourinhos' }), pedido()).score).toBe(0)
  })

  it('cidade compara sem acento e sem caixa', () => {
    expect(calcularMatch(imovel({ cidade: 'JACAREZINHO' }), pedido({ cidade: 'jacarezinho ' })).score).toBe(100)
  })

  it('venda x locacao elimina', () => {
    expect(calcularMatch(imovel(), pedido({ tipo_negocio: 'Alugar' })).score).toBe(0)
  })

  it('categoria diferente elimina (terreno x casa)', () => {
    expect(calcularMatch(imovel({ tipo_imovel: 'Terreno' }), pedido()).score).toBe(0)
  })

  it('tipo "Outro" nao elimina', () => {
    expect(calcularMatch(imovel({ tipo_imovel: 'Terreno' }), pedido({ tipo_imovel: 'Outro' })).score).toBeGreaterThan(0)
  })

  it('preco: faixa -20% a +10% do valor maximo', () => {
    expect(calcularMatch(imovel({ valor: 240000 }), pedido()).detalhe.preco).toBe(25) // -20%
    expect(calcularMatch(imovel({ valor: 330000 }), pedido()).detalhe.preco).toBe(25) // +10%
    expect(calcularMatch(imovel({ valor: 239999 }), pedido()).detalhe.preco).toBe(0)
    expect(calcularMatch(imovel({ valor: 330001 }), pedido()).detalhe.preco).toBe(0)
  })

  it('preco sem valor maximo informado nao pontua', () => {
    expect(calcularMatch(imovel(), pedido({ valor_max: null })).detalhe.preco).toBe(0)
  })

  it('locacao usa o valor do aluguel', () => {
    const r = calcularMatch(imovel({ tipo_negocio: 'Locacao', valor: 999999, valor_aluguel: 1500 }), pedido({ tipo_negocio: 'Alugar', valor_max: 1500 }))
    expect(r.detalhe.preco).toBe(25)
  })

  it('quartos e banheiros: imovel precisa ter pelo menos o pedido', () => {
    expect(calcularMatch(imovel({ quartos: 2 }), pedido({ quartos: 3 })).detalhe.quartos).toBe(0)
    expect(calcularMatch(imovel({ banheiros: 3 }), pedido({ banheiros: 2 })).detalhe.banheiros).toBe(20)
  })

  it('bairro: sem bairro pedido vale para qualquer um; com bairro, precisa coincidir', () => {
    expect(calcularMatch(imovel({ bairro: 'Vila Setti' }), pedido({ bairros_desejados: [] })).detalhe.bairro).toBe(20)
    expect(calcularMatch(imovel({ bairro: 'Vila Setti' }), pedido()).detalhe.bairro).toBe(0)
  })

  it('extras: cada exigencia nao atendida tira 5', () => {
    expect(calcularMatch(imovel(), pedido({ quer_piscina: true })).detalhe.extras).toBe(10)
  })
})

describe('bandaMatch', () => {
  it('faixas do PRD 5.3', () => {
    expect(bandaMatch(100)).toBe('forte')
    expect(bandaMatch(80)).toBe('forte')
    expect(bandaMatch(79)).toBe('medio')
    expect(bandaMatch(51)).toBe('medio')
    expect(bandaMatch(50)).toBe('fraco')
  })
})

describe('auxiliares', () => {
  it('normalizar remove acento, caixa e espacos extras', () => {
    expect(normalizar('  São   PAULO ')).toBe('sao paulo')
  })
  it('bairrosPedidos aceita a lista nova ou o texto antigo separado por virgula', () => {
    expect(bairrosPedidos(pedido({ bairros_desejados: null, bairro_desejado: 'Centro, Vila Setti' }))).toEqual(['centro', 'vila setti'])
  })
})
