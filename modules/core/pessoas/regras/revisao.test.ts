import { describe, expect, it } from 'vitest'
import {
  atualizacaoDaPessoa, colunaPessoa, decisaoValida, decisoesPermitidas, lerDadosNovos, lerRegistro, tipoPorDocumento,
} from './revisao'

const ID = '0b4535db-5ffe-4314-a4dc-2daee929ec1c'

describe('decisoes da revisao', () => {
  it('parecidos aceitam so unir ou separar', () => {
    expect(decisoesPermitidas('mesmo_telefone_outro_nome')).toEqual(['mesma_pessoa', 'pessoas_diferentes'])
    expect(decisaoValida('nome_curto_parecido', 'mesma_pessoa')).toBe(true)
    expect(decisaoValida('nome_curto_parecido', 'atualizado')).toBe(false)
  })
  it('dados divergentes aceitam atualizar, manter ou separar', () => {
    expect(decisaoValida('dados_divergentes', 'atualizado')).toBe(true)
    expect(decisaoValida('dados_divergentes', 'mantido')).toBe(true)
    expect(decisaoValida('dados_divergentes', 'separado')).toBe(true)
    expect(decisaoValida('dados_divergentes', 'mesma_pessoa')).toBe(false)
    expect(decisaoValida('dados_divergentes', 42)).toBe(false)
  })
})

describe('lerDadosNovos', () => {
  it('fica so com os 4 campos de texto preenchidos', () => {
    expect(lerDadosNovos({ nome: ' Ana ', telefone: '', email: 3, documento: '123', outro: 'x' }))
      .toEqual({ nome: 'Ana', documento: '123' })
  })
  it('valores invalidos viram objeto vazio', () => {
    expect(lerDadosNovos(null)).toEqual({})
    expect(lerDadosNovos([1])).toEqual({})
    expect(lerDadosNovos('x')).toEqual({})
  })
  it('corta texto longo', () => {
    expect(lerDadosNovos({ nome: 'a'.repeat(300) }).nome).toHaveLength(200)
  })
})

describe('lerRegistro', () => {
  it('aceita pedido e imovel com uuid', () => {
    expect(lerRegistro({ tabela: 'solicitacoes', id: ID })).toEqual({ tabela: 'solicitacoes', id: ID })
    expect(lerRegistro({ tabela: 'imoveis', id: ID })).toEqual({ tabela: 'imoveis', id: ID })
  })
  it('recusa outra tabela ou id invalido', () => {
    expect(lerRegistro({ tabela: 'contratos', id: ID })).toBeNull()
    expect(lerRegistro({ tabela: 'imoveis', id: 'x; drop' })).toBeNull()
    expect(lerRegistro(null)).toBeNull()
  })
  it('coluna da pessoa por tabela', () => {
    expect(colunaPessoa('imoveis')).toBe('proprietario_pessoa_id')
    expect(colunaPessoa('solicitacoes')).toBe('pessoa_id')
  })
})

describe('atualizacao da pessoa', () => {
  it('tipo pelo documento', () => {
    expect(tipoPorDocumento('12.345.678/0001-90')).toBe('PJ')
    expect(tipoPorDocumento('123.456.789-09', 'PJ')).toBe('PF')
    expect(tipoPorDocumento('123', 'PJ')).toBe('PJ')
    expect(tipoPorDocumento(undefined)).toBe('PF')
  })
  it('so grava campos presentes; documento define o tipo', () => {
    expect(atualizacaoDaPessoa({ nome: 'Ana Lima' }, 'PF')).toEqual({ nome: 'Ana Lima' })
    expect(atualizacaoDaPessoa({ email: 'a@b.com', documento: '12345678000190' }, 'PF'))
      .toEqual({ email: 'a@b.com', documento: '12345678000190', tipo: 'PJ' })
  })
})
