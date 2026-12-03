import { describe, expect, it } from 'vitest'
import { rotaDaNotificacao } from './rota'

describe('rotaDaNotificacao', () => {
  it('usa a coluna rota', () => {
    expect(rotaDaNotificacao({ rota: '/matches', metadata: { redirect: '/solicitacoes' } })).toBe('/matches')
  })
  it('cai para metadata.redirect quando rota esta vazia', () => {
    expect(rotaDaNotificacao({ rota: null, metadata: { redirect: '/credenciamento' } })).toBe('/credenciamento')
    expect(rotaDaNotificacao({ rota: '', metadata: { redirect: '/matches' } })).toBe('/matches')
  })
  it('recusa link externo ou invalido', () => {
    expect(rotaDaNotificacao({ rota: 'https://exemplo.com' })).toBeNull()
    expect(rotaDaNotificacao({ rota: '//exemplo.com' })).toBeNull()
    expect(rotaDaNotificacao({ metadata: { redirect: 42 } })).toBeNull()
    expect(rotaDaNotificacao({})).toBeNull()
  })
})
