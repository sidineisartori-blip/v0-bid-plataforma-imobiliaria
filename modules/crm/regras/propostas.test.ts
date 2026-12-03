import { describe, expect, it } from 'vitest'
import { ladoDaContraproposta, montarCadeias, validarNovaProposta, validarResposta, venceEmBreve } from './propostas'
import { destinatariosAviso } from './avisos'

const agora = new Date('2026-12-02T15:00:00Z') // 12h em Sao Paulo

describe('validarNovaProposta', () => {
  const base = { imovel_id: 'i', negociacao_id: 'n', valor: 500000 }
  it('aceita proposta valida', () => {
    expect(validarNovaProposta(base, agora)).toBeNull()
    expect(validarNovaProposta({ ...base, validade: '2026-12-02', forma_pagamento: 'fgts' }, agora)).toBeNull()
  })
  it('exige imovel, vinculo e valor positivo', () => {
    expect(validarNovaProposta({ ...base, imovel_id: null }, agora)).toMatch(/imóvel/)
    expect(validarNovaProposta({ imovel_id: 'i', valor: 1 }, agora)).toMatch(/lead ou/)
    expect(validarNovaProposta({ ...base, valor: 0 }, agora)).toMatch(/valor/)
    expect(validarNovaProposta({ ...base, valor: 10.555 }, agora)).toMatch(/duas casas/)
  })
  it('contraproposta herda imovel e vinculo', () => {
    expect(validarNovaProposta({ proposta_anterior_id: 'p', valor: 1 }, agora)).toBeNull()
  })
  it('recusa validade passada, forma ou autor invalidos', () => {
    expect(validarNovaProposta({ ...base, validade: '2026-12-01' }, agora)).toMatch(/passou/)
    expect(validarNovaProposta({ ...base, validade: '02/12/2026' }, agora)).toMatch(/inválida/)
    expect(validarNovaProposta({ ...base, forma_pagamento: 'cheque' }, agora)).toMatch(/pagamento/)
    expect(validarNovaProposta({ ...base, autor: 'corretor' }, agora)).toMatch(/Autor/)
  })
})

describe('respostas e contraproposta', () => {
  it('alterna o lado', () => {
    expect(ladoDaContraproposta('cliente')).toBe('proprietario')
    expect(ladoDaContraproposta('proprietario')).toBe('cliente')
  })
  it('so responde proposta em aberto; recusa exige motivo', () => {
    expect(validarResposta('aceita', 'recusada', 'x')).toMatch(/respondida/)
    expect(validarResposta('enviada', 'recusada')).toMatch(/motivo/)
    expect(validarResposta('enviada', 'aceita')).toBeNull()
    expect(validarResposta('enviada', 'expirada')).toMatch(/inválida/)
  })
})

describe('montarCadeias', () => {
  it('agrupa proposta e contrapropostas, cadeia mais recente primeiro', () => {
    const lista = [
      { id: 'b', proposta_anterior_id: 'a', created_at: '2026-12-02T10:00:00Z' },
      { id: 'x', proposta_anterior_id: null, created_at: '2026-12-01T09:00:00Z' },
      { id: 'a', proposta_anterior_id: null, created_at: '2026-12-01T10:00:00Z' },
      { id: 'c', proposta_anterior_id: 'b', created_at: '2026-12-02T11:00:00Z' },
    ]
    expect(montarCadeias(lista).map((g) => g.map((p) => p.id))).toEqual([['a', 'b', 'c'], ['x']])
  })
})

describe('venceEmBreve', () => {
  it('so propostas em aberto com validade nos proximos dias', () => {
    expect(venceEmBreve({ status: 'enviada', validade: '2026-12-04' }, 3, agora)).toBe(true)
    expect(venceEmBreve({ status: 'enviada', validade: '2026-12-10' }, 3, agora)).toBe(false)
    expect(venceEmBreve({ status: 'aceita', validade: '2026-12-03' }, 3, agora)).toBe(false)
    expect(venceEmBreve({ status: 'enviada', validade: null }, 3, agora)).toBe(false)
  })
})

describe('destinatariosAviso', () => {
  it('parceiro recebe; quem registrou nao', () => {
    const parceria = { corretor_proponente_id: 'A', corretor_receptor_id: 'B', dados_liberados: true }
    expect(destinatariosAviso({ corretor_id: 'B', created_by: 'B', parceria })).toEqual(['A'])
  })
})
