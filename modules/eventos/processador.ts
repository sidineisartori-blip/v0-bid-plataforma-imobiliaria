import type { SupabaseClient } from '@supabase/supabase-js'
import type { Consumidor, Evento } from './tipos'
import { decidirAposFalha, textoErro } from './regras'
import { notificarCorretoresMatch } from './consumidores/notificar-corretores-match'
import { notificarVisitaAgendada } from './consumidores/notificar-visita-agendada'
import { notificarPropostaCriada } from './consumidores/notificar-proposta-criada'
import { notificarDemandaReativada } from './consumidores/notificar-demanda-reativada'
import { notificarMembroEntrou } from './consumidores/notificar-membro-entrou'
import { notificarAceite } from './consumidores/notificar-aceite'
import { gerarComissao } from './consumidores/gerar-comissao'
import { notificarComissaoConferida, notificarComissaoPaga } from './consumidores/notificar-comissao'
import { notificarCobranca } from './consumidores/notificar-cobranca'
import { notificarMesFechado } from './consumidores/notificar-fechamento'

/**
 * Processador do outbox (plano 13.3). Roda no servidor com o cliente admin:
 * cron /api/cron/eventos e, para nao atrasar avisos, logo apos o Instant Match.
 */

/** Consumidores registrados por tipo de evento. */
export const CONSUMIDORES: Record<string, Consumidor[]> = {
  'match.criado': [notificarCorretoresMatch],
  'visita.agendada': [notificarVisitaAgendada],
  'proposta.criada': [notificarPropostaCriada],
  'demanda.reativada': [notificarDemandaReativada],
  'membro.entrou': [notificarMembroEntrou],
  'aceite.registrado': [notificarAceite],
  'aceite.recusado': [notificarAceite],
  'negocio.fechado': [gerarComissao],
  'comissao.conferida': [notificarComissaoConferida],
  'comissao.paga': [notificarComissaoPaga],
  'cobranca.vencendo': [notificarCobranca],
  'cobranca.atrasada': [notificarCobranca],
  'pagamento.recebido': [notificarCobranca],
  'repasse.realizado': [notificarCobranca],
  'mes.fechado': [notificarMesFechado],
}

export interface ResultadoProcessamento {
  reservados: number
  processados: number
  reagendados: number
  falharam: number
}

async function processarUm(admin: SupabaseClient, evento: Evento): Promise<'processado' | 'reagendado' | 'falhou'> {
  const consumidores = CONSUMIDORES[evento.tipo] || []
  const { data: entregas } = await admin
    .from('eventos_entregas').select('consumidor, status, tentativas').eq('evento_id', evento.id)
  const feitas = new Set((entregas || []).filter((e) => e.status === 'processado').map((e) => e.consumidor as string))
  const tentativasDe = new Map((entregas || []).map((e) => [e.consumidor as string, e.tentativas as number]))

  const erros: string[] = []
  for (const c of consumidores) {
    if (feitas.has(c.nome)) continue // reprocessar so repete quem falhou
    const agora = new Date().toISOString()
    try {
      await c.executar(admin, evento)
      await admin.from('eventos_entregas').upsert(
        { evento_id: evento.id, consumidor: c.nome, status: 'processado', tentativas: (tentativasDe.get(c.nome) || 0) + 1, erro: null, updated_at: agora },
        { onConflict: 'evento_id,consumidor' })
    } catch (e) {
      const erro = textoErro(e)
      erros.push(`${c.nome}: ${erro}`)
      await admin.from('eventos_entregas').upsert(
        { evento_id: evento.id, consumidor: c.nome, status: 'falhou', tentativas: (tentativasDe.get(c.nome) || 0) + 1, erro, updated_at: agora },
        { onConflict: 'evento_id,consumidor' })
    }
  }

  const agora = new Date()
  if (!erros.length) {
    await admin.from('eventos_outbox').update({
      status: 'processado', processado_em: agora.toISOString(), ultimo_erro: null, updated_at: agora.toISOString(),
    }).eq('id', evento.id)
    return 'processado'
  }

  const d = decidirAposFalha(evento.tentativas, agora)
  const ultimo_erro = erros.join(' | ').slice(0, 2000)
  if (d.status === 'falhou') {
    await admin.from('eventos_outbox').update({
      status: 'falhou', tentativas: d.tentativas, ultimo_erro, updated_at: agora.toISOString(),
    }).eq('id', evento.id)
    await admin.from('alertas_admin').insert({
      tipo: 'evento_falhou',
      titulo: `Evento ${evento.tipo} falhou ${d.tentativas} vezes`,
      mensagem: `${evento.chave_idempotencia}: ${ultimo_erro}`.slice(0, 2000),
    })
    return 'falhou'
  }
  await admin.from('eventos_outbox').update({
    status: 'pendente', tentativas: d.tentativas, ultimo_erro,
    proxima_tentativa_em: d.proximaTentativaEm.toISOString(), updated_at: agora.toISOString(),
  }).eq('id', evento.id)
  return 'reagendado'
}

/** Reserva e processa ate `limite` eventos vencidos. Nunca lanca erro. */
export async function processarEventos(admin: SupabaseClient, limite = 50): Promise<ResultadoProcessamento> {
  const r: ResultadoProcessamento = { reservados: 0, processados: 0, reagendados: 0, falharam: 0 }
  try {
    const { data, error } = await admin.rpc('eventos_reservar', { p_limite: limite })
    if (error) throw new Error(error.message)
    const eventos = (data || []) as Evento[]
    r.reservados = eventos.length
    for (const ev of eventos) {
      try {
        const s = await processarUm(admin, ev)
        if (s === 'processado') r.processados++
        else if (s === 'reagendado') r.reagendados++
        else r.falharam++
      } catch (e) {
        // Falha do proprio processador: o evento volta sozinho quando a reserva (10 min) expirar
        console.error('[eventos] erro ao processar', ev.id, e)
      }
    }
  } catch (e) {
    console.error('[eventos] erro ao reservar', e)
  }
  return r
}

/** Republica eventos que faltaram (gatilho falhou). Devolve quantos. */
export async function reconciliarEventos(admin: SupabaseClient): Promise<number> {
  const { data, error } = await admin.rpc('eventos_reconciliar')
  if (error) {
    console.error('[eventos] erro na reconciliacao', error)
    return 0
  }
  return (data as number) || 0
}

/** Admin: volta o evento para a fila agora (so consumidores que falharam repetem). */
export async function reprocessarEvento(admin: SupabaseClient, id: string): Promise<void> {
  const { error } = await admin.from('eventos_outbox')
    .update({ status: 'pendente', tentativas: 0, proxima_tentativa_em: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('id', id).in('status', ['falhou', 'descartado', 'pendente'])
  if (error) throw new Error(error.message)
}

/** Admin: tira o evento da fila sem executar. */
export async function descartarEvento(admin: SupabaseClient, id: string): Promise<void> {
  const { error } = await admin.from('eventos_outbox')
    .update({ status: 'descartado', updated_at: new Date().toISOString() })
    .eq('id', id).in('status', ['falhou', 'pendente'])
  if (error) throw new Error(error.message)
}
