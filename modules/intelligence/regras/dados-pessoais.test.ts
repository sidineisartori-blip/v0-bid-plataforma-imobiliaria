import { describe, expect, it } from 'vitest'
import { limparDadosPessoais, temDadoPessoal } from './dados-pessoais'

describe('limparDadosPessoais', () => {
  it('troca telefones em varios formatos', () => {
    for (const tel of ['(47) 99999-8888', '+55 47 9 9999 8888', '47 3333-4444', '4733334444']) {
      const t = limparDadosPessoais(`ligar ${tel} amanha`)
      expect(t).toBe('ligar [telefone] amanha')
      expect(temDadoPessoal(t)).toBe(false)
    }
  })
  it('11 digitos soltos (CPF ou celular) somem do mesmo jeito', () => {
    const t = limparDadosPessoais('numero 47999998888 fim')
    expect(t).toBe('numero [documento] fim')
    expect(temDadoPessoal(t)).toBe(false)
  })
  it('troca e-mail, CPF e CNPJ', () => {
    expect(limparDadosPessoais('mail joao.silva+x@gmail.com.br ok')).toBe('mail [e-mail] ok')
    expect(limparDadosPessoais('cpf 123.456.789-09 e 12345678909')).toBe('cpf [documento] e [documento]')
    expect(limparDadosPessoais('cnpj 12.345.678/0001-90')).toBe('cnpj [documento]')
  })
  it('troca nome completo e partes por "o cliente", sem tocar conectivos', () => {
    const t = limparDadosPessoais('Maria da Silva quer visitar. Maria prefere sabado. Silva tambem.', ['Maria da Silva'])
    expect(t).toBe('o cliente quer visitar. o cliente prefere sabado. o cliente tambem.')
    expect(limparDadosPessoais('casa de esquina', ['Ana de Souza'])).toBe('casa de esquina')
  })
  it('ignora maiusculas e acentos no nome, mas nao pedacos de palavras', () => {
    expect(limparDadosPessoais('JOÃO visitou', ['João Pereira'])).toBe('o cliente visitou')
    expect(limparDadosPessoais('Anastácia mora perto', ['Ana Lima'])).toBe('Anastácia mora perto')
  })
  it('nao mexe em preco, area, quartos nem CEP', () => {
    const t = 'Casa R$ 450.000, 120 m², 3 quartos, condominio R$ 1.250,00, CEP 89250-000, ano 2019'
    expect(limparDadosPessoais(t)).toBe(t)
    expect(temDadoPessoal(t)).toBe(false)
  })
  it('aceita nomes vazios ou nulos', () => {
    expect(limparDadosPessoais('texto', [null, undefined, '', ' '])).toBe('texto')
  })
})
