import { describe, expect, it } from 'vitest'
import { diasEntre, dispensar, filtrarHoje, montarItens, podarDispensas, somarDias, type DadosHoje } from './hoje'

// 10/12/2026 10:00 em Sao Paulo (13:00 UTC)
const AGORA = new Date('2026-12-10T13:00:00Z')
const sp = (dia: string, hora = '10:00') => new Date(`${dia}T${hora}:00-03:00`).toISOString()

const base: DadosHoje = {
  leads: [
    { id: 'L1', cliente_nome: 'Ana Paula', cliente_phone: '(47) 99999-0001', created_at: sp('2026-11-20'), ultima_interacao_em: sp('2026-12-05') },
    { id: 'L2', cliente_nome: 'Bruno', cliente_phone: null, created_at: sp('2026-12-09'), ultima_interacao_em: null },
    { id: 'L3', cliente_nome: 'Carla', cliente_phone: '47999990003', created_at: sp('2026-11-01'), ultima_interacao_em: sp('2026-11-02'), perdida_em: sp('2026-11-03') },
    { id: 'L4', cliente_nome: 'Davi', cliente_phone: '47999990004', created_at: sp('2026-11-01'), ultima_interacao_em: sp('2026-11-02') },
  ],
  followUps: [{ id: 'F1', solicitacao_id: 'L4', cliente_nome: 'Davi Souza', cliente_phone: '47999990004', agendado_para: sp('2026-12-09') }],
  visitas: [
    { id: 'V1', agendada_para: sp('2026-12-09', '15:00'), status: 'agendada', cliente_nome: 'Eva', imovel_titulo: 'Casa Centro' },
    { id: 'V2', agendada_para: sp('2026-12-10', '16:30'), status: 'agendada', imovel_titulo: 'Apto Vila' },
    { id: 'V3', agendada_para: sp('2026-12-13', '09:00'), status: 'agendada' },
    { id: 'V4', agendada_para: sp('2026-12-08'), status: 'realizada' },
  ],
  propostas: [
    { id: 'P1', validade: '2026-12-11', status: 'enviada', valor: 450000, imovel_titulo: 'Casa Centro' },
    { id: 'P2', validade: '2026-12-15', status: 'contraproposta', valor: 300000 },
    { id: 'P3', validade: '2026-12-09', status: 'enviada', valor: 1 },
    { id: 'P4', validade: '2026-12-10', status: 'aceita', valor: 1 },
  ],
  parcelas: [
    { id: 'C1', data_vencimento: '2026-12-05', status: 'aberto', valor: 2500 },
    { id: 'C2', data_vencimento: '2026-12-10', status: 'aberto', valor: 2500 },
    { id: 'C3', data_vencimento: '2026-12-01', status: 'pago', valor: 2500 },
  ],
  negociacoes: [
    { id: 'N1', coluna: 'Fechamento', titulo: 'Casa Centro', checklist: { matricula_atualizada: true }, tipos_documentos: ['certidoes_proprietario'] },
    { id: 'N2', coluna: 'Match', checklist: null, tipos_documentos: [] },
    { id: 'N3', coluna: 'Proposta', checklist: { matricula_atualizada: true, certidoes_proprietario: true, docs_comprador: true, contrato_elaborado: true, contrato_assinado: true, registro_cartorio: true }, tipos_documentos: [] },
  ],
}

const tipos = (l: { tipo: string }[]) => l.map((i) => i.tipo)

describe('datas', () => {
  it('soma e conta dias', () => {
    expect(somarDias('2026-12-30', 3)).toBe('2027-01-02')
    expect(diasEntre('2026-12-05', '2026-12-10')).toBe(5)
  })
})

