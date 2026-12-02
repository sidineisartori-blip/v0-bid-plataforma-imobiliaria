import { describe, expect, it } from 'vitest'
import { paraEventoLegado, type Interacao } from './interacoes'

const base: Interacao = {
  id: 'i1', corretor_id: 'c1', created_by: 'c1', solicitacao_id: 's1', imovel_id: null,
  tipo: 'contato', canal: 'whatsapp', resultado: null, detalhe: 'oi', metadata: {}, ocorreu_em: '2026-12-02T10:00:00Z',
}

describe('interacao -> formato antigo da linha do tempo', () => {
  it('mantem o id original quando veio de solicitacao_eventos', () => {
    const e = paraEventoLegado({ ...base, metadata: { legado: { tabela: 'solicitacao_eventos', id: 'ev9' } } })
    expect(e.id).toBe('ev9')
    expect(paraEventoLegado(base).id).toBe('i1')
  })
  it('automatico = sem autor', () => {
    expect(paraEventoLegado({ ...base, created_by: null, tipo: 'mensagem_auto' }).corretor_id).toBeNull()
  })
  it('resultado vira sucesso', () => {
    expect(paraEventoLegado({ ...base, resultado: 'ok' }).sucesso).toBe(true)
    expect(paraEventoLegado({ ...base, resultado: 'falhou' }).sucesso).toBe(false)
    expect(paraEventoLegado(base).sucesso).toBeNull()
  })
  it('restaura tipo e canal originais', () => {
    const e = paraEventoLegado({ ...base, tipo: 'nota', canal: 'outro', metadata: { tipo_original: 'status', canal_original: 'app' } })
    expect(e.tipo).toBe('status')
    expect(e.canal).toBe('app')
  })
  it('data = ocorreu_em', () => {
    expect(paraEventoLegado(base).created_at).toBe('2026-12-02T10:00:00Z')
  })
})
