import type { clienteAdmin } from '@/lib/supabase/rota'
import { normalizar } from '@/lib/matching'
import { areasDoCorretor, cidadePrincipal } from '@/lib/areas'

type Admin = ReturnType<typeof clienteAdmin>

/**
 * Score do corretor — PRD 6:  Score = A*0.50 + V*0.25 + Q*0.25  (0 a 100)
 *
 *  A  Aproveitamento: negocios fechados / matches aceitos em que participou.
 *     So conta depois de 5 matches; antes disso vale o neutro (50).
 *  V  Volume: imoveis e solicitacoes ativos + leads vindos da slug (90 dias),
 *     relativo ao corretor de maior volume da mesma cidade.
 *  Q  Qualidade: media das notas 1-5 dadas por proprietarios/solicitantes,
 *     convertida para 0-100. Sem notas, neutro (50).
 *
 * Strikes (PRD 6.1): 1 strike = score x 0,7; 2 strikes = score 0 e 30 dias
 * sem leads organicos. Passado o bloqueio, os strikes zeram (segunda chance).
 */
export const PESOS = { A: 0.5, V: 0.25, Q: 0.25 } as const
export const NEUTRO = 50
export const MIN_MATCHES_APROVEITAMENTO = 5
export const PENALIDADE_1_STRIKE = 0.7
export const DIAS_BLOQUEIO_2_STRIKES = 30
export const JANELA_LEADS_SLUG_DIAS = 90

export interface EntradaScore {
  matchesParticipados: number
  matchesAceitos: number
  fechamentos: number
  ativos: number
  leadsSlug: number
  maxVolumeCidade: number
  notasClientes: number[]
  strikes: number
  bloqueadoAte: string | null
}

const arred = (n: number) => Math.round(n * 10) / 10
const limitar = (n: number) => Math.max(0, Math.min(100, n))

export function calcularScoreCorretor(e: EntradaScore, agora = new Date()) {
  const A = e.matchesParticipados >= MIN_MATCHES_APROVEITAMENTO && e.matchesAceitos > 0
    ? limitar((e.fechamentos / e.matchesAceitos) * 100)
    : NEUTRO
  const volume = e.ativos + e.leadsSlug
  const V = e.maxVolumeCidade > 0 ? limitar((volume / e.maxVolumeCidade) * 100) : 0
  const Q = e.notasClientes.length
    ? limitar(((e.notasClientes.reduce((s, n) => s + n, 0) / e.notasClientes.length - 1) / 4) * 100)
    : NEUTRO

  let score = A * PESOS.A + V * PESOS.V + Q * PESOS.Q
  const bloqueado = !!e.bloqueadoAte && new Date(e.bloqueadoAte) > agora
  if (bloqueado) score = 0
  else if (e.strikes === 1) score *= PENALIDADE_1_STRIKE

  return { score: arred(score), A: arred(A), V: arred(V), Q: arred(Q), bloqueado }
}

const ATIVO_IMOVEL = ['disponivel', 'ativo']