describe('montarItens', () => {
  const itens = montarItens(base, AGORA)
  const por = (chave: string) => itens.find((i) => i.chave.startsWith(chave))

  it('visita que passou sem retorno, visita de hoje e visita proxima', () => {
    expect(por('visita:V1')).toMatchObject({ tipo: 'visita_sem_retorno', quando: '2026-12-10' })
    expect(por('visita:V1')!.motivo).toContain('Casa Centro com Eva')
    expect(por('visita:V2')).toMatchObject({ tipo: 'visita_hoje', titulo: 'Visita às 16:30' })
    expect(por('visita:V3')).toMatchObject({ tipo: 'visita_proxima', quando: '2026-12-13' })
    expect(por('visita:V4')).toBeUndefined()
  })
  it('proposta: aviso 2 dias antes; vencida ou respondida fica de fora', () => {
    expect(por('proposta:P1')).toMatchObject({ quando: '2026-12-10', titulo: 'Proposta vence em 1 dia' })
    expect(por('proposta:P2')).toMatchObject({ quando: '2026-12-13' })
    expect(por('proposta:P3')).toBeUndefined()
    expect(por('proposta:P4')).toBeUndefined()
  })
  it('cobranca so atrasada e em aberto', () => {
    expect(por('cobranca:C1')).toMatchObject({ titulo: 'Cobrança atrasada há 5 dias' })
    expect(por('cobranca:C2')).toBeUndefined()
    expect(por('cobranca:C3')).toBeUndefined()
  })
  it('retorno combinado atrasado com WhatsApp', () => {
    const f = por('retorno:F1')!
    expect(f).toMatchObject({ tipo: 'retorno_combinado', quando: '2026-12-10', titulo: 'Retorno combinado com Davi' })
    expect(f.acao).toMatchObject({ externo: true, rotulo: 'Mandar mensagem' })
    expect(f.acao.href).toContain('wa.me/5547999990004')
  })
  it('lead parado: 3+ dias; novo entra depois; perdido e com retorno marcado ficam de fora', () => {
    expect(por('lead:L1')).toMatchObject({ quando: '2026-12-10', motivo: 'Sem contato há 5 dias' })
    expect(por('lead:L2')).toMatchObject({ quando: '2026-12-12' })
    expect(por('lead:L2')!.acao.href).toBe('/crm?aba=leads') // sem telefone
    expect(por('lead:L3')).toBeUndefined()
    expect(por('lead:L4')).toBeUndefined()
  })
  it('documentos so em Proposta/Fechamento e se faltar algo', () => {
    expect(por('documentos:N1')).toMatchObject({ titulo: 'Faltam 4 itens de documentação' })
    expect(por('documentos:N1')!.motivo).toContain('Documentos do comprador')
    expect(por('documentos:N2')).toBeUndefined()
    expect(por('documentos:N3')).toBeUndefined()
  })
  it('lista vazia nao quebra', () => {
    expect(montarItens({}, AGORA)).toEqual([])
  })
})

