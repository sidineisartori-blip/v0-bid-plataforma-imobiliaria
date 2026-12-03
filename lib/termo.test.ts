import { describe, expect, it } from 'vitest'
import { gerarTermoParceria, type DadosTermo } from './termo'

const base: DadosTermo = {
  parceriaId: 'p1', matchId: 'm1', score: 90,
  proponente: { nome: 'Ana Lima', creci: '123', aceiteEm: '2026-12-03T10:00:00Z' },
  receptor: { nome: 'Bia Souza', creci: null, aceiteEm: '2026-12-03T11:00:00Z' },
  imovel: { titulo: 'Casa', tipo: 'Casa', bairro: 'Centro', cidade: 'Jacarezinho', negocio: 'Venda' },
  comissaoSplit: '60/40', responsavel: 'Receptor', prazoDias: 60, observacoes: null, geradoEm: '2026-12-03T12:00:00Z',
}

describe('termo de parceria', () => {
  it('usa os termos finais e o nome do responsavel', () => {
    const t = gerarTermoParceria({ ...base, rodadas: 2 })
    expect(t).toContain('60% para o Proponente e 40% para o Receptor')
    expect(t).toContain('o Corretor Receptor (Bia Souza)')
    expect(t).toContain('vigora por 60 dias')
    expect(t).toContain('aceitos após 2 contrapropostas registradas na plataforma')
  })
  it('sem contraproposta nao cita rodadas; valor antigo "Proponente (eu)" vira o nome', () => {
    const t = gerarTermoParceria({ ...base, responsavel: 'Proponente (eu)' })
    expect(t).not.toContain('contraproposta')
    expect(t).toContain('o Corretor Proponente (Ana Lima)')
  })
})
