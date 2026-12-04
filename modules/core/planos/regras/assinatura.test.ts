import { describe, expect, it } from 'vitest'
import { ASSINATURA, formatarMensalidade, planoDaAssinatura } from './assinatura'

describe('assinatura unica', () => {
  it('valor da mensalidade e R$ 487,00', () => {
    expect(ASSINATURA.valor).toBe(487)
    expect(formatarMensalidade().replace(/\s/g, ' ')).toBe('R$ 487,00')
  })
  it('qualquer pedido de plano vira o plano unico', () => {
    expect(planoDaAssinatura('premium')).toBe('bid')
    expect(planoDaAssinatura(undefined)).toBe('bid')
  })
})
