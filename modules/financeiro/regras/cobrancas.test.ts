import { describe, expect, it } from 'vitest'
import {
  ehFormaRecebimento, ehMotivoIsencao, mensagemLembrete, primeiroVencimentoPadrao, resumoCobrancas, rotuloIsencao, valorDoDia,
  type CobrancaTela,
} from './cobrancas'

const base: CobrancaTela = {
  id: 'c1', contratoId: 'k1', competencia: '2026-12-01', vencimento: '2026-12-10', valor: 2000, status: 'aberto',
  dataPagamento: null, valorPago: null, multa: 0, juros: 0, desconto: 0, forma: null, isencaoMotivo: null,
  cliente: 'Maria Souza', whatsapp: '47999990000', imovel: 'Apto Centro', multaPct: 2, jurosMesPct: 1, portalToken: 't',
}

describe('valorDoDia (igual ao banco: 0031 cobranca_receber)', () => {
  it('em dia: sem encargos', () => {
    expect(valorDoDia(base, '2026-12-10')).toEqual({ dias: 0, multa: 0, juros: 0, total: 2000 })
  })
  it('10 dias de atraso: multa 2% e juros 1% a.m. pro rata', () => {
    expect(valorDoDia(base, '2026-12-20')).toEqual({ dias: 10, multa: 40, juros: 6.67, total: 2046.67 })
  })
  it('usa os percentuais do contrato', () => {
    expect(valorDoDia({ ...base, multaPct: 10, jurosMesPct: 0 }, '2026-12-11').total).toBe(2200)
  })
})

describe('escolhas em botoes', () => {
  it('aceita so formas e motivos conhecidos', () => {
    expect(ehFormaRecebimento('pix')).toBe(true)
    expect(ehFormaRecebimento('cheque')).toBe(false)
    expect(ehMotivoIsencao('pago_fora')).toBe(true)
    expect(ehMotivoIsencao('contrato_encerrado')).toBe(false) // so o sistema usa
    expect(rotuloIsencao('contrato_encerrado')).toBe('Contrato encerrado')
  })
})

describe('resumoCobrancas', () => {
  it('soma recebido pelo valor pago e em aberto pelo aluguel', () => {
    const r = resumoCobrancas([
      { ...base, status: 'pago', valorPago: 2046.67 },
      { ...base, id: 'c2', status: 'atrasado' },
      { ...base, id: 'c3', status: 'aberto' },
      { ...base, id: 'c4', status: 'isento' },
    ])
    expect(r).toEqual({ recebido: 2046.67, qtdRecebidas: 1, aReceber: 4000, qtdAReceber: 2, atrasado: 2000, qtdAtrasadas: 1 })
  })
})

describe('mensagemLembrete', () => {
  it('antes do vencimento: lembrete com valor e data', () => {
    const m = mensagemLembrete(base, '2026-12-07', 'https://x/portal/inquilino/t')
    expect(m).toContain('Olá, Maria!')
    expect(m).toContain('vence em 10/12/2026')
    expect(m).toContain('https://x/portal/inquilino/t')
  })
  it('em atraso: valor do dia com encargos', () => {
    const m = mensagemLembrete({ ...base, status: 'atrasado' }, '2026-12-20', null)
    expect(m).toContain('venceu em 10/12/2026')
    expect(m).toMatch(/R\$\s2\.046,67/)
    expect(m).not.toContain('portal')
  })
})

describe('primeiroVencimentoPadrao (igual ao banco)', () => {
  it('mes seguinte ao inicio, no dia de vencimento', () => {
    expect(primeiroVencimentoPadrao('2026-12-15', 5)).toBe('2027-01-05')
    expect(primeiroVencimentoPadrao('2027-01-20', 31)).toBe('2027-02-28')
    expect(primeiroVencimentoPadrao('2028-01-20', 31)).toBe('2028-02-29')
  })
  it('sem inicio ou dia: nada', () => {
    expect(primeiroVencimentoPadrao(null, 5)).toBeNull()
    expect(primeiroVencimentoPadrao('2026-12-15', 0)).toBeNull()
  })
})
