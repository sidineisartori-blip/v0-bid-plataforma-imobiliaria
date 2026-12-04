import { describe, expect, it } from 'vitest'
import {
  CHECKLIST, caminhoDocumento, caminhoEhDaNegociacao, ehChaveChecklist, ehTipoDocumento, itensFeitos,
  mimePelosBytes, nomeSeguro, tamanhoLegivel, validarDeclaracao,
} from './documentos'

const ORG = '03b89985-96e0-46e0-90e3-69a579213043'
const NEG = 'ee5662d6-7c8e-4369-904a-e934b37f3cf2'
const ID = '11111111-2222-4333-8444-555555555555'
const bytes = (...b: number[]) => new Uint8Array(b)
const txt = (s: string) => new Uint8Array([...s].map((c) => c.charCodeAt(0)))

describe('documentos do negocio', () => {
  it('checklist sem "via Certisign" e com as 6 chaves do banco', () => {
    expect(CHECKLIST.map((i) => i.chave)).toEqual([
      'matricula_atualizada', 'certidoes_proprietario', 'docs_comprador', 'contrato_elaborado', 'contrato_assinado', 'registro_cartorio',
    ])
    expect(CHECKLIST.some((i) => /certisign/i.test(i.rotulo))).toBe(false)
  })

  it('tipos e chaves aceitos', () => {
    expect(ehTipoDocumento('comprovante')).toBe(true)
    expect(ehTipoDocumento('qualquer')).toBe(false)
    expect(ehChaveChecklist('outro')).toBe(false)
    expect(ehChaveChecklist('registro_cartorio')).toBe(true)
  })

  it('valida o que o navegador declara', () => {
    expect(validarDeclaracao('application/pdf', 1000)).toEqual({ mime: 'application/pdf', ext: 'pdf' })
    expect(validarDeclaracao('IMAGE/JPEG', 10)).toEqual({ mime: 'image/jpeg', ext: 'jpg' })
    expect(validarDeclaracao('application/zip', 10)).toHaveProperty('erro')
    expect(validarDeclaracao('application/pdf', 0)).toHaveProperty('erro')
    expect(validarDeclaracao('application/pdf', 16 * 1024 * 1024)).toHaveProperty('erro')
  })

  it('reconhece o tipo pelos bytes', () => {
    expect(mimePelosBytes(txt('%PDF-1.7 ...'))).toBe('application/pdf')
    expect(mimePelosBytes(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('image/jpeg')
    expect(mimePelosBytes(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe('image/png')
    expect(mimePelosBytes(txt('RIFF1234WEBPVP8 '))).toBe('image/webp')
    expect(mimePelosBytes(txt('\u0000\u0000\u0000\u0018ftypheic'))).toBe('image/heic')
    expect(mimePelosBytes(txt('<html><script>'))).toBeNull()
    expect(mimePelosBytes(txt('MZ\u0090\u0000'))).toBeNull()
  })

  it('caminho gerado pelo servidor e conferido na confirmacao', () => {
    const c = caminhoDocumento(ORG, NEG, ID, 'pdf')
    expect(caminhoEhDaNegociacao(c, ORG, NEG)).toBe(true)
    expect(caminhoEhDaNegociacao(c, ORG, ID)).toBe(false)
    expect(caminhoEhDaNegociacao(`${ORG}/${NEG}/../x.pdf`, ORG, NEG)).toBe(false)
    expect(caminhoEhDaNegociacao(`${ORG}/${NEG}/${ID}.exe`, ORG, NEG)).toBe(false)
    expect(caminhoEhDaNegociacao(42, ORG, NEG)).toBe(false)
  })

  it('checklist junta o marcado a mao com o documento enviado', () => {
    const r = itensFeitos({ contrato_elaborado: true, matricula_atualizada: false }, ['matricula_atualizada', 'outro'])
    expect(r.matricula_atualizada).toEqual({ feito: true, porDocumento: true })
    expect(r.contrato_elaborado).toEqual({ feito: true, porDocumento: false })
    expect(r.registro_cartorio).toEqual({ feito: false, porDocumento: false })
    expect(itensFeitos(null, []).docs_comprador.feito).toBe(false)
    expect(itensFeitos(['x'], []).docs_comprador.feito).toBe(false)
  })

  it('nome e tamanho para a tela', () => {
    expect(nomeSeguro('  matrícula.pdf ')).toBe('matrícula.pdf')
    expect(nomeSeguro('')).toBe('documento')
    expect(nomeSeguro('a'.repeat(300))).toHaveLength(200)
    expect(tamanhoLegivel(2048)).toBe('2 KB')
    expect(tamanhoLegivel(3 * 1024 * 1024 + 300000)).toBe('3,3 MB')
  })
})
