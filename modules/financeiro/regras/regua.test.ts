import { describe, expect, it } from 'vitest'
import { MODELOS, renderizarModelo } from '@/lib/whatsapp-modelos'
import { avaliarCobranca, emHorarioComercial, etapaDeHoje, janelaDeVencimentos, rotuloEtapa } from './regua'

const base = { parcelaId: 'p', criadaEm: '2026-11-01T12:00:00Z', vencimento: '2026-12-10', status: 'aberto', contratoAtivo: true }

describe('régua de cobrança', () => {
  it('cada modelo dispara só nos seus dias', () => {
    expect(etapaDeHoje('suave', '2026-12-10', '2026-12-10')).toBe('no_dia')
    expect(etapaDeHoje('suave', '2026-12-10', '2026-12-13')).toBe('depois_3')
    expect(etapaDeHoje('suave', '2026-12-10', '2026-12-07')).toBeNull()
    expect(etapaDeHoje('padrao', '2026-12-10', '2026-12-07')).toBe('antes_3')
    expect(etapaDeHoje('padrao', '2026-12-10', '2026-12-15')).toBe('depois_5')
    expect(etapaDeHoje('padrao', '2026-12-10', '2026-12-25')).toBeNull()
    expect(etapaDeHoje('firme', '2026-12-10', '2026-12-25')).toBe('depois_15')
  })

  it('atravessa a virada do mês', () => {
    expect(etapaDeHoje('padrao', '2027-01-02', '2026-12-30')).toBe('antes_3')
  })

  it('não avisa cobrança paga, de contrato encerrado ou criada há menos de 3 dias', () => {
    expect(avaliarCobranca('suave', { ...base, status: 'pago' }, '2026-12-10')).toEqual({ etapa: null, motivo: 'paga' })
    expect(avaliarCobranca('suave', { ...base, contratoAtivo: false }, '2026-12-10')).toEqual({ etapa: null, motivo: 'contrato' })
    expect(avaliarCobranca('suave', { ...base, criadaEm: '2026-12-09T10:00:00Z' }, '2026-12-10')).toEqual({ etapa: null, motivo: 'recente' })
    expect(avaliarCobranca('suave', { ...base, status: 'atrasado' }, '2026-12-13')).toEqual({ etapa: 'depois_3' })
  })

  it('horário comercial de Brasília, sem domingo', () => {
    expect(emHorarioComercial(new Date('2026-12-11T13:00:00Z'))).toBe(true) // sexta 10h
    expect(emHorarioComercial(new Date('2026-12-11T23:00:00Z'))).toBe(false) // sexta 20h
    expect(emHorarioComercial(new Date('2026-12-13T13:00:00Z'))).toBe(false) // domingo
  })

  it('janela de busca cobre de 15 dias atrás a 3 dias à frente', () => {
    expect(janelaDeVencimentos('2026-12-11')).toEqual({ de: '2026-11-26', ate: '2026-12-14' })
  })

  it('rótulos das etapas', () => {
    expect(rotuloEtapa('antes_3')).toBe('Aviso automático 3 dias antes')
    expect(rotuloEtapa('no_dia')).toBe('Aviso automático no dia')
    expect(rotuloEtapa('depois_15')).toBe('Aviso automático 15 dias depois')
  })

  it('parcela de acordo tem texto próprio, com todas as variáveis preenchidas', () => {
    for (const k of ['cobranca_acordo_lembrete', 'cobranca_acordo_atraso'] as const) {
      const t = renderizarModelo(k, [...MODELOS[k].exemplo])
      expect(t).toContain('do seu acordo')
      expect(t).not.toMatch(/\{\{\d\}\}/)
    }
  })
})
