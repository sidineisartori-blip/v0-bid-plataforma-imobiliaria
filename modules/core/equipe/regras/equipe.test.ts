import { describe, expect, it } from 'vitest'
import {
  linkWhatsApp, mensagemConvite, mensagemDeErro, menuOculto, papeisQuePodeDar, podeGerirEquipe, podeVerCarteiraEquipe, rotuloPapel, validarConvite,
} from './equipe'

describe('validarConvite', () => {
  it('normaliza e-mail e usa corretor como padrao', () => {
    expect(validarConvite({ email: '  Ana@Exemplo.COM ' })).toEqual({ email: 'ana@exemplo.com', papel: 'corretor' })
    expect(validarConvite({ email: 'b@c.com.br', papel: 'gestor' })).toEqual({ email: 'b@c.com.br', papel: 'gestor' })
  })
  it('recusa e-mail invalido e papel dono', () => {
    expect(validarConvite({ email: 'sem-arroba' })).toHaveProperty('erro')
    expect(validarConvite({ email: 'a@b.com', papel: 'dono' })).toHaveProperty('erro')
    expect(validarConvite(null)).toHaveProperty('erro')
  })
})

describe('papeis', () => {
  it('so dono e gestor gerem', () => {
    expect(podeGerirEquipe('dono')).toBe(true)
    expect(podeGerirEquipe('gestor')).toBe(true)
    expect(podeGerirEquipe('corretor')).toBe(false)
  })
  it('gestor nao da papel de dono; convite nunca e dono', () => {
    expect(papeisQuePodeDar('dono')).toContain('dono')
    expect(papeisQuePodeDar('gestor')).not.toContain('dono')
    expect(papeisQuePodeDar('dono', true)).not.toContain('dono')
    expect(papeisQuePodeDar('corretor')).toEqual([])
  })
  it('carteira da equipe e menu por papel', () => {
    expect(podeVerCarteiraEquipe('assistente')).toBe(true)
    expect(podeVerCarteiraEquipe('corretor')).toBe(false)
    expect(podeVerCarteiraEquipe('financeiro')).toBe(false)
    expect(menuOculto('assistente')).toEqual(['erp'])
    expect(menuOculto('financeiro')).toEqual([])
    expect(menuOculto(null)).toEqual([])
  })
  it('rotulos', () => {
    expect(rotuloPapel('financeiro')).toBe('Financeiro')
    expect(rotuloPapel('xyz')).toBe('Membro')
  })
})

describe('whatsapp e erros', () => {
  it('monta o link com ou sem telefone', () => {
    const msg = mensagemConvite('Imob X', 'corretor', 'https://bid/convite/abc')
    expect(msg).toContain('Imob X')
    expect(msg).toContain('Corretor')
    expect(linkWhatsApp('oi', '(47) 99999-0000')).toBe('https://wa.me/5547999990000?text=oi')
    expect(linkWhatsApp('oi')).toBe('https://wa.me/?text=oi')
  })
  it('so repassa mensagens das guardas do banco', () => {
    expect(mensagemDeErro({ code: 'P0001', message: 'Convite venceu' }, 'x')).toBe('Convite venceu')
    expect(mensagemDeErro({ code: '23505', message: 'duplicate key' }, 'Falhou')).toBe('Falhou')
    expect(mensagemDeErro({ code: 'P0001', message: 'Convite invalido.' }, 'x')).toBe('Convite inválido.')
    expect(mensagemDeErro({ code: 'P0001', message: 'Voce e o unico dono da sua equipe atual.' }, 'x')).toBe('Você é o único dono da sua equipe atual.')
    expect(mensagemDeErro({ code: 'P0001', message: 'Este convite ja foi usado.' }, 'x')).toBe('Este convite já foi usado.')
    expect(mensagemDeErro({ code: 'P0001', message: 'Esta pessoa esta em outra equipe agora.' }, 'x')).toBe('Esta pessoa está em outra equipe agora.')
  })
})
