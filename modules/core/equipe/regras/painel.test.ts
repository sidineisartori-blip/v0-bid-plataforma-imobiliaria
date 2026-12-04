import { describe, expect, it } from 'vitest'
import { MES_VALIDO, mesesParaEscolher, montarPainel, type PainelBruto } from './painel'

const bruto: PainelBruto = {
  inicio: '2026-12-01T03:00:00Z', fim: '2027-01-01T03:00:00Z',
  membros: [{ usuario_id: 'a', papel: 'dono' }, { usuario_id: 'b', papel: 'corretor' }, { usuario_id: 'c', papel: 'financeiro' }],
  funil: [
    { corretor_id: 'b', coluna: 'Visita', total: 2 },
    { corretor_id: 'b', coluna: 'Visita Agendada', total: 1 },
    { corretor_id: 'b', coluna: 'Fechamento', total: 1 },
    { corretor_id: 'x', coluna: 'Contato', total: 1 },
  ],
  fechados: [{ corretor_id: 'b', total: 1 }],
  comissoes: [{ corretor_id: 'b', prevista: 1000, paga: 18000, pendentes: 1 }],
  imobiliaria_paga: 9000,
  visitas: [{ corretor_id: 'b', total: 3, realizadas: 1 }],
  propostas: [{ corretor_id: 'a', total: 2, aceitas: 1 }],
}

describe('painel do gestor', () => {
  it('uma linha por membro, na ordem, e quem saiu com movimento', () => {
    const p = montarPainel(bruto, { a: 'Sidinei', b: 'Ana', x: 'Marcos' })
    expect(p.linhas.map((l) => l.nome)).toEqual(['Sidinei', 'Ana', 'Corretor', 'Marcos'])
    expect(p.linhas[3].papel).toBe('saiu')
  })

  it('normaliza a etapa e separa abertos de fechados', () => {
    const ana = montarPainel(bruto, {}).linhas[1]
    expect(ana.funil.Visita).toBe(3)
    expect(ana.funil.Fechamento).toBe(1)
    expect(ana.abertos).toBe(3)
    expect(ana.fechados).toBe(1)
    expect(ana.comissaoPaga).toBe(18000)
    expect(ana.visitasRealizadas).toBe(1)
  })

  it('totais somam as linhas e trazem a parte da imobiliaria', () => {
    const t = montarPainel(bruto, {}).totais
    expect(t.abertos).toBe(4)
    expect(t.propostas).toBe(2)
    expect(t.comissaoPaga).toBe(18000)
    expect(t.imobiliariaPaga).toBe(9000)
  })

  it('quem saiu sem movimento nao aparece', () => {
    const p = montarPainel({ ...bruto, funil: [] , fechados: [], comissoes: [], visitas: [], propostas: [] }, {})
    expect(p.linhas).toHaveLength(3)
  })

  it('meses em botoes', () => {
    const m = mesesParaEscolher(new Date(2026, 0, 15))
    expect(m.map((x) => x.valor)).toEqual(['2026-01-01', '2025-12-01', '2025-11-01'])
    expect(m[0].rotulo).toBe('Este mês')
    expect(MES_VALIDO.test('2026-12-01')).toBe(true)
    expect(MES_VALIDO.test('2026-13-01')).toBe(false)
    expect(MES_VALIDO.test('2026-12-02')).toBe(false)
  })
})
