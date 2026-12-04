import { describe, expect, it } from 'vitest'
import {
  TOKEN_ACEITE, gerarTextoContrato, mensagemAceite, nomeConfere, situacaoDasPartes, textoDoAceite, type DadosContrato, type LinhaAceite,
} from './regras'

const contrato: DadosContrato = {
  id: '2ebbfbfa-16ab-4409-8658-4dc8c5a5d15a', tipo: 'locacao', cliente_nome: 'Maria Souza', cliente_cpf_cnpj: null,
  proprietario_nome: 'José Lima', valor_contrato: 24000, valor_aluguel: 2000, dia_vencimento: 10,
  data_inicio: '2026-12-01', data_fim: '2027-11-30', indice_reajuste: 'igpm', garantia: 'caução', forma_pagamento: null,
  observacoes: null, imovel: { titulo: 'Apto Centro', bairro: 'Centro', cidade: 'Jaraguá do Sul' }, corretor: { nome: 'Ana', creci: '123' },
}

const linha = (o: Partial<LinhaAceite>): LinhaAceite => ({
  parte: 'cliente', created_at: '2026-12-04T10:00:00Z', expira_em: '2027-01-03T10:00:00Z', aceito_em: null,
  recusado_em: null, cancelado_em: null, nome_conferido: null, hash_documento: 'h1', ...o,
})

describe('aceite eletronico', () => {
  it('confere nome e sobrenome sem acento nem caixa', () => {
    expect(nomeConfere('José da Silva Lima', 'jose lima')).toBe(true)
    expect(nomeConfere('José da Silva Lima', 'JOSÉ DA SILVA LIMA')).toBe(true)
    expect(nomeConfere('José da Silva Lima', 'José')).toBe(false)
    expect(nomeConfere('José da Silva Lima', 'Maria Lima')).toBe(false)
    expect(nomeConfere('Cher', 'cher')).toBe(true)
    expect(nomeConfere('', 'x')).toBe(false)
  })

  it('token no formato gerado (24 bytes base64url)', () => {
    expect(TOKEN_ACEITE.test('a'.repeat(32))).toBe(true)
    expect(TOKEN_ACEITE.test('a'.repeat(31))).toBe(false)
    expect(TOKEN_ACEITE.test(`${'a'.repeat(31)}/`)).toBe(false)
  })

  it('texto do contrato e estavel e muda quando o contrato muda', () => {
    const t1 = gerarTextoContrato(contrato)
    expect(gerarTextoContrato(contrato)).toBe(t1)
    expect(t1).toContain('CONTRATO DE LOCAÇÃO')
    expect(t1).toContain('Locador(a): José Lima.')
    expect(t1).toContain('vencimento todo dia 10')
    expect(t1).not.toMatch(/certisign/i)
    expect(gerarTextoContrato({ ...contrato, valor_aluguel: 2100 })).not.toBe(t1)
    expect(gerarTextoContrato({ ...contrato, tipo: 'venda' })).toContain('Comprador(a): Maria Souza.')
  })

  it('texto do aceite junta documento, nome e momento', () => {
    expect(textoDoAceite('DOC', 'Maria', '2026-12-04T10:00:00Z')).toBe('DOC\n---\nACEITO POR: Maria\nEM: 2026-12-04T10:00:00Z')
  })

  it('situacao pela linha mais recente, ignorando cancelados', () => {
    const agora = new Date('2026-12-10T00:00:00Z')
    const s = situacaoDasPartes(['cliente', 'proprietario'], [
      linha({ created_at: '2026-12-01T00:00:00Z', aceito_em: '2026-12-02T00:00:00Z', nome_conferido: 'Maria', hash_documento: 'velho' }),
      linha({ created_at: '2026-12-05T00:00:00Z', cancelado_em: '2026-12-06T00:00:00Z' }),
      linha({ parte: 'proprietario', expira_em: '2026-12-05T00:00:00Z' }),
    ], 'h1', agora)
    expect(s[0]).toMatchObject({ parte: 'cliente', situacao: 'aceito', nome: 'Maria', versaoAntiga: true })
    expect(s[1]).toMatchObject({ parte: 'proprietario', situacao: 'vencido', versaoAntiga: false })
    expect(situacaoDasPartes(['cliente'], [], 'h1')[0].situacao).toBe('sem_link')
    expect(situacaoDasPartes(['cliente'], [linha({ recusado_em: '2026-12-04T11:00:00Z' })], 'h1')[0].situacao).toBe('recusado')
  })

  it('mensagem do WhatsApp com o primeiro nome e o link', () => {
    expect(mensagemAceite('termo_parceria', 'Sidinei Sartori', 'https://x/aceite/t')).toBe(
      'Olá, Sidinei! Para formalizar, leia e aceite o termo da nossa parceria no BID por este link (leva 1 minuto): https://x/aceite/t')
    expect(mensagemAceite('contrato', '', 'L')).toContain('Olá! Para formalizar, leia e aceite o contrato')
  })
})
