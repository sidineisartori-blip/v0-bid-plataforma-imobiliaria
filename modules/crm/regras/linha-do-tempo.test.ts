import { describe, expect, it } from 'vitest'
import { descreverInteracao, ehUuid, resumoImoveis, validarNovaInteracao } from './linha-do-tempo'

describe('linha do tempo', () => {
  it('valida uuid', () => {
    expect(ehUuid('84f7f468-f3d7-49a8-bc15-4404144627d6')).toBe(true)
    expect(ehUuid('84f7f468),id.neq.(x')).toBe(false)
    expect(ehUuid(null)).toBe(false)
  })

  it('valida registro manual', () => {
    expect(validarNovaInteracao({ tipo: 'contato', canal: 'whatsapp', detalhe: '' })).toBeNull()
    expect(validarNovaInteracao({ tipo: 'contato', canal: 'pombo', detalhe: '' })).toMatch(/canal/)
    expect(validarNovaInteracao({ tipo: 'nota', canal: null, detalhe: '  ' })).toMatch(/nota/)
    expect(validarNovaInteracao({ tipo: 'nota', canal: null, detalhe: 'ligar sexta' })).toBeNull()
    expect(validarNovaInteracao({ tipo: 'perda', canal: null, detalhe: 'x' })).toMatch(/inválido/)
    expect(validarNovaInteracao({ tipo: 'nota', canal: null, detalhe: 'x'.repeat(1001) })).toMatch(/longo/)
  })

  it('descreve interacao', () => {
    expect(descreverInteracao({ tipo: 'contato', canal: 'telefone', resultado: null, detalhe: null })).toBe('Contato por Telefone')
    expect(descreverInteracao({ tipo: 'follow_up', canal: 'whatsapp', resultado: 'falhou', detalhe: null })).toBe('Follow-up por WhatsApp (falhou)')
    expect(descreverInteracao({ tipo: 'xyz', canal: null, resultado: null, detalhe: null })).toBe('xyz')
  })

  it('resume imoveis enviados e recusados', () => {
    const r = resumoImoveis([
      { tipo: 'imovel_enviado', imovel_id: 'a', resultado: null, ocorreu_em: '2026-01-01' },
      { tipo: 'imovel_enviado', imovel_id: 'b', resultado: null, ocorreu_em: '2026-01-01' },
      { tipo: 'imovel_recusado', imovel_id: 'b', resultado: 'preco', ocorreu_em: '2026-01-02' },
      { tipo: 'imovel_recusado', imovel_id: 'a', resultado: 'preco', ocorreu_em: '2026-01-02' },
      { tipo: 'imovel_recusado', imovel_id: 'a', resultado: 'reconsiderado', ocorreu_em: '2026-01-03' },
    ])
    expect(r.enviados).toBe(2)
    expect(r.recusados).toBe(1)
  })
})
