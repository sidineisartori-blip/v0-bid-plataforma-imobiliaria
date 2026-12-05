import { describe, expect, it } from 'vitest'
import {
  ehMotivoReabertura, gerarCsv, inicioDoFluxo, maiorDoFluxo, montarRelatorio, nomeDoCsv, podeFecharMes,
  rotuloMotivoReabertura, totalInadimplencia, type Inadimplente, type LinhaResumo,
} from './fechamento'

describe('fechamento do mês', () => {
  it('só fecha mês que já terminou', () => {
    expect(podeFecharMes('2026-11', '2026-12-05')).toBe(true)
    expect(podeFecharMes('2026-12', '2026-12-05')).toBe(false)
    expect(podeFecharMes('2027-01', '2026-12-05')).toBe(false)
  })

  it('motivos de reabertura em lista fixa', () => {
    expect(ehMotivoReabertura('valor_errado')).toBe(true)
    expect(ehMotivoReabertura('qualquer')).toBe(false)
    expect(rotuloMotivoReabertura('conciliacao')).toMatch(/banco/)
  })

  it('relatório: receitas, despesas, resultado e grupos por categoria', () => {
    const l: LinhaResumo[] = [
      { tipo: 'entrada', categoria: 'taxa_administracao', realizado: 300, emAberto: 0, qtd: 2 },
      { tipo: 'entrada', categoria: 'honorarios_venda', realizado: 18000, emAberto: 5000, qtd: 2 },
      { tipo: 'saida', categoria: 'comissao_corretor', realizado: 9000, emAberto: 0, qtd: 1 },
      { tipo: 'saida', categoria: 'aluguel_escritorio', realizado: 0, emAberto: 1500, qtd: 1 },
      { tipo: 'saida', categoria: 'outra_despesa', realizado: 0, emAberto: 0, qtd: 2 },
    ]
    const r = montarRelatorio(l)
    expect(r.receitas).toBe(18300)
    expect(r.despesas).toBe(9000)
    expect(r.resultado).toBe(9300)
    expect(r.receitasEmAberto).toBe(5000)
    expect(r.despesasEmAberto).toBe(1500)
    expect(r.entradas.map((g) => g.categoria)).toEqual(['honorarios_venda', 'taxa_administracao'])
    expect(r.entradas[0].rotulo).toBe('Honorários de venda')
    // categoria que zerou (lançado e estornado no mês) some da lista
    expect(r.saidas.map((g) => g.categoria)).toEqual(['comissao_corretor', 'aluguel_escritorio'])
  })

  it('fluxo: janela de 6 meses e escala das barras', () => {
    expect(inicioDoFluxo('2026-12')).toBe('2026-07')
    expect(inicioDoFluxo('2026-03')).toBe('2025-10')
    expect(maiorDoFluxo([])).toBe(1)
    expect(maiorDoFluxo([{ mes: '2026-12', entradas: 100, saidas: 50, entradasPrevistas: 20, saidasPrevistas: 300 }])).toBe(350)
  })

  it('total da inadimplência', () => {
    const i = (total: number): Inadimplente => ({
      parcelaId: 'p', contratoId: 'c', tipo: 'aluguel', cliente: 'Ana', competencia: '2026-11-01',
      vencimento: '2026-11-10', dias: 25, valor: 1000, multa: 20, juros: 8.33, total,
    })
    expect(totalInadimplencia([i(1028.33), i(500.1)])).toBe(1528.43)
  })

  it('CSV para o Excel: BOM, ponto e vírgula, vírgula decimal e sinal', () => {
    const csv = gerarCsv([
      { data: '2026-11-03', tipo: 'entrada', categoria: 'honorarios_venda', descricao: 'Venda; apto 12', valor: 18000, conta: 'Conta principal', estorno: false },
      { data: '2026-11-04', tipo: 'saida', categoria: 'comissao_corretor', descricao: 'Comissão "Ana"', valor: 9000.5, conta: 'Conta principal', estorno: false },
      { data: '2026-11-05', tipo: 'entrada', categoria: 'outra_receita', descricao: '=SOMA(A1)', valor: 50, conta: 'Caixa', estorno: true },
    ])
    expect(csv.startsWith('﻿Data;Tipo;Categoria;Descrição;Conta;Valor\r\n')).toBe(true)
    const linhas = csv.slice(1).trim().split('\r\n')
    expect(linhas[1]).toBe('03/11/2026;Entrada;Honorários de venda;"Venda; apto 12";Conta principal;18000,00')
    expect(linhas[2]).toBe('04/11/2026;Saída;Comissão de corretor;"Comissão ""Ana""";Conta principal;-9000,50')
    expect(linhas[3]).toBe("05/11/2026;Estorno;Outra receita;'=SOMA(A1);Caixa;-50,00")
    expect(nomeDoCsv('2026-11')).toBe('bid-caixa-2026-11.csv')
  })
})

describe('mensagens do banco sobre o fechamento', () => {
  it('voltam acentuadas', async () => {
    const { acentuar } = await import('@/modules/core/equipe/regras/equipe')
    expect(acentuar('Este mes esta fechado. Corrija com um lancamento no mes aberto.'))
      .toBe('Este mês está fechado. Corrija com um lançamento no mês aberto.')
    expect(acentuar('So da para fechar um mes que ja terminou.')).toBe('Só dá para fechar um mês que já terminou.')
    expect(acentuar('Somente o dono reabre um mes fechado.')).toBe('Somente o dono reabre um mês fechado.')
    expect(acentuar('Este mes ja esta fechado.')).toBe('Este mês já está fechado.')
  })
})
