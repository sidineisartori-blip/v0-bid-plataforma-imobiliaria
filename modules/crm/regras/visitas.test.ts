import { describe, expect, it } from 'vitest'
import { destinatariosAvisoVisita, situacaoNaAgenda, validarMudanca, validarNovaVisita } from './visitas'

const agora = new Date('2026-12-02T12:00:00Z')
const amanha = '2026-12-03T15:00:00Z'

describe('validarNovaVisita', () => {
  it('aceita visita valida ligada a lead', () => {
    expect(validarNovaVisita({ imovel_id: 'i', solicitacao_id: 's', agendada_para: amanha }, agora)).toBeNull()
  })
  it('exige imovel, vinculo e data', () => {
    expect(validarNovaVisita({ solicitacao_id: 's', agendada_para: amanha }, agora)).toMatch(/imóvel/)
    expect(validarNovaVisita({ imovel_id: 'i', agendada_para: amanha }, agora)).toMatch(/lead ou/)
    expect(validarNovaVisita({ imovel_id: 'i', negociacao_id: 'n' }, agora)).toMatch(/data/)
    expect(validarNovaVisita({ imovel_id: 'i', negociacao_id: 'n', agendada_para: 'xx' }, agora)).toMatch(/inválida/)
  })
  it('recusa datas antigas ou longe demais e duracao fora da faixa', () => {
    expect(validarNovaVisita({ imovel_id: 'i', negociacao_id: 'n', agendada_para: '2026-11-20T10:00:00Z' }, agora)).toMatch(/passou/)
    expect(validarNovaVisita({ imovel_id: 'i', negociacao_id: 'n', agendada_para: '2028-01-01T10:00:00Z' }, agora)).toMatch(/um ano/)
    expect(validarNovaVisita({ imovel_id: 'i', negociacao_id: 'n', agendada_para: amanha, duracao_min: 5 }, agora)).toMatch(/Duração/)
  })
  it('aceita visita de hoje mais cedo (registro posterior)', () => {
    expect(validarNovaVisita({ imovel_id: 'i', negociacao_id: 'n', agendada_para: '2026-12-02T09:00:00Z' }, agora)).toBeNull()
  })
})

describe('validarMudanca', () => {
  it('so muda visita agendada', () => {
    expect(validarMudanca('realizada', { status: 'cancelada', motivo_cancelamento: 'x' }, agora)).toMatch(/concluída/)
  })
  it('cancelar exige motivo', () => {
    expect(validarMudanca('agendada', { status: 'cancelada' }, agora)).toMatch(/motivo/)
    expect(validarMudanca('agendada', { status: 'cancelada', motivo_cancelamento: 'cliente desistiu' }, agora)).toBeNull()
  })
  it('interesse de 1 a 5', () => {
    expect(validarMudanca('agendada', { status: 'realizada', interesse: 6 }, agora)).toMatch(/1 a 5/)
    expect(validarMudanca('agendada', { status: 'realizada', interesse: 4 }, agora)).toBeNull()
  })
  it('remarcar valida a nova data', () => {
    expect(validarMudanca('agendada', { agendada_para: amanha }, agora)).toBeNull()
    expect(validarMudanca('agendada', { agendada_para: '2020-01-01T00:00:00Z' }, agora)).toMatch(/passou/)
    expect(validarMudanca('agendada', {}, agora)).toMatch(/Nada/)
  })
})

describe('situacaoNaAgenda', () => {
  it('separa proximas, aguardando resultado e concluidas', () => {
    expect(situacaoNaAgenda({ status: 'agendada', agendada_para: amanha }, agora)).toBe('proxima')
    expect(situacaoNaAgenda({ status: 'agendada', agendada_para: '2026-12-01T10:00:00Z' }, agora)).toBe('aguardando_resultado')
    expect(situacaoNaAgenda({ status: 'realizada', agendada_para: '2026-12-01T10:00:00Z' }, agora)).toBe('concluida')
  })
})

describe('destinatariosAvisoVisita', () => {
  const parceria = { corretor_proponente_id: 'A', corretor_receptor_id: 'B', dados_liberados: true }
  it('avisa o outro lado da parceria, nunca quem agendou', () => {
    expect(destinatariosAvisoVisita({ corretor_id: 'A', created_by: 'A', parceria })).toEqual(['B'])
  })
  it('avisa o responsavel quando outro agendou por ele', () => {
    expect(destinatariosAvisoVisita({ corretor_id: 'A', created_by: 'G', parceria: null })).toEqual(['A'])
  })
  it('sem dados liberados, o parceiro nao recebe', () => {
    expect(destinatariosAvisoVisita({ corretor_id: 'A', created_by: 'A', parceria: { ...parceria, dados_liberados: false } })).toEqual([])
  })
})
