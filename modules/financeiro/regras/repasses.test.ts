import { describe, expect, it } from 'vitest'
import {
  ehCategoriaDespesa, mensagemExtrato, resumoRepasses, rotuloDespesa, situacaoRepasse, type RepasseTela,
} from './repasses'

const base: RepasseTela = {
  id: 'r1', contratoId: 'c1', competencia: '2026-12-01', aluguel: 2000, encargos: 0, taxaPct: 10, taxa: 200,
  despesas: 150, liquido: 1650, status: 'pendente', recebidoEm: '2026-12-04', previstoPara: '2026-12-09',
  dataRepasse: null, inquilino: 'Ana Souza', proprietario: 'Carlos Lima', proprietarioWhatsapp: '47999990000',
  proprietarioToken: 't', imovel: 'Apto Centro',
}

describe('categorias de despesa', () => {
  it('lista fixa com rótulos', () => {
    expect(ehCategoriaDespesa('iptu')).toBe(true)
    expect(ehCategoriaDespesa('luz')).toBe(false)
    expect(rotuloDespesa('condominio')).toBe('Condomínio')
    expect(rotuloDespesa('xyz')).toBe('Despesa')
  })
})

describe('resumoRepasses', () => {
  it('soma pendentes, feitos e a taxa (exemplo do plano: 2000 − 200 − 150 = 1650)', () => {
    const k = resumoRepasses([base, { ...base, id: 'r2', status: 'realizado', liquido: 1800, taxa: 200 }])
    expect(k).toEqual({ aRepassar: 1650, qtdARepassar: 1, repassado: 1800, qtdRepassado: 1, taxa: 400 })
  })
})

describe('situacaoRepasse', () => {
  it('compara a data prevista com hoje', () => {
    expect(situacaoRepasse(base, '2026-12-08')).toBe('futuro')
    expect(situacaoRepasse(base, '2026-12-09')).toBe('hoje')
    expect(situacaoRepasse(base, '2026-12-10')).toBe('atrasado')
    expect(situacaoRepasse({ ...base, status: 'realizado' }, '2026-12-10')).toBe('feito')
  })
})

describe('mensagemExtrato', () => {
  it('monta a conta do repasse com as despesas e o link', () => {
    const m = mensagemExtrato(base, [{ categoria: 'iptu', descricao: 'parcela 1', valor: 150 }], 'https://x/portal')
    expect(m).toMatch(/^Olá, Carlos!/)
    expect(m).toMatch(/Dezembro de 2026/)
    expect(m).toMatch(/Taxa de administração \(10%\): - R\$\s200,00/)
    expect(m).toMatch(/IPTU - parcela 1: - R\$\s150,00/)
    expect(m).toMatch(/Valor do repasse: R\$\s1\.650,00/)
    expect(m).toMatch(/Previsto para 09\/12\/2026/)
    expect(m).toMatch(/https:\/\/x\/portal/)
  })
  it('repasse feito mostra a data e os encargos', () => {
    const m = mensagemExtrato({ ...base, status: 'realizado', dataRepasse: '2026-12-10', encargos: 46.67 }, [], null)
    expect(m).toMatch(/Multa e juros: \+ R\$\s46,67/)
    expect(m).toMatch(/Repassado em 10\/12\/2026/)
  })
})

describe('descrições do banco no Extrato', () => {
  it('ganham acento na tela', async () => {
    const { acentuar } = await import('@/modules/core/equipe/regras/equipe')
    expect(acentuar('Taxa de administracao 12/2026 - Ana')).toBe('Taxa de administração 12/2026 - Ana')
    expect(acentuar('IPTU (proprietario de Ana)')).toBe('IPTU (proprietário de Ana)')
    expect(acentuar('O repasse deste aluguel ja foi feito. Desfaca o repasse antes.')).toBe('O repasse deste aluguel já foi feito. Desfaça o repasse antes.')
  })
})
