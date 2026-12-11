// Fixa o comportamento ATUAL de score, distribuicao, areas, tipos de imovel,
// autorizacao e vencimentos. Mudar regra exige aprovacao do usuario.
import { describe, expect, it } from 'vitest'
import { calcularScoreCorretor, type EntradaScore } from './score'
import { fatorCota } from './distribuicao'
import { areasDoCorretor, proximidade, cidadePrincipal } from './areas'
import { categoriaDoTipo, regrasDoTipo, limparPorTipo } from './tipos-imovel'
import { camposFaltando, diasValidade, hashAceite } from './autorizacao'
import { calcVencimento, calcReajuste } from './vencimento'
import { normalizarEtapa, ETAPAS } from './kanban'

const base: EntradaScore = {
  matchesParticipados: 0, matchesAceitos: 0, fechamentos: 0, ativos: 10, leadsSlug: 0,
  maxVolumeCidade: 10, notasClientes: [], strikes: 0, bloqueadoAte: null,
}

describe('score do corretor (PRD 6)', () => {
  it('A e Q neutros (50) sem historico; V relativo ao maior da cidade', () => {
    const r = calcularScoreCorretor(base)
    expect(r).toMatchObject({ A: 50, V: 100, Q: 50, score: 62.5, bloqueado: false })
  })
  it('aproveitamento so conta a partir de 5 matches', () => {
    expect(calcularScoreCorretor({ ...base, matchesParticipados: 4, matchesAceitos: 4, fechamentos: 4 }).A).toBe(50)
    expect(calcularScoreCorretor({ ...base, matchesParticipados: 5, matchesAceitos: 4, fechamentos: 2 }).A).toBe(50)
    expect(calcularScoreCorretor({ ...base, matchesParticipados: 5, matchesAceitos: 4, fechamentos: 4 }).A).toBe(100)
  })
  it('qualidade: nota 1-5 convertida para 0-100', () => {
    expect(calcularScoreCorretor({ ...base, notasClientes: [5, 5] }).Q).toBe(100)
    expect(calcularScoreCorretor({ ...base, notasClientes: [1] }).Q).toBe(0)
  })
  it('1 strike reduz 30%; bloqueio vigente zera', () => {
    expect(calcularScoreCorretor({ ...base, strikes: 1 }).score).toBe(43.8)
    const futuro = new Date(Date.now() + 86400000).toISOString()
    expect(calcularScoreCorretor({ ...base, strikes: 2, bloqueadoAte: futuro })).toMatchObject({ score: 0, bloqueado: true })
  })
})

describe('distribuicao: fator da cota 2x', () => {
  it('cai com o tempo sem atualizar o inventario', () => {
    expect([fatorCota(0), fatorCota(29), fatorCota(30), fatorCota(59), fatorCota(60), fatorCota(89), fatorCota(90)])
      .toEqual([2, 2, 1, 1, 0.5, 0.5, 0])
  })
})

describe('areas de atuacao', () => {
  const areas = areasDoCorretor({ areas_atuacao: [{ cidade: 'Jacarezinho', toda: false, bairros: ['Centro'] }, { cidade: 'Ourinhos', toda: true, bairros: [] }] })
  it('bairro declarado = 2, cidade atendida = 1, fora = 0', () => {
    expect(proximidade(areas, 'Jacarezinho', 'Centro')).toBe(2)
    expect(proximidade(areas, 'Jacarezinho', 'Vila Setti')).toBe(1)
    expect(proximidade(areas, 'Ourinhos', null)).toBe(1)
    expect(proximidade(areas, 'Cambará', null)).toBe(0)
  })
  it('cai para os campos antigos e a primeira cidade e a principal', () => {
    const antigos = areasDoCorretor({ city: 'Jacarezinho', bairros_atuacao: [] })
    expect(antigos).toEqual([{ cidade: 'Jacarezinho', toda: true, bairros: [] }])
    expect(cidadePrincipal(areas)).toBe('Jacarezinho')
  })
})

describe('tipos de imovel', () => {
  it('categoria pelo nome, inclusive tipos criados pelo corretor', () => {
    expect(['Casa', 'Terreno', 'Lote', 'Sala Comercial', 'Barracão', 'Chácara / Sítio', 'Área rural', 'Outro'].map(categoriaDoTipo))
      .toEqual(['residencial', 'terreno', 'terreno', 'comercial', 'comercial', 'rural', 'rural', 'residencial'])
  })
  it('terreno nao tem comodos; comercial nao tem quartos', () => {
    expect(regrasDoTipo('Terreno')).toMatchObject({ quartos: false, banheiros: false, vagas: false, piscina: false })
    expect(regrasDoTipo('Loja')).toMatchObject({ quartos: false, banheiros: true, vagas: true })
  })
  it('limparPorTipo zera o que nao se aplica', () => {
    expect(limparPorTipo('Terreno', { quartos: 3, piscina: true }, { quartos: 'quartos', piscina: 'piscina' })).toEqual({ quartos: 0, piscina: false })
  })
})

