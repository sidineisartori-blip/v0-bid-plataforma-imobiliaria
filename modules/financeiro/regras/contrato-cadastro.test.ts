import { describe, expect, it } from 'vitest'
import {
  cadastroDoContrato, duracaoDe, fimPorDuracao, garantiaComFiador, garantiaComSeguradora,
  payloadCadastro, situacaoVigencia, validarCadastro,
} from './contrato-cadastro'
import { pendenciasContrato } from './checklist-contrato'

describe('duração do contrato', () => {
  it('fim = início + meses − 1 dia, com meses curtos', () => {
    expect(fimPorDuracao('2027-01-01', 12)).toBe('2027-12-31')
    expect(fimPorDuracao('2027-03-15', 30)).toBe('2029-09-14')
    expect(fimPorDuracao('2027-01-31', 1 as 12)).toBe('2027-02-27')
    expect(fimPorDuracao('2028-02-29', 12)).toBe('2029-02-27')
  })
  it('reconhece a duração pronta a partir das datas', () => {
    expect(duracaoDe('2027-01-01', '2028-12-31')).toBe(24)
    expect(duracaoDe('2027-01-01', '2028-06-30')).toBeNull()
    expect(duracaoDe(null, '2028-12-31')).toBeNull()
  })
})

describe('garantia', () => {
  it('identifica fiador e seguradora pelos nomes da lista', () => {
    expect(garantiaComFiador('Fiador')).toBe(true)
    expect(garantiaComFiador('Seguro Fiança')).toBe(false)
    expect(garantiaComSeguradora('Seguro Fiança')).toBe(true)
    expect(garantiaComSeguradora('Título de Capitalização')).toBe(true)
    expect(garantiaComSeguradora('Caução')).toBe(false)
  })
})

describe('validação e gravação', () => {
  const base = cadastroDoContrato(null)
  it('PIX exige tipo e chave coerente', () => {
    expect(validarCadastro({ ...base, repasse_forma: 'pix' }, null)).toMatch(/tipo/)
    expect(validarCadastro({ ...base, repasse_forma: 'pix', repasse_pix_tipo: 'cpf', repasse_pix_chave: '123' }, null)).toMatch(/11/)
    expect(validarCadastro({ ...base, repasse_forma: 'pix', repasse_pix_tipo: 'cpf', repasse_pix_chave: '123.456.789-01' }, null)).toBeNull()
    expect(validarCadastro({ ...base, repasse_forma: 'conta', repasse_banco: 'Itaú' }, null)).toMatch(/agência/)
  })
  it('limpa o que não se aplica e converte vazios em null', () => {
    const p = payloadCadastro({
      ...base, garantia_valor: '3000', garantia_fim: '2028-01-01',
      fiadores: [{ nome: 'Ana', documento: '1', whatsapp: '' }, { nome: '', documento: '', whatsapp: '' }],
      seguro_responsavel: 'sem_seguro', seguro_apolice: 'X', repasse_forma: 'pix', repasse_pix_tipo: 'email',
      repasse_pix_chave: ' a@b.com ', repasse_banco: 'Itaú', agua_codigo: ' ',
    }, 'Fiador')
    expect(p.fiadores).toEqual([{ nome: 'Ana', documento: '1', whatsapp: '' }])
    expect(p.garantia_valor).toBeNull()
    expect(p.seguro_apolice).toBeNull()
    expect(p.repasse_pix_chave).toBe('a@b.com')
    expect(p.repasse_banco).toBeNull()
    expect(p.agua_codigo).toBeNull()
    expect(payloadCadastro({ ...base, garantia_valor: '3000,50' }, 'Caução').garantia_valor).toBe(3000.5)
  })
  it('lê de volta o que foi gravado', () => {
    const c = cadastroDoContrato({ repasse_banco: 'Itaú', fiadores: [{ nome: 'Ana' }], garantia_valor: 10 })
    expect(c.repasse_forma).toBe('conta')
    expect(c.fiadores[0]).toEqual({ nome: 'Ana', documento: '', whatsapp: '' })
    expect(c.garantia_valor).toBe('10')
  })
})

describe('vigência e pendências', () => {
  const agora = new Date('2027-03-01T15:00:00Z')
  it('avisa só dentro de 60 dias', () => {
    expect(situacaoVigencia('2027-06-01', agora)).toBeNull()
    expect(situacaoVigencia('2027-03-11', agora)?.texto).toBe('vence em 10 dias')
    expect(situacaoVigencia('2027-02-20', agora)?.texto).toBe('venceu em 20/02/2027')
  })
  it('vira pendência do contrato ativo', () => {
    const c = { tipo: 'locacao', status: 'ativo', garantia: 'Seguro Fiança', data_inicio: '2026-12-01', data_fim: '2029-11-30',
      indice_reajuste: 'IPCA', garantia_fim: '2027-03-20', seguro_responsavel: 'inquilino', seguro_fim: '2027-03-05' }
    const p = pendenciasContrato(c, { entradaFeitos: 99 }, agora)
    expect(p.find((x) => x.chave === 'garantia_vencendo')?.texto).toBe('Garantia vence em 19 dias')
    const s = p.find((x) => x.chave === 'seguro_vencendo')
    expect(s?.texto).toBe('Seguro incêndio vence em 4 dias')
    expect(s?.critica).toBe(true)
    expect(pendenciasContrato({ ...c, seguro_responsavel: 'sem_seguro' }, { entradaFeitos: 99 }, agora).some((x) => x.chave === 'seguro_vencendo')).toBe(false)
  })
})
