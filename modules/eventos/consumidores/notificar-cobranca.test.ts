import { describe, expect, it } from 'vitest'
import { textoDoAviso } from './notificar-cobranca'

describe('textoDoAviso', () => {
  it('vencendo, atrasada e recebido', () => {
    expect(textoDoAviso('cobranca.vencendo', { cliente: 'Ana', valor: 2000, vencimento: '2026-12-10' })?.mensagem)
      .toMatch(/Ana.*2\.000,00.*10\/12\/2026/)
    expect(textoDoAviso('cobranca.atrasada', { cliente: 'Ana', valor: 2000, vencimento: '2026-12-10' })?.titulo).toBe('Aluguel em atraso')
    expect(textoDoAviso('pagamento.recebido', { cliente: 'Ana', valor: 2046.67, data: '2026-12-20' })?.mensagem)
      .toMatch(/2\.046,67.*Ana.*20\/12\/2026/)
  })
  it('repasse feito', () => {
    const t = textoDoAviso('repasse.realizado', { cliente: 'Ana', proprietario: 'Carlos Lima', valor: 1650, data: '2026-12-09' })
    expect(t?.titulo).toBe('Repasse feito')
    expect(t?.mensagem).toMatch(/1\.650,00.*Carlos Lima.*Ana.*09\/12\/2026/)
  })
  it('outro tipo: nada', () => {
    expect(textoDoAviso('match.criado', {})).toBeNull()
  })
  it('parcela de venda recebida', () => {
    expect(textoDoAviso('pagamento.recebido', { cliente: 'Ana', valor: 5000, data: '2026-12-04' }, true)?.titulo).toBe('Parcela recebida')
    expect(textoDoAviso('pagamento.recebido', { cliente: 'Ana', valor: 5000, data: '2026-12-04' })?.titulo).toBe('Aluguel recebido')
  })
})
