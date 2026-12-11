/**
 * Régua de cobrança automática (0042, benchmark P2 item 5). A imobiliária escolhe um
 * de três modelos prontos; não há editor de texto nem dias livres. A mensagem é a do
 * BID, com o valor do dia (multa e juros calculados como na tela de Cobranças).
 */

export type ModeloRegua = 'suave' | 'padrao' | 'firme'
export type EtapaRegua = 'antes_3' | 'no_dia' | 'depois_3' | 'depois_5' | 'depois_15'

/** Dias em relação ao vencimento (negativo = antes). */
export const DIAS_ETAPA: Record<EtapaRegua, number> = {
  antes_3: -3, no_dia: 0, depois_3: 3, depois_5: 5, depois_15: 15,
}

export const MODELOS_REGUA: { valor: ModeloRegua; rotulo: string; resumo: string; etapas: EtapaRegua[] }[] = [
  { valor: 'suave', rotulo: 'Suave', resumo: 'No dia do vencimento e 3 dias depois', etapas: ['no_dia', 'depois_3'] },
  { valor: 'padrao', rotulo: 'Padrão', resumo: '3 dias antes, no dia e 5 dias depois', etapas: ['antes_3', 'no_dia', 'depois_5'] },
  { valor: 'firme', rotulo: 'Firme', resumo: '3 dias antes, no dia, 5 e 15 dias depois', etapas: ['antes_3', 'no_dia', 'depois_5', 'depois_15'] },
]

export const ehModeloRegua = (v: unknown): v is ModeloRegua => MODELOS_REGUA.some((m) => m.valor === v)

export function rotuloEtapa(e: string): string {
  const d = DIAS_ETAPA[e as EtapaRegua]
  if (d === undefined) return 'Lembrete automático'
  if (d === 0) return 'Aviso automático no dia'
  return d < 0 ? `Aviso automático ${-d} dias antes` : `Aviso automático ${d} dias depois`
}

/** Trava copiada da Superlógica: cobrança criada há menos de 3 dias não recebe aviso. */
export const DIAS_MINIMO_CRIACAO = 3
/** Envios por execução (proteção contra rajada). */
export const LIMITE_POR_EXECUCAO = 300

const diaUTC = (s: string) => Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)))
export const diasEntre = (de: string, ate: string) => Math.round((diaUTC(ate) - diaUTC(de)) / 86_400_000)

/** Etapa que cai exatamente hoje para a cobrança, ou null. Não recupera dias perdidos. */
export function etapaDeHoje(modelo: ModeloRegua, vencimento: string, hoje: string): EtapaRegua | null {
  const m = MODELOS_REGUA.find((x) => x.valor === modelo)
  if (!m) return null
  const d = diasEntre(vencimento, hoje)
  return m.etapas.find((e) => DIAS_ETAPA[e] === d) ?? null
}

/** Data e hora de Brasília (sem horário de verão desde 2019: UTC-3). */
export function agoraSP(agora: Date = new Date()) {
  const sp = new Date(agora.getTime() - 3 * 3_600_000)
  return {
    dia: sp.toISOString().slice(0, 10),
    hora: sp.getUTCHours(),
    diaSemana: sp.getUTCDay(), // 0 = domingo
  }
}

/** Horário comercial: segunda a sábado, das 8h às 18h de Brasília. */
export function emHorarioComercial(agora: Date = new Date()): boolean {
  const { hora, diaSemana } = agoraSP(agora)
  return diaSemana !== 0 && hora >= 8 && hora < 18
}

export interface CobrancaRegua {
  parcelaId: string
  criadaEm: string // ISO
  vencimento: string // AAAA-MM-DD
  status: string
  contratoAtivo: boolean
}

/** A cobrança pode receber o aviso de hoje? Devolve a etapa ou o motivo de não enviar. */
export function avaliarCobranca(modelo: ModeloRegua, c: CobrancaRegua, hoje: string):
  { etapa: EtapaRegua } | { etapa: null; motivo: 'paga' | 'contrato' | 'recente' | 'fora_do_dia' } {
  if (c.status !== 'aberto' && c.status !== 'atrasado') return { etapa: null, motivo: 'paga' }
  if (!c.contratoAtivo) return { etapa: null, motivo: 'contrato' }
  if (diasEntre(c.criadaEm.slice(0, 10), hoje) < DIAS_MINIMO_CRIACAO) return { etapa: null, motivo: 'recente' }
  const etapa = etapaDeHoje(modelo, c.vencimento, hoje)
  return etapa ? { etapa } : { etapa: null, motivo: 'fora_do_dia' }
}

/** Data mínima de vencimento a buscar no banco (etapa mais tardia: 15 dias depois). */
export function janelaDeVencimentos(hoje: string): { de: string; ate: string } {
  const base = diaUTC(hoje)
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10)
  return { de: iso(base - 15 * 86_400_000), ate: iso(base + 3 * 86_400_000) }
}
