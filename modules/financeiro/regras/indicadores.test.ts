import { describe, expect, it } from 'vitest'
import { intervaloDoMes, somarComissaoPendente, somarEntradas } from './indicadores'

describe('indicadores do topo do ERP (N-18)', () => {
  it('intervalo do mes, inclusive dezembro', () => {
    expect(intervaloDoMes('2026-12-11')).toEqual({ inicio: '2026-12-01', fim: '2027-01-01' })
    expect(intervaloDoMes('2027-02-28')).toEqual({ inicio: '2027-02-01', fim: '2027-03-01' })
  })
  it('soma entradas tolerando texto e nulo', () => {
    expect(somarEntradas([{ valor: 1350 }, { valor: '150' }, { valor: null }])).toBe(1500)
  })
  it('comissao pendente = prevista + conferida', () => {
    expect(somarComissaoPendente([
      { status: 'prevista', valor_lado: 7200 },
      { status: 'conferida', valor_lado: '7200' },
      { status: 'paga', valor_lado: 1000 },
      { status: 'cancelada', valor_lado: 500 },
    ])).toBe(14400)
  })
})
