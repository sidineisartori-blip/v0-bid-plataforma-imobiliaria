import { describe, expect, it } from 'vitest'
import { motivoParaReativar, situacaoImoveis, validarPerda, validarRecusa } from './leads'

const agora = new Date('2026-12-02T12:00:00Z')
const diasAtras = (d: number) => new Date(agora.getTime() - d * 86400000).toISOString()

describe('validarPerda / validarRecusa', () => {
  it('exige motivo conhecido; detalhe sempre opcional, inclusive em "outro"', () => {
    expect(validarPerda(null)).toMatch(/motivo/)
    expect(validarPerda('xyz')).toMatch(/motivo/)
    expect(validarPerda('preco')).toBeNull()
    expect(validarPerda('outro')).toBeNull()
    expect(validarPerda('outro', 'mudou de cidade')).toBeNull()
    expect(validarRecusa('localizacao')).toBeNull()
    expect(validarRecusa('outro', ' ')).toBeNull()
  })
})

describe('motivoParaReativar', () => {
  it('perdido entre 30 e 180 dias', () => {
    expect(motivoParaReativar({ status: 'perdida', perdida_em: diasAtras(10), created_at: diasAtras(100) }, agora)).toBeNull()
    expect(motivoParaReativar({ status: 'perdida', perdida_em: diasAtras(45), created_at: diasAtras(100) }, agora)).toBe('perdido')
    expect(motivoParaReativar({ status: 'perdida', perdida_em: diasAtras(200), created_at: diasAtras(300) }, agora)).toBeNull()
  })
  it('ativo sem interacao ha mais de 30 dias (ou criado ha mais de 30 sem nenhuma)', () => {
    expect(motivoParaReativar({ status: 'ativa', ultima_interacao_em: diasAtras(40), created_at: diasAtras(90) }, agora)).toBe('sem_interacao')
    expect(motivoParaReativar({ status: 'ativa', ultima_interacao_em: diasAtras(5), created_at: diasAtras(90) }, agora)).toBeNull()
    expect(motivoParaReativar({ status: 'ativa', ultima_interacao_em: null, created_at: diasAtras(31) }, agora)).toBe('sem_interacao')
  })
  it('fechado e cancelado nao entram', () => {
    expect(motivoParaReativar({ status: 'ativa', kanban_coluna: 'fechado', created_at: diasAtras(90) }, agora)).toBeNull()
    expect(motivoParaReativar({ status: 'cancelada', created_at: diasAtras(90) }, agora)).toBeNull()
  })
})

describe('situacaoImoveis', () => {
  it('marca enviado, recusado e reconsiderado pela ultima interacao', () => {
    const m = situacaoImoveis([
      { tipo: 'imovel_enviado', imovel_id: 'a', ocorreu_em: '2026-12-01T10:00:00Z' },
      { tipo: 'imovel_recusado', imovel_id: 'a', resultado: 'preco', ocorreu_em: '2026-12-01T11:00:00Z' },
      { tipo: 'imovel_recusado', imovel_id: 'b', resultado: 'localizacao', ocorreu_em: '2026-12-01T09:00:00Z' },
      { tipo: 'imovel_recusado', imovel_id: 'b', resultado: 'reconsiderado', ocorreu_em: '2026-12-02T09:00:00Z' },
      { tipo: 'contato', imovel_id: null, ocorreu_em: '2026-12-02T09:00:00Z' },
    ])
    expect(m.get('a')).toEqual({ enviado: true, recusado: true, motivo: 'preco' })
    expect(m.get('b')).toEqual({ enviado: false, recusado: false, motivo: null })
    expect(m.size).toBe(2)
  })
})
