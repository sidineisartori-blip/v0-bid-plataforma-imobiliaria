import { describe, expect, it } from 'vitest'
import { chaveFone, hashToken, primeiroNome, resumoPedido, tokenValido } from './area-cliente'

describe('área do cliente — reconhecer o cliente pelo WhatsApp', () => {
  it('aceita o mesmo número escrito de jeitos diferentes', () => {
    const k = chaveFone('(43) 98404-0576')
    expect(k).toBe('4384040576')
    expect(chaveFone('43984040576')).toBe(k)
    expect(chaveFone('+55 43 98404-0576')).toBe(k)
    expect(chaveFone('5543984040576')).toBe(k)
    expect(chaveFone('4384040576')).toBe(k) // sem o 9
    expect(chaveFone('043 98404 0576')).toBe(k)
  })
  it('recusa número sem DDD ou inválido', () => {
    expect(chaveFone('98404-0576')).toBeNull()
    expect(chaveFone('')).toBeNull()
    expect(chaveFone(null)).toBeNull()
    expect(chaveFone('123')).toBeNull()
  })
  it('não confunde DDDs diferentes', () => {
    expect(chaveFone('11984040576')).not.toBe(chaveFone('43984040576'))
  })
})

describe('área do cliente — link', () => {
  it('só aceita códigos no formato gerado', () => {
    expect(tokenValido('abcDEF123_-abcDEF123_-abcDEF12')).toBe(true)
    expect(tokenValido('curto')).toBe(false)
    expect(tokenValido("x'; drop table--aaaaaaaaaaaaaaaaaaaa")).toBe(false)
  })
  it('guarda só o hash, sempre igual para o mesmo código', () => {
    expect(hashToken('abc')).toHaveLength(64)
    expect(hashToken('abc')).toBe(hashToken('abc'))
    expect(hashToken('abc')).not.toBe(hashToken('abd'))
  })
})

describe('área do cliente — textos', () => {
  it('primeiro nome com inicial maiúscula', () => {
    expect(primeiroNome('LETICIA ribeiro')).toBe('Leticia')
    expect(primeiroNome(null)).toBe('')
  })
  it('resumo do pedido para o aviso ao corretor', () => {
    expect(resumoPedido({ tipo_negocio: 'Comprar', tipo_imovel: 'Casa', cidade: 'Jacarezinho', quartos: 3, valor_max: 400000 }))
      .toMatch(/^Casa para comprar, em Jacarezinho, 3\+ quartos, até R\$\s?400\.000$/)
    expect(resumoPedido({ tipo_negocio: 'Alugar', tipo_imovel: null, cidade: null, quartos: null, valor_max: null })).toBe('Imóvel para alugar')
  })
})

describe('área do cliente — endereço do link por perfil', () => {
  it('cliente vai para minha-busca e proprietário para meu-imovel', async () => {
    const { linkArea } = await import('./area-cliente')
    expect(linkArea('sartori', 'abc')).toMatch(/\/s\/sartori\/minha-busca\/abc$/)
    expect(linkArea('sartori', 'abc', 'proprietario')).toMatch(/\/s\/sartori\/meu-imovel\/abc$/)
  })
})
