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
  it('outro tipo: nada', () => {
    expect(textoDoAviso('match.criado', {})).toBeNull()
  })
})
