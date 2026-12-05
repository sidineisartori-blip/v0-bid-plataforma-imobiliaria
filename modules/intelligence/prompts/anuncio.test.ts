import { describe, expect, it } from 'vitest'
import { limparDadosPessoais, temDadoPessoal } from '../regras/dados-pessoais'
import { FORMATO_ANUNCIO, TextosAnuncio, mensagemAnuncio, nomesDoImovel, promptAnuncio, tirarEndereco, type ImovelAnuncio } from './anuncio'

const imovel: ImovelAnuncio = {
  titulo: 'Casa no Centro', tipo_negocio: 'Venda', tipo_imovel: 'Casa', bairro: 'Centro', cidade: 'Jaraguá do Sul',
  valor: 450000, quartos: 3, banheiros: 2, vagas: 2, area_total: 120, aceita_animal: true, tem_quintal: true,
  piscina: false, mobiliado: null, lancamento: false,
  descricao: 'Casa da Dona Marlene Schmitt, na Rua Walter Marquardt, 1200. Ligar (47) 99988-7766 ou marlene@gmail.com.',
  logradouro: 'Rua Walter Marquardt', numero: '1200', prop_nome: 'Marlene Schmitt', prop_conjuge_nome: null,
}

describe('mensagemAnuncio', () => {
  it('leva caracteristicas, bairro, cidade, tom e tamanho', () => {
    const m = mensagemAnuncio(imovel, 'Família', 'Curto')
    expect(m).toContain('Local: Centro, Jaraguá do Sul')
    expect(m).toMatch(/Valor: R\$\s?450\.000/)
    expect(m).toContain('Quartos: 3')
    expect(m).toContain('Área: 120 m²')
    expect(m).toContain('Destaques: aceita pet, tem quintal')
    expect(m).toContain('TOM: Família')
    expect(m).toContain('instagram até 70 palavras')
    expect(m).not.toContain('piscina')
  })
  it('tira o endereco do proprio imovel da anotacao', () => {
    expect(mensagemAnuncio(imovel, 'Neutro', 'Médio')).not.toMatch(/Walter|Marquardt|1200/)
  })
  it('depois do corte do gateway nao sobra nome, telefone nem e-mail', () => {
    const final = limparDadosPessoais(mensagemAnuncio(imovel, 'Neutro', 'Médio'), nomesDoImovel(imovel))
    expect(final).not.toMatch(/Marlene|Schmitt|99988|gmail/)
    expect(temDadoPessoal(final)).toBe(false)
    expect(final).toContain('Quartos: 3') // numeros do imovel ficam
  })
  it('locacao mostra aluguel', () => {
    expect(mensagemAnuncio({ ...imovel, tipo_negocio: 'Locacao', valor: 2500 }, 'Neutro', 'Curto')).toMatch(/Negócio: Locação[\s\S]*Aluguel: R\$\s?2\.500/)
  })
  it('sem descricao e campos vazios nao quebra', () => {
    const m = mensagemAnuncio({ ...imovel, descricao: null, quartos: null, area_total: null, bairro: null }, 'Neutro', 'Curto')
    expect(m).not.toContain('Anotações')
    expect(m).not.toContain('Quartos')
    expect(m).toContain('Local: Jaraguá do Sul')
  })
})

describe('promptAnuncio (Copiar prompt)', () => {
  it('tem as regras e os dados ja sem dado pessoal', () => {
    const p = promptAnuncio(imovel, 'Investidor', 'Médio')
    expect(p).toContain('Não invente metragem')
    expect(p).toContain('TOM: Investidor')
    expect(p).not.toMatch(/Marlene|99988|gmail|Marquardt/)
  })
})

describe('tirarEndereco', () => {
  it('troca rua com e sem numero', () => {
    expect(tirarEndereco('fica na rua walter marquardt nº 1200, perto', 'Rua Walter Marquardt', '1200')).toBe('fica na [endereço], perto')
    expect(tirarEndereco('Rua Walter Marquardt esquina', 'Rua Walter Marquardt', null)).toBe('[endereço] esquina')
    expect(tirarEndereco('texto', null, null)).toBe('texto')
  })
})

describe('formato da resposta', () => {
  it('schema fechado e validacao', () => {
    expect(FORMATO_ANUNCIO.additionalProperties).toBe(false)
    expect(TextosAnuncio.safeParse({ instagram: 'Texto do insta aqui', portal: 'Texto do portal aqui', whatsapp: 'Oi, tudo bem?' }).success).toBe(true)
    expect(TextosAnuncio.safeParse({ instagram: 'x', portal: 'y' }).success).toBe(false)
  })
})