/** Recalcula e grava o score de todos os corretores ativos. */
export async function recalcularScores(admin: Admin) {
  const agora = new Date()
  const desdeSlug = new Date(agora.getTime() - JANELA_LEADS_SLUG_DIAS * 86400000).toISOString()

  const [{ data: corretores }, { data: imoveis }, { data: sols }, { data: matches }, { data: notas }] = await Promise.all([
    admin.from('corretores').select('id, city, bairros_atuacao, areas_atuacao, strikes, leads_bloqueados_ate').eq('is_active', true),
    admin.from('imoveis').select('corretor_id, status, source, created_at'),
    admin.from('solicitacoes').select('corretor_id, status, source, created_at'),
    admin.from('matches').select('status, partnership_status, request_corretor_id, property_corretor_id'),
    admin.from('avaliacoes_cliente').select('corretor_id, nota').not('nota', 'is', null),
  ])

  const porCorretor = new Map<string, { ativos: number; slug: number; part: number; aceitos: number; fech: number; notas: number[] }>()
  const get = (id: string | null) => {
    if (!id) return null
    if (!porCorretor.has(id)) porCorretor.set(id, { ativos: 0, slug: 0, part: 0, aceitos: 0, fech: 0, notas: [] })
    return porCorretor.get(id)!
  }

  for (const i of imoveis || []) {
    const c = get(i.corretor_id); if (!c) continue
    if (ATIVO_IMOVEL.includes(i.status)) c.ativos++
    if (i.source === 'slug' && i.created_at >= desdeSlug) c.slug++
  }
  for (const s of sols || []) {
    const c = get(s.corretor_id); if (!c) continue
    if (s.status === 'ativa') c.ativos++
    if ((s.source === 'slug' || s.source === 'landing_page') && s.created_at >= desdeSlug) c.slug++
  }
  for (const m of matches || []) {
    for (const id of new Set([m.request_corretor_id, m.property_corretor_id])) {
      const c = get(id); if (!c) continue
      c.part++
      if (m.status === 'aceito') c.aceitos++
      if (m.partnership_status === 'concluido') c.fech++
    }
  }
  for (const n of notas || []) get(n.corretor_id)?.notas.push(n.nota as number)

  // maior volume por cidade (normalizada)
  const maxCidade = new Map<string, number>()
  for (const c of corretores || []) {
    const v = porCorretor.get(c.id)
    const vol = (v?.ativos || 0) + (v?.slug || 0)
    const k = normalizar(cidadePrincipal(areasDoCorretor(c)))
    maxCidade.set(k, Math.max(maxCidade.get(k) || 0, vol))
  }

  const resultados = []
  for (const c of corretores || []) {
    const v = porCorretor.get(c.id) || { ativos: 0, slug: 0, part: 0, aceitos: 0, fech: 0, notas: [] }
    let strikes = c.strikes || 0
    let bloqueadoAte = c.leads_bloqueados_ate as string | null
    // Segunda chance: bloqueio cumprido zera os strikes
    if (strikes >= 2 && bloqueadoAte && new Date(bloqueadoAte) <= agora) { strikes = 0; bloqueadoAte = null }

    const r = calcularScoreCorretor({
      matchesParticipados: v.part, matchesAceitos: v.aceitos, fechamentos: v.fech,
      ativos: v.ativos, leadsSlug: v.slug, maxVolumeCidade: maxCidade.get(normalizar(cidadePrincipal(areasDoCorretor(c)))) || 0,
      notasClientes: v.notas, strikes, bloqueadoAte,
    }, agora)

    await admin.from('corretores').update({
      score: r.score, score_a: r.A, score_v: r.V, score_q: r.Q,
      score_calculado_em: agora.toISOString(), strikes, leads_bloqueados_ate: bloqueadoAte,
    }).eq('id', c.id)
    resultados.push({ id: c.id, ...r })
  }
  return resultados
}

/** PRD 6.1: registra falha (imovel vendido/locado mas ativo) e aplica a penalidade. */
export async function registrarStrike(admin: Admin, corretorId: string, motivo: string, imovelId: string | null, por: string) {
  const { data: c } = await admin.from('corretores').select('strikes').eq('id', corretorId).maybeSingle()
  if (!c) throw new Error('Corretor não encontrado')
  const agora = new Date()
  const strikes = Math.min(2, (c.strikes || 0) + 1)
  const bloqueio = strikes >= 2 ? new Date(agora.getTime() + DIAS_BLOQUEIO_2_STRIKES * 86400000).toISOString() : null

  await admin.from('corretor_strikes').insert({ corretor_id: corretorId, imovel_id: imovelId, motivo, registrado_por: por })
  await admin.from('corretores').update({
    strikes, strike_em: agora.toISOString(), ...(bloqueio ? { leads_bloqueados_ate: bloqueio } : {}),
  }).eq('id', corretorId)

  // O imovel que motivou a falha sai do ecossistema
  if (imovelId) {
    await admin.from('imoveis').update({ status: 'pausado', matching_ativo: false, publico_no_site: false }).eq('id', imovelId)
  }

  await admin.from('notificacoes').insert({
    corretor_id: corretorId,
    tipo: 'strike',
    titulo: strikes >= 2 ? 'Segunda falha: score zerado e leads suspensos por 30 dias' : 'Aviso: falha registrada (score -30%)',
    mensagem: `${motivo}. ${strikes >= 2
      ? 'Conforme a regra da Segunda Chance, seu score foi zerado e você não receberá leads orgânicos por 30 dias.'
      : 'Mantenha seu inventário atualizado: uma nova falha zera o score e suspende os leads por 30 dias.'}`,
    rota: '/dashboard',
    lida: false,
  })

  await recalcularScores(admin)
  return { strikes, bloqueadoAte: bloqueio }
}
