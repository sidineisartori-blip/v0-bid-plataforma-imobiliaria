import { describe, expect, it } from 'vitest'
import { grupoDaCategoria, periodosComparados, resumirGanhos, variacao, type LancamentoGanho } from './ganhos'
import { faixasInadimplencia, type Inadimplente } from './fechamento'
import { ordenarPorPrazo, prazoChamado } from './chamados'

const l = (tipo: 'entrada' | 'saida', categoria: string, valor: number, estorno = false): LancamentoGanho =>
  ({ tipo, categoria, valor, realizadoEm: '2026-12-05', estorno })

describe('quanto a imobiliária ganhou', () => {
  it('separa o que é da imobiliária do dinheiro de terceiros (multa e juros são do proprietário)', () => {
    expect(grupoDaCategoria('entrada', 'taxa_administracao')).toBe('receita_propria')
    expect(grupoDaCategoria('entrada', 'honorarios_venda')).toBe('receita_propria')
    expect(grupoDaCategoria('entrada', 'aluguel_recebido')).toBe('entrada_terceiros')
    expect(grupoDaCategoria('entrada', 'multa_juros')).toBe('entrada_terceiros')
    expect(grupoDaCategoria('saida', 'repasse_proprietario')).toBe('saida_terceiros')
    expect(grupoDaCategoria('saida', 'despesa_proprietario')).toBe('saida_terceiros')
    expect(grupoDaCategoria('saida', 'comissao_corretor')).toBe('despesa_propria')
    expect(grupoDaCategoria('saida', 'mensalidade_bid')).toBe('despesa_propria')
  })
  it('soma, desconta estornos e ordena as receitas', () => {
    const r = resumirGanhos([
      l('entrada', 'taxa_administracao', 250), l('entrada', 'taxa_administracao', 300),
      l('entrada', 'honorarios_locacao', 1000), l('entrada', 'honorarios_locacao', 1000), l('entrada', 'honorarios_locacao', 1000, true),
      l('entrada', 'aluguel_recebido', 2250), l('entrada', 'multa_juros', 40.5),
      l('saida', 'repasse_proprietario', 2290.5), l('saida', 'comissao_corretor', 400), l('saida', 'tarifas_bancarias', 9.9),
    ])
    expect(r).toEqual({
      receitaPropria: 1550, despesaPropria: 409.9, resultado: 1140.1,
      entradaTerceiros: 2290.5, saidaTerceiros: 2290.5,
      receitas: [{ categoria: 'honorarios_locacao', valor: 1000 }, { categoria: 'taxa_administracao', valor: 550 }],
    })
  })
  it('mês em andamento compara até o mesmo dia; mês encerrado compara inteiro', () => {
    expect(periodosComparados('2026-12', '2026-12-11')).toEqual({
      atual: { de: '2026-12-01', ate: '2026-12-11' }, anterior: { de: '2026-11-01', ate: '2026-11-11' }, ateDia: 11,
    })
    expect(periodosComparados('2027-03', '2027-03-30').anterior).toEqual({ de: '2027-02-01', ate: '2027-02-28' })
    expect(periodosComparados('2027-01', '2027-01-15').anterior.de).toBe('2026-12-01')
    expect(periodosComparados('2026-11', '2026-12-11')).toEqual({
      atual: { de: '2026-11-01', ate: '2026-11-30' }, anterior: { de: '2026-10-01', ate: '2026-10-31' }, ateDia: null,
    })
  })
  it('variação em %', () => {
    expect(variacao(150, 100)).toBe(50)
    expect(variacao(50, 100)).toBe(-50)
    expect(variacao(10, 0)).toBeNull()
  })
})

describe('inadimplência por faixa de atraso', () => {
  const x = (dias: number, total: number) => ({ dias, total } as Inadimplente)
  it('agrupa nas 4 faixas', () => {
    const f = faixasInadimplencia([x(1, 100), x(5, 50), x(6, 10), x(30, 10), x(31, 7), x(90, 3), x(91, 1000)])
    expect(f.map((g) => [g.rotulo, g.qtd, g.total])).toEqual([
      ['1 a 5 dias', 2, 150], ['6 a 30 dias', 2, 20], ['31 a 90 dias', 2, 10], ['Mais de 90 dias', 1, 1000],
    ])
  })
  it('lista vazia: faixas zeradas', () => {
    expect(faixasInadimplencia([]).every((g) => g.qtd === 0 && g.total === 0)).toBe(true)
  })
})

describe('prazo dos chamados', () => {
  const AGORA = new Date('2026-12-11T15:00:00Z')
  const ch = (urgencia: string, criado: string, status = 'aberto') => ({ urgencia, status, created_at: `${criado}T13:00:00Z` })
  it('prazo pela urgência', () => {
    expect(prazoChamado(ch('urgente', '2026-12-11'), AGORA)).toMatchObject({ ate: '2026-12-12', dias: 1, rotulo: 'Prazo: amanhã', atrasado: false })
    expect(prazoChamado(ch('media', '2026-12-04'), AGORA)).toMatchObject({ dias: 0, rotulo: 'Prazo: hoje' })
    expect(prazoChamado(ch('baixa', '2026-12-10'), AGORA)).toMatchObject({ ate: '2026-12-25', rotulo: 'Prazo: 25/12' })
    expect(prazoChamado(ch('alta', '2026-12-01'), AGORA)).toMatchObject({ dias: -7, atrasado: true, rotulo: 'Atrasado há 7 dias' })
  })
  it('urgência desconhecida vale como média; concluído e recusado não têm prazo', () => {
    expect(prazoChamado(ch('xyz', '2026-12-10'), AGORA).ate).toBe('2026-12-17')
    expect(prazoChamado(ch('urgente', '2026-12-01', 'concluido'), AGORA)).toMatchObject({ dias: null, atrasado: false, rotulo: '' })
    expect(prazoChamado(ch('urgente', '2026-12-01', 'recusado'), AGORA).dias).toBeNull()
  })
  it('ordena: atrasados, depois prazo mais perto, terminados no fim', () => {
    const a = { id: 'a', ...ch('baixa', '2026-12-10') }
    const b = { id: 'b', ...ch('alta', '2026-12-01') }
    const c = { id: 'c', ...ch('urgente', '2026-12-01', 'concluido') }
    const d = { id: 'd', ...ch('urgente', '2026-12-11') }
    expect(ordenarPorPrazo([a, c, d, b], AGORA).map((x) => x.id)).toEqual(['b', 'd', 'a', 'c'])
  })
})
