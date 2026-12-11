import { describe, expect, it } from 'vitest'
import { simularAcordo } from './acordo'

const cfg = { multaPct: 2, jurosMesPct: 1 }

describe('prévia do acordo (igual ao banco)', () => {
  it('1.000 atrasado 20 dias, perdoando juros, 3x: 1.020 em 340', () => {
    const p = simularAcordo([{ valor: 1000, vencimento: '2026-11-21' }], cfg, { encargos: 'perdoar_juros', parcelas: 3, primeiraEm: 7 }, '2026-12-11')
    expect(p).toMatchObject({ aluguel: 1000, multa: 20, juros: 6.67, encargos: 20, perdoado: 6.67, total: 1020 })
    expect(p.parcelas.map((x) => x.valor)).toEqual([340, 340, 340])
    expect(p.parcelas.map((x) => x.vencimento)).toEqual(['2026-12-18', '2027-01-18', '2027-02-18'])
  })

  it('cobrando tudo, a última parcela leva os centavos (teste do banco: 1.026,67)', () => {
    const p = simularAcordo([{ valor: 1000, vencimento: '2026-11-21' }], cfg, { encargos: 'tudo', parcelas: 3, primeiraEm: 3 }, '2026-12-11')
    expect(p.total).toBe(1026.67)
    expect(p.parcelas.map((x) => x.valor)).toEqual([342.22, 342.22, 342.23])
  })

  it('perdoando multa e juros, só o aluguel; soma várias atrasadas', () => {
    const p = simularAcordo([{ valor: 1500, vencimento: '2026-10-10' }, { valor: 1500, vencimento: '2026-11-10' }], cfg,
      { encargos: 'perdoar_multa_juros', parcelas: 1, primeiraEm: 15 }, '2026-12-11')
    expect(p.total).toBe(3000)
    expect(p.perdoado).toBe(r(60 + 1500 * 0.01 / 30 * 62 + 1500 * 0.01 / 30 * 31))
  })

  it('31 de janeiro + 1 mês vira o último dia de fevereiro', () => {
    const p = simularAcordo([{ valor: 100, vencimento: '2027-01-01' }], cfg, { encargos: 'tudo', parcelas: 2, primeiraEm: 3 }, '2027-01-28')
    expect(p.parcelas.map((x) => x.vencimento)).toEqual(['2027-01-31', '2027-02-28'])
  })
})

function r(n: number) { return Math.round(n * 100) / 100 }
