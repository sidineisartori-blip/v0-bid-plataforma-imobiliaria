import { describe, expect, it } from 'vitest'
import { agruparFollowUps, linkWhatsApp, type FollowUpAgenda } from './agenda'

function fu(id: string, agendado_para: string, status = 'pendente'): FollowUpAgenda {
  return { id, solicitacao_id: null, cliente_nome: id, cliente_phone: null, tipo_negocio: null, cidade: null, agendado_para, status, contador: 1 }
}

describe('agenda: follow-ups', () => {
  // 2026-12-02 10:00 em Sao Paulo (UTC-3)
  const agora = new Date('2026-12-02T13:00:00Z')

  it('separa atrasados, hoje e semana pelo dia de Sao Paulo', () => {
    const g = agruparFollowUps([
      fu('atrasado', '2026-12-02T12:00:00Z'),
      fu('hoje-noite', '2026-12-03T02:30:00Z'), // 23:30 do dia 2 em SP
      fu('amanha', '2026-12-03T12:00:00Z'),
      fu('daqui-7', '2026-12-09T12:00:00Z'),
      fu('daqui-10', '2026-12-12T12:00:00Z'),
      fu('enviado', '2026-12-02T15:00:00Z', 'enviado'),
    ], agora)
    expect(g.atrasados.map((f) => f.id)).toEqual(['atrasado'])
    expect(g.hoje.map((f) => f.id)).toEqual(['hoje-noite'])
    expect(g.semana.map((f) => f.id)).toEqual(['amanha', 'daqui-7'])
  })

  it('monta link do WhatsApp', () => {
    expect(linkWhatsApp('(47) 99999-0000')).toBe('https://wa.me/5547999990000')
    expect(linkWhatsApp('+55 47 99999-0000', 'Oi')).toBe('https://wa.me/5547999990000?text=Oi')
    expect(linkWhatsApp('123')).toBeNull()
    expect(linkWhatsApp(null)).toBeNull()
  })
})