describe('autorizacao do proprietario', () => {
  it('lista os campos obrigatorios que faltam', () => {
    const faltando = camposFaltando({ prop_nome: '', cidade: '', valor: 0 } as never)
    expect(faltando).toEqual(expect.arrayContaining(['nome do proprietário', 'endereço completo', 'matrícula do imóvel', 'valor', 'percentual de honorários', 'prazo de validade']))
  })
  it('validade padrao de 90 dias', () => {
    expect(diasValidade(null)).toBe(90)
    expect(diasValidade('120 dias')).toBe(120)
  })
  it('hash do aceite e deterministico', () => {
    expect(hashAceite('texto', 'Fulano', '2026-01-01')).toBe(hashAceite('texto', 'Fulano', '2026-01-01'))
    expect(hashAceite('texto', 'Fulano', '2026-01-01')).not.toBe(hashAceite('texto', 'Beltrano', '2026-01-01'))
  })
})

describe('vencimentos e reajuste (ERP)', () => {
  // Data local (AAAA-MM-DD), como a regra: toISOString() usa UTC e quebrava o teste das 21h a meia-noite em Brasilia
  const local = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
  const emDias = (d: number) => { const x = new Date(); x.setDate(x.getDate() + d); return local(x) }
  it('estados de vencimento', () => {
    expect(calcVencimento(emDias(0)).status).toBe('vence_hoje')
    expect(calcVencimento(emDias(1)).status).toBe('vence_amanha')
    expect(calcVencimento(emDias(5)).status).toBe('vence_em_breve')
    expect(calcVencimento(emDias(20)).status).toBe('a_vencer')
    expect(calcVencimento(emDias(60)).status).toBe('ok')
  })
  it('vencido mostra atraso (bug corrigido: antes caia em "vence em breve" com dias negativos)', () => {
    expect(calcVencimento(emDias(-2)).status).toBe('atrasado_leve')
    expect(calcVencimento(emDias(-10)).status).toBe('atrasado')
    expect(calcVencimento(emDias(-40)).status).toBe('atrasado_grave')
  })
  it('reajuste quando o aniversario do contrato esta a ate 30 dias', () => {
    const inicio = new Date(); inicio.setFullYear(inicio.getFullYear() - 1); inicio.setDate(inicio.getDate() + 10)
    expect(calcReajuste(local(inicio), 'IPCA')).toMatchObject({ precisaReajuste: true, diasParaAniversario: 10 })
  })
})

describe('kanban', () => {
  it('cinco etapas do PRD e rotulos antigos normalizados', () => {
    expect(ETAPAS).toEqual(['Match', 'Contato', 'Visita', 'Proposta', 'Fechamento'])
    expect(normalizarEtapa('Proposta Enviada')).toBe('Proposta')
    expect(normalizarEtapa('Concluído')).toBe('Fechamento')
  })
})

describe('vencimento no fuso de Brasilia (RSK-10)', () => {
  // 22h de 10/12 em Brasilia = 01h de 11/12 em UTC (o servidor da Vercel)
  const as22h = new Date('2026-12-11T01:00:00Z')
  it('hoje e o dia de Brasilia, nao o de UTC', () => {
    expect(calcVencimento('2026-12-10', as22h).status).toBe('vence_hoje')
    expect(calcVencimento('2026-12-11', as22h).status).toBe('vence_amanha')
    expect(calcVencimento('2026-12-09', as22h)).toMatchObject({ status: 'atrasado_leve', dias: -1 })
  })
  it('reajuste conta dias pelo calendario de Brasilia', () => {
    expect(calcReajuste('2024-12-20', 'IPCA', as22h)).toMatchObject({ precisaReajuste: true, diasParaAniversario: 10 })
    expect(calcReajuste('2024-12-10', 'IPCA', as22h)).toMatchObject({ diasParaAniversario: 0, label: 'Reajuste hoje (IPCA)' })
    expect(calcReajuste('2024-12-09', 'IPCA', as22h).diasParaAniversario).toBe(364)
  })
})
