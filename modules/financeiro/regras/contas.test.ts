import { describe, expect, it } from 'vitest'
import {
  dataDoVencimento, estaAtrasado, listaDeContas, origemDoPrevisto, proximoDia, resumoContas, rotuloParcelaVenda,
  type ContaPrevista, type ParcelaVendaTela,
} from './contas'

const prev = (o: Partial<ContaPrevista>): ContaPrevista => ({
  id: 'x', tipo: 'saida', categoria: 'aluguel_escritorio', descricao: 'Aluguel da sala', valor: 1500,
  vencimento: '2026-12-10', origem: 'manual', grupoId: null, ...o,
})
const parc = (o: Partial<ParcelaVendaTela>): ParcelaVendaTela => ({
  id: 'p', contratoId: 'c', cliente: 'Ana', rotulo: 'Parcela 1/10', valor: 5000, vencimento: '2026-12-15', ...o,
})

describe('a pagar e receber', () => {
  it('origem do previsto: manual age aqui, o resto na tela de origem', () => {
    expect(origemDoPrevisto('manual')).toBeNull()
    expect(origemDoPrevisto(null)).toBeNull()
    expect(origemDoPrevisto('contrato_parcelas')?.aba).toBe('Cobranças')
    expect(origemDoPrevisto('contrato_parcelas_taxa')?.aba).toBe('Cobranças')
    expect(origemDoPrevisto('repasses')?.aba).toBe('Repasses')
    expect(origemDoPrevisto('despesas_proprietario')?.rotulo).toMatch(/Despesa/)
  })

  it('proximo dia 5/10 a partir de hoje', () => {
    expect(proximoDia(5, '2026-12-04')).toBe('2026-12-05')
    expect(proximoDia(5, '2026-12-05')).toBe('2026-12-05')
    expect(proximoDia(5, '2026-12-06')).toBe('2027-01-05')
    expect(proximoDia(10, '2026-03-12')).toBe('2026-04-10')
    expect(dataDoVencimento('Hoje', '2026-12-04', '')).toBe('2026-12-04')
    expect(dataDoVencimento('Dia 10', '2026-12-04', '')).toBe('2026-12-10')
    expect(dataDoVencimento('Escolher', '2026-12-04', '2027-02-01')).toBe('2027-02-01')
  })

  it('resumo: a receber, a pagar e atrasados', () => {
    const r = resumoContas(
      [prev({ valor: 1500 }), prev({ tipo: 'entrada', valor: 200, vencimento: '2026-12-01' })],
      [parc({ valor: 5000 })],
      '2026-12-04',
    )
    expect(r).toEqual({ aReceber: 5200, aPagar: 1500, atrasados: 200, qtdAtrasados: 1 })
    expect(estaAtrasado('2026-12-03', '2026-12-04')).toBe(true)
    expect(estaAtrasado('2026-12-04', '2026-12-04')).toBe(false)
  })

  it('lista unica por vencimento e rotulo das parcelas', () => {
    const l = listaDeContas([prev({ vencimento: '2026-12-20' })], [parc({ vencimento: '2026-12-01' })])
    expect(l.map((i) => i.tipo)).toEqual(['parcela', 'previsto'])
    expect(rotuloParcelaVenda('entrada', null, null)).toBe('Entrada')
    expect(rotuloParcelaVenda('balao', 2, 3)).toBe('Parcela intermediária')
    expect(rotuloParcelaVenda('venda_parcela', 3, 10)).toBe('Parcela 3/10')
  })
})
