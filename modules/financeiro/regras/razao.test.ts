import { describe, expect, it } from 'vitest'
import {
  CATEGORIAS, CATEGORIAS_MANUAIS, ehCategoria, ehMes, ehMotivoEstorno, fimDoMes, fimDoMesAnterior,
  montarExtrato, podeEstornar, rotuloCategoria, sinal, type ContaSaldo, type LancamentoRazao,
} from './razao'

const conta = (o: Partial<ContaSaldo> = {}): ContaSaldo => ({
  id: 'c1', nome: 'Conta principal', tipo: 'banco', principal: true, ativa: true,
  saldoInicial: 0, saldoInicialEm: '2026-01-01', saldo: 0, ...o,
})
const lanc = (o: Partial<LancamentoRazao>): LancamentoRazao => ({
  id: 'x', tipo: 'entrada', categoria: 'outra_receita', descricao: 'x', valor: 0, realizadoEm: '2026-12-01',
  contaId: 'c1', estornoDe: null, estornadoEm: null, origem: 'manual', ...o,
})

describe('categorias', () => {
  it('amarra categoria ao tipo, como o check do banco', () => {
    expect(ehCategoria('entrada', 'aluguel_recebido')).toBe(true)
    expect(ehCategoria('entrada', 'aluguel_escritorio')).toBe(false)
    expect(ehCategoria('saida', 'repasse_proprietario')).toBe(true)
    expect(ehCategoria('outro', 'outra_receita')).toBe(false)
  })
  it('as manuais sao todas validas para o tipo', () => {
    for (const t of ['entrada', 'saida'] as const) {
      for (const c of CATEGORIAS_MANUAIS[t]) expect(ehCategoria(t, c)).toBe(true)
    }
  })
  it('16 categorias com rotulo', () => {
    expect(CATEGORIAS.entrada.length + CATEGORIAS.saida.length).toBe(16)
    expect(rotuloCategoria('mensalidade_bid')).toBe('Mensalidade BID')
    expect(rotuloCategoria('xyz')).toBe('Outro')
  })
  it('motivo de estorno so da lista', () => {
    expect(ehMotivoEstorno('duplicado')).toBe(true)
    expect(ehMotivoEstorno('qualquer')).toBe(false)
  })
})

describe('datas', () => {
  it('fim do mes e do mes anterior', () => {
    expect(fimDoMesAnterior('2027-03')).toBe('2027-02-28')
    expect(fimDoMesAnterior('2027-01')).toBe('2026-12-31')
    expect(fimDoMes('2028-02')).toBe('2028-02-29')
    expect(ehMes('2026-12')).toBe(true)
    expect(ehMes('2026-13')).toBe(false)
  })
})

describe('extrato', () => {
  it('sinal: entrada soma, saida tira, estorno inverte', () => {
    expect(sinal({ tipo: 'entrada', estornoDe: null })).toBe(1)
    expect(sinal({ tipo: 'saida', estornoDe: null })).toBe(-1)
    expect(sinal({ tipo: 'entrada', estornoDe: 'a' })).toBe(-1)
    expect(podeEstornar({ estornoDe: null, estornadoEm: null, origem: 'manual' })).toBe(true)
    expect(podeEstornar({ estornoDe: 'a', estornadoEm: null, origem: 'manual' })).toBe(false)
    expect(podeEstornar({ estornoDe: null, estornadoEm: null, origem: 'contrato_parcelas' })).toBe(false)
  })

  it('mesmo cenario do teste do banco: 1000 - 310 - estorno 1000 = -310', () => {
    const ls = [
      lanc({ id: 'e1', valor: 1000, realizadoEm: '2026-12-04', estornadoEm: '2026-12-04T10:00:00Z' }),
      lanc({ id: 's1', tipo: 'saida', categoria: 'aluguel_escritorio', valor: 310, realizadoEm: '2026-12-04' }),
      lanc({ id: 'est', valor: 1000, realizadoEm: '2026-12-04', estornoDe: 'e1' }),
    ]
    const e = montarExtrato('2026-12', [conta({ saldo: 0 })], ls, null)
    expect(e.saldoAnterior).toBe(0)
    expect(e.entradas).toBe(1000)
    expect(e.saidas).toBe(1310)
    expect(e.saldoFinal).toBe(-310)
    expect(e.linhas.map((l) => l.saldoCorrente)).toEqual([1000, 690, -310])
    expect(e.linhas[0].estornado).toBe(true)
    expect(e.linhas[2].estorno).toBe(true)
  })

  it('saldo anterior vem das contas; filtra por conta', () => {
    const contas = [conta({ saldo: 500 }), conta({ id: 'c2', nome: 'Caixa', principal: false, saldo: 50 })]
    const ls = [lanc({ id: 'a', valor: 20, contaId: 'c2', realizadoEm: '2026-12-10' }), lanc({ id: 'b', valor: 5, realizadoEm: '2026-11-30' })]
    expect(montarExtrato('2026-12', contas, ls, null).saldoFinal).toBe(570)
    const so = montarExtrato('2026-12', contas, ls, 'c2')
    expect(so.saldoAnterior).toBe(50)
    expect(so.saldoFinal).toBe(70)
    expect(so.linhas).toHaveLength(1)
  })

  it('conta que comeca no mes: saldo inicial vira linha, nao saldo anterior', () => {
    const c = conta({ id: 'c3', saldoInicial: 50, saldoInicialEm: '2026-12-04', saldo: 50 })
    const e = montarExtrato('2026-12', [c], [lanc({ id: 't', valor: 20, contaId: 'c3', realizadoEm: '2026-12-04' })], null)
    expect(e.saldoAnterior).toBe(0)
    expect(e.linhas[0].saldoInicial).toBe(true)
    expect(e.saldoFinal).toBe(70)
    expect(e.entradas).toBe(20)
  })

  it('centavos nao acumulam erro', () => {
    const ls = Array.from({ length: 10 }, (_, i) => lanc({ id: String(i), valor: 0.1 }))
    expect(montarExtrato('2026-12', [conta()], ls, null).saldoFinal).toBe(1)
  })
})
