import { describe, expect, it } from 'vitest'
import {
  CHECKLIST_ENTRADA, CHECKLIST_SAIDA, ehItemDaFase, feitosNaFase, pendenciasContrato, type ContratoPendencia,
} from './checklist-contrato'

// 11/12/2026 12:00 em São Paulo
const AGORA = new Date('2026-12-11T15:00:00Z')

const base: ContratoPendencia = {
  tipo: 'locacao', status: 'ativo', garantia: 'Caução', data_inicio: '2025-03-01', data_fim: '2028-03-01', indice_reajuste: 'IPCA',
}
const chaves = (c: ContratoPendencia, extra = {}) => pendenciasContrato(c, extra, AGORA).map((p) => p.chave)

describe('itens do checklist', () => {
  it('chaves únicas e no formato aceito pelo banco', () => {
    for (const lista of [CHECKLIST_ENTRADA, CHECKLIST_SAIDA]) {
      const ks = lista.map((i) => i.chave)
      expect(new Set(ks).size).toBe(ks.length)
      for (const k of ks) expect(k).toMatch(/^[a-z_]{3,40}$/)
    }
  })
  it('confere fase e item', () => {
    expect(ehItemDaFase('entrada', 'entrega_chaves')).toBe(true)
    expect(ehItemDaFase('saida', 'entrega_chaves')).toBe(false)
    expect(ehItemDaFase('outra', 'entrega_chaves')).toBe(false)
    expect(ehItemDaFase('entrada', 'Livre')).toBe(false)
  })
  it('conta só itens válidos da fase, sem repetir', () => {
    const m = [
      { fase: 'entrada', item: 'entrega_chaves' }, { fase: 'entrada', item: 'entrega_chaves' },
      { fase: 'entrada', item: 'item_antigo' }, { fase: 'saida', item: 'vistoria_saida' },
    ]
    expect(feitosNaFase(m, 'entrada')).toBe(1)
    expect(feitosNaFase(m, 'saida')).toBe(1)
  })
})

describe('pendências do contrato', () => {
  it('locação em dia não tem pendência', () => {
    expect(chaves(base)).toEqual([])
  })
  it('venda nunca tem pendência', () => {
    expect(chaves({ ...base, tipo: 'venda', garantia: null })).toEqual([])
  })
  it('cobrança atrasada vem primeiro e é crítica', () => {
    const p = pendenciasContrato({ ...base, garantia: null }, { atrasadas: 2 }, AGORA)
    expect(p[0]).toMatchObject({ chave: 'cobranca_atrasada', texto: '2 cobranças atrasadas', acao: 'cobrancas', critica: true })
    expect(p.map((x) => x.chave)).toContain('sem_garantia')
  })
  it('reajuste no aniversário, some depois de aplicado', () => {
    const c = { ...base, data_inicio: '2024-12-20' }
    expect(chaves(c)).toEqual(['reajuste'])
    expect(chaves(c, { reajusteAplicado: true })).toEqual([])
  })
  it('contrato que ainda não fez um ano não pede reajuste', () => {
    expect(chaves({ ...base, data_inicio: '2026-12-20', data_fim: '2029-12-20' }, { entradaFeitos: CHECKLIST_ENTRADA.length })).toEqual([])
  })
  it('fim do contrato: avisa com 60 dias e pede checklist de saída nos últimos 30', () => {
    expect(chaves({ ...base, data_fim: '2027-02-01' })).toEqual(['fim_contrato'])
    const p = pendenciasContrato({ ...base, data_fim: '2026-12-31' }, { saidaFeitos: 3 }, AGORA)
    expect(p.map((x) => x.chave)).toEqual(['fim_contrato', 'checklist_saida'])
    expect(p[1].texto).toBe(`Checklist de saída: faltam ${CHECKLIST_SAIDA.length - 3} itens`)
  })
  it('contrato vencido pede renovar ou encerrar', () => {
    const p = pendenciasContrato({ ...base, data_fim: '2026-12-01' }, { saidaFeitos: CHECKLIST_SAIDA.length }, AGORA)
    expect(p).toHaveLength(1)
    expect(p[0]).toMatchObject({ texto: 'Contrato terminou em 01/12/2026', rotuloAcao: 'Renovar ou encerrar', critica: true })
  })
  it('checklist de entrada só em contrato recente', () => {
    const recente = { ...base, data_inicio: '2026-11-01', data_fim: '2029-11-01' }
    expect(chaves(recente)).toEqual(['checklist_entrada'])
    expect(chaves(recente, { entradaFeitos: CHECKLIST_ENTRADA.length })).toEqual([])
    expect(chaves(base)).toEqual([]) // começou em 2025: importado, não cobra
  })
  it('encerrado só cobra o checklist de saída', () => {
    expect(chaves({ ...base, status: 'encerrado', garantia: null }, { atrasadas: 1 })).toEqual(['checklist_saida'])
    expect(chaves({ ...base, status: 'encerrado' }, { saidaFeitos: CHECKLIST_SAIDA.length })).toEqual([])
  })
  it('rascunho e cancelado não têm pendência', () => {
    expect(chaves({ ...base, status: 'rascunho', garantia: null })).toEqual([])
    expect(chaves({ ...base, status: 'cancelado', garantia: null })).toEqual([])
  })
})
