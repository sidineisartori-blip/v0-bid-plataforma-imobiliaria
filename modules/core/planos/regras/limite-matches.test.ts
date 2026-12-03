import { describe, it, expect } from 'vitest'
import { codigoLimitePlano, bloqueioDoPlano } from './limite-matches'

describe('codigoLimitePlano', () => {
  it('reconhece os dois erros do gatilho', () => {
    expect(codigoLimitePlano('BID_LIMITE_PLANO_IMOVEL')).toBe('BID_LIMITE_PLANO_IMOVEL')
    expect(codigoLimitePlano('erro: BID_LIMITE_PLANO_LEAD')).toBe('BID_LIMITE_PLANO_LEAD')
  })
  it('ignora outros erros', () => {
    expect(codigoLimitePlano('duplicate key')).toBeNull()
    expect(codigoLimitePlano(undefined)).toBeNull()
  })
})

describe('bloqueioDoPlano', () => {
  const base = { status: 'pendente', tipo: 'externo', imovel: { corretor_id: 'A' }, solicitacao: { corretor_id: 'B' } }
  it('dono do imovel e travado pelo limite de leads do imovel', () => {
    const m = { ...base, lead_bloqueado_plano: true }
    expect(bloqueioDoPlano(m, 'A')).toBe('BID_LIMITE_PLANO_IMOVEL')
    expect(bloqueioDoPlano(m, 'B')).toBeNull()
  })
  it('dono do lead e travado pelo limite de tentativas', () => {
    const m = { ...base, tentativas_esgotadas_plano: true }
    expect(bloqueioDoPlano(m, 'B')).toBe('BID_LIMITE_PLANO_LEAD')
    expect(bloqueioDoPlano(m, 'A')).toBeNull()
  })
  it('match interno ou ja resolvido nao trava', () => {
    expect(bloqueioDoPlano({ ...base, tipo: 'interno', lead_bloqueado_plano: true }, 'A')).toBeNull()
    expect(bloqueioDoPlano({ ...base, status: 'aceito', lead_bloqueado_plano: true }, 'A')).toBeNull()
  })
})