describe('filtrarHoje', () => {
  const itens = montarItens(base, AGORA)
  it('hoje: prioridade fixa, sem os da semana', () => {
    expect(tipos(filtrarHoje(itens, 'hoje', {}, AGORA))).toEqual([
      'visita_hoje', 'visita_sem_retorno', 'proposta_vencendo', 'cobranca_atrasada', 'retorno_combinado', 'lead_parado', 'documento_faltando',
    ])
  })
  it('semana inclui os proximos 7 dias', () => {
    const s = filtrarHoje(itens, 'semana', {}, AGORA)
    expect(s.map((i) => i.chave)).toEqual(expect.arrayContaining(['visita:V3:2026-12-13', 'proposta:P2:2026-12-15']))
    expect(s.length).toBe(10) // limite
  })
  it('no maximo 10', () => {
    const muitos = montarItens({ parcelas: Array.from({ length: 15 }, (_, i) => ({ id: `X${i}`, data_vencimento: '2026-12-01', status: 'aberto', valor: 1 })) }, AGORA)
    expect(filtrarHoje(muitos, 'hoje', {}, AGORA)).toHaveLength(10)
  })
  it('feito some; adiado volta no dia seguinte; mudar a situacao traz de volta', () => {
    let d = dispensar({}, 'cobranca:C1', 'feito', AGORA)
    d = dispensar(d, 'lead:L1:2026-12-05', 'adiar', AGORA)
    const hoje = filtrarHoje(itens, 'hoje', d, AGORA).map((i) => i.chave)
    expect(hoje).not.toContain('cobranca:C1')
    expect(hoje).not.toContain('lead:L1:2026-12-05')
    const amanha = new Date('2026-12-11T13:00:00Z')
    const depois = filtrarHoje(montarItens(base, amanha), 'hoje', d, amanha).map((i) => i.chave)
    expect(depois).toContain('lead:L1:2026-12-05')
    expect(depois).not.toContain('cobranca:C1')
    // novo contato no lead L1 muda a chave: o "adiar" antigo nao vale mais
    const novo = montarItens({ leads: [{ ...base.leads![0], ultima_interacao_em: sp('2026-12-06') }] }, AGORA)
    expect(novo[0].chave).toBe('lead:L1:2026-12-06')
  })
  it('poda dispensas com mais de 30 dias e ignora lixo', () => {
    const d = podarDispensas({ velho: { ate: null, em: '2026-10-01' }, novo: { ate: null, em: '2026-12-01' }, lixo: null as never }, AGORA)
    expect(Object.keys(d)).toEqual(['novo'])
  })
})

describe('contratos de locação no Hoje (0041)', () => {
  const ct = { id: 'C1', cliente_nome: 'Maria Lima', tipo: 'locacao', status: 'ativo', garantia: 'Caução', data_inicio: '2025-03-01', data_fim: '2028-03-01', indice_reajuste: 'IPCA' }
  const itens = (c: Partial<typeof ct> & { reajusteAplicado?: boolean; entradaFeitos?: number }) =>
    montarItens({ contratos: [{ ...ct, ...c }] }, AGORA)

  it('locação em dia não gera item', () => {
    expect(itens({})).toEqual([])
  })
  it('fim do contrato: entra no Hoje nos últimos 30 dias, antes fica para a data certa', () => {
    const perto = itens({ data_fim: '2026-12-30' })
    expect(perto).toHaveLength(1)
    expect(perto[0]).toMatchObject({ tipo: 'contrato_terminando', titulo: 'Contrato de Maria termina em 20 dias', quando: '2026-12-10' })
    expect(perto[0].acao.href).toBe('/erp?aba=contratos&contrato=C1')
    expect(itens({ data_fim: '2027-02-01' })[0].quando).toBe('2027-01-02')
    expect(itens({ data_fim: '2026-12-01' })[0].titulo).toBe('Contrato de Maria já terminou')
  })
  it('reajuste: aparece 15 dias antes e some depois de aplicado', () => {
    const r = itens({ data_inicio: '2024-12-20' })
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ tipo: 'contrato_reajuste', quando: '2026-12-10', chave: 'contrato_reajuste:C1:2026-12-20' })
    expect(itens({ data_inicio: '2025-01-05' })[0].quando).toBe('2026-12-21')
    expect(itens({ data_inicio: '2024-12-20', reajusteAplicado: true })).toEqual([])
  })
  it('checklist de entrada só em contrato recente', () => {
    const r = itens({ data_inicio: '2026-11-15', data_fim: '2029-11-15', entradaFeitos: 7 })
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ tipo: 'contrato_checklist', motivo: 'Faltam 3 itens', chave: 'contrato_checklist:C1:3' })
  })
  it('contratos ficam depois das tarefas do dia na prioridade', () => {
    const lista = filtrarHoje(montarItens({ ...base, contratos: [{ ...ct, data_fim: '2026-12-20' }] }, AGORA), 'hoje', {}, AGORA)
    expect(lista[lista.length - 1].tipo === 'contrato_terminando' || lista.length === 10).toBe(true)
  })
})
