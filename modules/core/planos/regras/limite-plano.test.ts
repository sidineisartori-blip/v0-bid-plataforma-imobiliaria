import { describe, it, expect } from 'vitest'
import { codigoLimitePlano, bloqueioDoPlano, mensagemLimitePlano, linhasDeLimite, lerLimite } from './limite-plano'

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

describe('limite de cadastro (0018)', () => {
  it('nao confunde IMOVEIS com IMOVEL', () => {
    expect(codigoLimitePlano('BID_LIMITE_PLANO_IMOVEIS')).toBe('BID_LIMITE_PLANO_IMOVEIS')
    expect(codigoLimitePlano('BID_LIMITE_PLANO_PEDIDOS')).toBe('BID_LIMITE_PLANO_PEDIDOS')
    expect(mensagemLimitePlano('BID_LIMITE_PLANO_PEDIDOS')).toMatch(/pedidos ativos/)
    expect(mensagemLimitePlano('outro erro')).toBeNull()
  })
  it('monta as linhas do plano a partir da tabela', () => {
    expect(linhasDeLimite({ limite_imoveis: 2, limite_solicitacoes: 1, limite_leads_por_imovel: 2, limite_parcerias_por_lead: 1 }))
      .toEqual(['2 imóveis ativos', '1 solicitação ativa', 'Até 2 leads de parceria por imóvel', 'Cada lead tenta parceria com 1 imóvel'])
    expect(linhasDeLimite({ limite_imoveis: -1, limite_solicitacoes: -1, limite_leads_por_imovel: -1, limite_parcerias_por_lead: -1 }))
      .toEqual(['Imóveis ilimitados', 'Solicitações ilimitadas', 'Leads e parcerias sem limite'])
  })
})

describe('lerLimite', () => {
  it('aceita inteiros >= -1 e recusa o resto', () => {
    expect(lerLimite('2')).toBe(2)
    expect(lerLimite(-1)).toBe(-1)
    expect(lerLimite(0)).toBe(0)
    expect(lerLimite('-2')).toBeNull()
    expect(lerLimite('1.5')).toBeNull()
    expect(lerLimite('')).toBeNull()
    expect(lerLimite('abc')).toBeNull()
  })
})
