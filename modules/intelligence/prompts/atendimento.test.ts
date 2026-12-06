import { describe, expect, it } from 'vitest'
import { limparDadosPessoais, temDadoPessoal } from '../regras/dados-pessoais'
import { MensagemIA, ResumoIA, contextoTexto, mensagemPedido, personalizar, promptCopiar, resumoPedido, type ContextoLead } from './atendimento'

const AGORA = new Date('2026-12-10T13:00:00Z')
const ctx: ContextoLead = {
  tipo_negocio: 'Venda', tipo_imovel: 'Casa', cidade: 'Jaraguá do Sul', bairros: ['Centro', 'Vila Nova'],
  valor_min: 400000, valor_max: 600000, quartos: 3, etapa: 'Em contato', perdido: false, criado_em: '2026-11-20T12:00:00Z',
  historico: [
    { quando: '2026-12-05T15:00:00Z', texto: 'Contato por WhatsApp — Maria disse que só pode ver depois das 18h, ligar 47 99876-5432' },
    { quando: '2026-12-01T15:00:00Z', texto: 'Imóvel enviado: Casa Centro' },
  ],
  visitas: [{ quando: '2026-12-08T13:00:00Z', status: 'realizada', imovel: 'Casa Centro', interesse: 4, feedback: 'Gostou do quintal, achou a cozinha pequena. E-mail maria@uol.com.br' }],
  propostas: [{ valor: 520000, status: 'enviada', validade: '2026-12-12', imovel: 'Casa Centro' }],
}
const NOMES = ['Maria Fernanda Souza']

describe('contexto do lead', () => {
  it('tem o perfil, o historico, as visitas e as propostas', () => {
    const t = contextoTexto(ctx, AGORA)
    expect(t).toContain('HOJE: 10/12/2026')
    expect(t).toContain('Venda de Casa em Jaraguá do Sul (bairros: Centro, Vila Nova)')
    expect(t).toMatch(/Faixa de valor: R\$\s?400\.000 a R\$\s?600\.000/)
    expect(t).toContain('- 05/12/2026: Contato por WhatsApp')
    expect(t).toContain('interesse 4 de 5')
    expect(t).toContain('válida até 12/12/2026')
  })
  it('depois do corte do gateway nao sobra nome, telefone nem e-mail', () => {
    for (const texto of [mensagemPedido(ctx, 'Pedir retorno da visita', AGORA), resumoPedido(ctx, AGORA)]) {
      const final = limparDadosPessoais(texto, NOMES)
      expect(final).not.toMatch(/Maria|Fernanda|Souza|99876|uol/)
      expect(temDadoPessoal(final)).toBe(false)
    }
  })
  it('objetivo entra no pedido da mensagem', () => {
    expect(mensagemPedido(ctx, 'Lembrar proposta', AGORA)).toContain('OBJETIVO DA MENSAGEM: Lembrar proposta')
  })
  it('lead sem historico nem valores nao quebra', () => {
    const t = contextoTexto({ ...ctx, historico: [], visitas: [], propostas: [], valor_min: null, valor_max: null, bairros: [], quartos: null }, AGORA)
    expect(t).toContain('- nenhum registro')
    expect(t).not.toContain('VISITAS')
    expect(t).not.toContain('Faixa')
  })
  it('Copiar prompt ja vem limpo', () => {
    const p = promptCopiar('mensagem', ctx, NOMES, 'Confirmar visita', AGORA)
    expect(p).toContain('Olá, {nome}!')
    expect(p).not.toMatch(/Maria|99876/)
  })
})

describe('personalizar', () => {
  it('troca o marcador pelo primeiro nome', () => {
    expect(personalizar('Olá, {nome}! Tudo bem?', 'Maria Fernanda')).toBe('Olá, Maria! Tudo bem?')
  })
  it('poe a saudacao se a IA esqueceu', () => {
    expect(personalizar('Tudo bem com a busca?', 'Ana')).toBe('Olá, Ana! Tudo bem com a busca?')
  })
  it('ignora simbolos antes do nome', () => {
    expect(personalizar('Olá, {nome}! Oi', '[TESTE E3] Lead')).toBe('Olá, TESTE! Oi')
    expect(personalizar('Olá, {nome}! Oi', "  d'Ávila Souza")).toBe("Olá, d'Ávila! Oi")
  })
  it('sem nome cadastrado fica so "Olá!"', () => {
    expect(personalizar('Olá, {nome}! Tudo bem?', null)).toBe('Olá! Tudo bem?')
  })
})

describe('formatos', () => {
  it('validam a resposta', () => {
    expect(MensagemIA.safeParse({ mensagem: 'Olá, {nome}! Tudo certo?' }).success).toBe(true)
    expect(MensagemIA.safeParse({ texto: 'x' }).success).toBe(false)
    expect(ResumoIA.safeParse({ resumo: 'O cliente procura casa.', proximo_passo: 'Ligar hoje.' }).success).toBe(true)
    expect(ResumoIA.safeParse({ resumo: 'curto' }).success).toBe(false)
  })
})
