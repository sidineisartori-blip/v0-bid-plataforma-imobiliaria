import { describe, expect, it } from 'vitest'
import { diasDoPeriodo, lerComparaveis, lerDemanda, lerPrevisao, posicaoDoValor, resumirPrevisao } from './mercado'

describe('lerComparaveis', () => {
  it('le os agregados com 5+', () => {
    const c = lerComparaveis({ nivel: 'cidade', quantidade: 25, mediana: '500000', q1: '380000', q3: '650000', m2_mediana: '2500', m2_quantidade: 24 })
    expect(c).toMatchObject({ nivel: 'cidade', quantidade: 25, mediana: 500000, q1: 380000, q3: 650000, m2Mediana: 2500 })
  })
  it('com menos de 5 nunca mostra valor, mesmo que viesse', () => {
    const c = lerComparaveis({ nivel: 'bairro', quantidade: 4, mediana: 1, q1: 1, q3: 1, m2_mediana: 1, m2_quantidade: 4 })
    expect(c.mediana).toBeNull(); expect(c.q1).toBeNull(); expect(c.q3).toBeNull(); expect(c.m2Mediana).toBeNull()
    expect(c.quantidade).toBe(4)
  })
  it('valor por m2 so com 5+ imoveis com area', () => {
    expect(lerComparaveis({ quantidade: 8, mediana: 1, q1: 1, q3: 1, m2_mediana: 9, m2_quantidade: 3 }).m2Mediana).toBeNull()
  })
  it('nivel desconhecido vira cidade; vazio vira 0', () => {
    expect(lerComparaveis(null)).toMatchObject({ nivel: 'cidade', quantidade: 0, mediana: null })
  })
})

describe('lerDemanda', () => {
  it('com menos de 5 pedidos com valor so mostra quantidades', () => {
    const d = lerDemanda({ pedidos: 12, com_valor: 3, valor_max_mediana: 9, cabem_no_valor: 2 })
    expect(d).toMatchObject({ pedidos: 12, comValor: 3, valorMaxMediana: null, cabemNoValor: null })
  })
  it('le a faixa com 5+', () => {
    expect(lerDemanda({ pedidos: 9, com_valor: 6, valor_max_mediana: '2000', valor_max_q1: 1500, valor_max_q3: 2500, cabem_no_valor: 4 }))
      .toMatchObject({ valorMaxMediana: 2000, valorMaxQ1: 1500, valorMaxQ3: 2500, cabemNoValor: 4 })
  })
})

describe('posicaoDoValor', () => {
  const c = lerComparaveis({ quantidade: 10, mediana: 500, q1: 400, q3: 600 })
  it('abaixo, na faixa, acima', () => {
    expect(posicaoDoValor(399, c)).toBe('abaixo')
    expect(posicaoDoValor(400, c)).toBe('na_faixa')
    expect(posicaoDoValor(600, c)).toBe('na_faixa')
    expect(posicaoDoValor(601, c)).toBe('acima')
  })
  it('sem valor ou sem faixa: nada', () => {
    expect(posicaoDoValor(0, c)).toBeNull()
    expect(posicaoDoValor(500, lerComparaveis({ quantidade: 3 }))).toBeNull()
  })
})

describe('previsao', () => {
  it('periodos', () => {
    expect(diasDoPeriodo('30 dias')).toBe(30); expect(diasDoPeriodo('60 dias')).toBe(60); expect(diasDoPeriodo('x')).toBe(90)
  })
  it('resume saldo de hoje, totais, menor saldo e primeira semana negativa', () => {
    // saldo hoje 1000; semana 0 (atrasadas) +200 -0; semana 1 -1500; semana 2 +600
    const s = lerPrevisao([
      { semana: 2, inicio: '2026-12-17', fim: '2026-12-23', entradas: 600, saidas: 0, saldo_projetado: 300 },
      { semana: 0, inicio: null, fim: '2026-12-09', entradas: 200, saidas: 0, saldo_projetado: 1200 },
      { semana: 1, inicio: '2026-12-10', fim: '2026-12-16', entradas: 0, saidas: 1500, saldo_projetado: -300 },
    ])
    expect(s.map((x) => x.semana)).toEqual([0, 1, 2])
    const r = resumirPrevisao(s)!
    expect(r.saldoHoje).toBe(1000)
    expect(r.entradas).toBe(800); expect(r.saidas).toBe(1500)
    expect(r.saldoFinal).toBe(300)
    expect(r.menorSaldo).toBe(-300)
    expect(r.primeiraNegativa?.semana).toBe(1)
    expect(r.atrasadas).toEqual({ entradas: 200, saidas: 0 })
  })
  it('sem linhas: null', () => {
    expect(resumirPrevisao([])).toBeNull()
  })
})
