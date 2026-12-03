import { describe, expect, it } from 'vitest'
import {
  autorDosTermos, estadoTermos, proponenteDoMatch, rotuloResponsavel, rotuloRodada, termosIniciais, validarTermos, TERMOS_PADRAO,
} from './contraproposta'

const A = 'aaaaaaaa-0000-0000-0000-000000000001' // corretor do imovel
const B = 'bbbbbbbb-0000-0000-0000-000000000002' // corretor do pedido
const base = { imovel_corretor_id: A, solicitacao_corretor_id: B }

describe('validarTermos', () => {
  it('aceita termos validos e normaliza o responsavel', () => {
    expect(validarTermos({ comissao_split: '60/40', responsavel_atendimento: 'Proponente (eu)', prazo_dias: '60', observacoes: '  ok ' }))
      .toEqual({ termos: { comissao_split: '60/40', responsavel_atendimento: 'Proponente', prazo_dias: 60, observacoes: 'ok' } })
    expect(validarTermos({ comissao_split: '50/50', responsavel_atendimento: 'Receptor (parceiro)', prazo_dias: 30 }))
      .toEqual({ termos: { comissao_split: '50/50', responsavel_atendimento: 'Receptor', prazo_dias: 30, observacoes: null } })
  })
  it('recusa valores fora da lista', () => {
    expect(validarTermos({ comissao_split: '99/1', responsavel_atendimento: 'Ambos', prazo_dias: 30 })).toHaveProperty('erro')
    expect(validarTermos({ comissao_split: '50/50', responsavel_atendimento: 'Outro', prazo_dias: 30 })).toHaveProperty('erro')
    expect(validarTermos({ comissao_split: '50/50', responsavel_atendimento: 'Ambos', prazo_dias: 45 })).toHaveProperty('erro')
    expect(validarTermos({ comissao_split: '50/50', responsavel_atendimento: 'Ambos', prazo_dias: 30, observacoes: 'x'.repeat(501) })).toHaveProperty('erro')
    expect(validarTermos(null)).toHaveProperty('erro')
  })
  it('proposta inicial invalida cai no padrao (o aceite nao falha)', () => {
    expect(termosIniciais({})).toEqual(TERMOS_PADRAO)
  })
})

describe('estado da negociacao', () => {
  it('ninguem aceitou: propor', () => {
    expect(estadoTermos(base, A)).toEqual({ tipo: 'propor' })
  })
  it('match antigo sem termos_por: autor e quem aceitou', () => {
    const m = { ...base, aceite_solicitacao_em: '2026-12-03T10:00:00Z' }
    expect(autorDosTermos(m)).toBe(B)
    expect(estadoTermos(m, B)).toEqual({ tipo: 'aguardando', rodada: 0 })
    expect(estadoTermos(m, A)).toEqual({ tipo: 'responder', rodada: 0, podeContrapropor: true })
  })
  it('rodada 1: quem propos responde e ainda pode contrapropor', () => {
    const m = { ...base, aceite_imovel_em: 'x', aceite_solicitacao_em: 'y', termos_por: B, termos_rodada: 1 }
    expect(estadoTermos(m, A)).toEqual({ tipo: 'responder', rodada: 1, podeContrapropor: true })
    expect(estadoTermos(m, B)).toEqual({ tipo: 'aguardando', rodada: 1 })
  })
  it('rodada 2: so aceitar ou recusar', () => {
    const m = { ...base, aceite_imovel_em: 'x', aceite_solicitacao_em: 'y', termos_por: A, termos_rodada: 2 }
    expect(estadoTermos(m, B)).toEqual({ tipo: 'responder', rodada: 2, podeContrapropor: false })
  })
})

describe('proponente da parceria', () => {
  it('e o autor da rodada 0, mesmo depois das contrapropostas', () => {
    const m = {
      ...base, aceite_imovel_em: '2026-12-03T12:00:00Z', aceite_solicitacao_em: '2026-12-03T10:00:00Z',
      termos_historico: [{ rodada: 0, acao: 'proposta', por: B, em: 'x' }, { rodada: 1, acao: 'contraproposta', por: A, em: 'y' }],
    }
    expect(proponenteDoMatch(m)).toBe(B)
  })
  it('sem historico: quem aceitou primeiro', () => {
    expect(proponenteDoMatch({ ...base, aceite_imovel_em: '2026-12-03T12:00:00Z', aceite_solicitacao_em: '2026-12-03T10:00:00Z' })).toBe(B)
    expect(proponenteDoMatch({ ...base, aceite_imovel_em: '2026-12-03T09:00:00Z' })).toBe(A)
    expect(proponenteDoMatch(base)).toBeNull()
  })
})

describe('rotulos', () => {
  it('rodada e responsavel', () => {
    expect(rotuloRodada(0)).toBe('Proposta inicial')
    expect(rotuloRodada(2)).toBe('Contraproposta 2 de 2')
    expect(rotuloResponsavel('Proponente (eu)', 'Ana', 'Bia')).toBe('Proponente (Ana)')
    expect(rotuloResponsavel('Receptor', 'Ana', 'Bia')).toBe('Receptor (Bia)')
    expect(rotuloResponsavel('Ambos', 'Ana', 'Bia')).toBe('Ambos')
  })
})
