/**
 * "O que fazer hoje" (Fase 5, Etapa 3): lista do dia por REGRA, sem IA. Puro e testado.
 * Entra o que o usuario ja le pela RLS; sai no maximo 10 itens, em prioridade fixa, cada um com o
 * motivo e um botao. "Feito" e "Adiar 1 dia" ficam no aparelho (dispensas): a chave de cada item
 * muda quando a situacao muda (novo contato, nova data), entao o item volta sozinho se precisar.
 */
import { hojeSP } from '@/modules/crm/regras/propostas'
import { linkWhatsApp } from '@/modules/crm/regras/agenda'
import { CHECKLIST, itensFeitos } from '@/modules/crm/regras/documentos'
import { CHECKLIST_ENTRADA, CHECKLIST_SAIDA, pendenciasContrato } from '@/modules/financeiro/regras/checklist-contrato'
import { calcReajuste } from '@/lib/vencimento'

export const MAX_ITENS = 10
export const DIAS_LEAD_PARADO = 3
export const DIAS_AVISO_PROPOSTA = 2
export const ETAPAS_COM_DOCUMENTOS = ['Proposta', 'Fechamento']

export type TipoItem =
  | 'visita_sem_retorno' | 'visita_hoje' | 'proposta_vencendo' | 'cobranca_atrasada'
  | 'retorno_combinado' | 'lead_parado' | 'documento_faltando' | 'visita_proxima'
  | 'contrato_terminando' | 'contrato_reajuste' | 'contrato_checklist'

// ordem fixa: o que tem hora marcada ou ja passou do prazo vem antes
const PRIORIDADE: Record<TipoItem, number> = {
  visita_hoje: 1,
  visita_sem_retorno: 2,
  proposta_vencendo: 3,
  cobranca_atrasada: 4,
  retorno_combinado: 5,
  lead_parado: 6,
  documento_faltando: 7,
  visita_proxima: 8,
  contrato_terminando: 9,
  contrato_reajuste: 10,
  contrato_checklist: 11,
}

/** Avisar o fim do contrato no "Hoje" com esta antecedência (antes disso, o item fica para a semana certa). */
export const DIAS_HOJE_FIM = 30
/** Avisar o reajuste no "Hoje" com esta antecedência. */
export const DIAS_HOJE_REAJUSTE = 15

export interface ItemHoje {
  chave: string
  tipo: TipoItem
  titulo: string
  motivo: string
  /** Dia (AAAA-MM-DD, Sao Paulo) a partir do qual o item vale. */
  quando: string
  acao: { rotulo: string; href: string; externo?: boolean }
}

export interface DadosHoje {
  leads?: { id: string; cliente_nome: string | null; cliente_phone: string | null; created_at: string; ultima_interacao_em: string | null; perdida_em?: string | null; reativada_em?: string | null }[]
  followUps?: { id: string; solicitacao_id: string | null; cliente_nome: string | null; cliente_phone: string | null; agendado_para: string }[]
  visitas?: { id: string; agendada_para: string; status: string; solicitacao_id?: string | null; cliente_nome?: string | null; imovel_titulo?: string | null }[]
  propostas?: { id: string; validade: string | null; status: string; valor: number | null; imovel_titulo?: string | null }[]
  parcelas?: { id: string; data_vencimento: string | null; status: string; valor: number | null; contrato_id?: string | null }[]
  negociacoes?: { id: string; coluna: string | null; titulo?: string | null; checklist: unknown; tipos_documentos: string[] }[]
  /** Locações ativas do corretor, com o que a ficha já sabe (0041). */
  contratos?: {
    id: string; cliente_nome: string | null; tipo: string; status: string; garantia: string | null
    data_inicio: string | null; data_fim: string | null; indice_reajuste: string | null
    reajusteAplicado?: boolean; entradaFeitos?: number
  }[]
}

const DIA_MS = 86_400_000

/** Soma dias a uma data AAAA-MM-DD (sem fuso: conta em UTC puro). */
export function somarDias(dia: string, n: number): string {
  const d = new Date(`${dia}T12:00:00Z`)
  return new Date(d.getTime() + n * DIA_MS).toISOString().slice(0, 10)
}

export function diasEntre(de: string, ate: string): number {
  return Math.round((new Date(`${ate}T12:00:00Z`).getTime() - new Date(`${de}T12:00:00Z`).getTime()) / DIA_MS)
}

const horaSP = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })
const reais = (v: number | null) => (v == null ? '' : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(Number(v)))
/** Primeira palavra com letras do nome ("[TESTE] Ana" -> "TESTE", "  maria " -> "maria"). */
export const primeiroNome = (n: string | null | undefined, padrao = 'cliente') => (n || '').match(/\p{L}[\p{L}'-]*/u)?.[0] || padrao
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

export function montarItens(d: DadosHoje, agora: Date = new Date()): ItemHoje[] {
  const hoje = hojeSP(agora)
  const itens: ItemHoje[] = []
  // leads que ja tem visita ou retorno marcado nao entram como "parados"
  const leadsComAgenda = new Set<string>()

  for (const v of d.visitas ?? []) {
    if (v.status !== 'agendada') continue
    if (v.solicitacao_id) leadsComAgenda.add(v.solicitacao_id)
    const dia = hojeSP(new Date(v.agendada_para))
    const alvo = [v.imovel_titulo, v.cliente_nome && `com ${primeiroNome(v.cliente_nome)}`].filter(Boolean).join(' ')
    if (new Date(v.agendada_para).getTime() < agora.getTime() - 60 * 60_000) {
      itens.push({
        chave: `visita:${v.id}:retorno`, tipo: 'visita_sem_retorno', quando: hoje,
        titulo: 'Registrar como foi a visita',
        motivo: `Visita ${alvo ? alvo + ' ' : ''}de ${dia === hoje ? 'hoje' : dia.split('-').reverse().join('/')} sem retorno`,
        acao: { rotulo: 'Registrar retorno', href: '/crm?aba=agenda' },
      })
    } else if (dia === hoje) {
      itens.push({
        chave: `visita:${v.id}:hoje`, tipo: 'visita_hoje', quando: hoje,
        titulo: `Visita às ${horaSP(v.agendada_para)}`,
        motivo: alvo || 'Visita marcada para hoje',
        acao: { rotulo: 'Ver visita', href: '/crm?aba=agenda' },
      })
    } else {
      itens.push({
        chave: `visita:${v.id}:${dia}`, tipo: 'visita_proxima', quando: dia,
        titulo: `Visita em ${dia.split('-').reverse().slice(0, 2).join('/')} às ${horaSP(v.agendada_para)}`,
        motivo: alvo || 'Visita marcada',
        acao: { rotulo: 'Ver visita', href: '/crm?aba=agenda' },
      })
    }
  }

  for (const p of d.propostas ?? []) {
    if (!p.validade || !['enviada', 'contraproposta'].includes(p.status) || p.validade < hoje) continue
    const faltam = diasEntre(hoje, p.validade)
    itens.push({
      chave: `proposta:${p.id}:${p.validade}`, tipo: 'proposta_vencendo',
      quando: faltam <= DIAS_AVISO_PROPOSTA ? hoje : somarDias(p.validade, -DIAS_AVISO_PROPOSTA),
      titulo: faltam === 0 ? 'Proposta vence hoje' : `Proposta vence em ${plural(faltam, 'dia', 'dias')}`,
      motivo: [reais(p.valor), p.imovel_titulo].filter(Boolean).join(' · ') || 'Proposta sem resposta',
      acao: { rotulo: 'Ver proposta', href: '/crm?aba=agenda' },
    })
  }

  for (const c of d.parcelas ?? []) {
    if (c.status !== 'aberto' || !c.data_vencimento || c.data_vencimento >= hoje) continue
    const atraso = diasEntre(c.data_vencimento, hoje)
    itens.push({
      chave: `cobranca:${c.id}`, tipo: 'cobranca_atrasada', quando: hoje,
      titulo: `Cobrança atrasada há ${plural(atraso, 'dia', 'dias')}`,
      motivo: `${reais(c.valor)} venceu em ${c.data_vencimento.split('-').reverse().join('/')}`,
      acao: { rotulo: 'Ver cobrança', href: '/erp?aba=cobrancas' },
    })
  }

  for (const f of d.followUps ?? []) {
    if (f.solicitacao_id) leadsComAgenda.add(f.solicitacao_id)
    const dia = hojeSP(new Date(f.agendado_para))
    const nome = primeiroNome(f.cliente_nome)
    const wa = linkWhatsApp(f.cliente_phone, `Olá, ${nome}! Tudo bem?`)
    itens.push({
      chave: `retorno:${f.id}:${dia}`, tipo: 'retorno_combinado', quando: dia < hoje ? hoje : dia,
      titulo: `Retorno combinado com ${nome}`,
      motivo: dia < hoje ? `Era para ${dia.split('-').reverse().join('/')}` : dia === hoje ? 'Marcado para hoje' : `Marcado para ${dia.split('-').reverse().join('/')}`,
      acao: wa ? { rotulo: 'Mandar mensagem', href: wa, externo: true } : { rotulo: 'Ver lead', href: '/crm?aba=leads' },
    })
  }

  for (const l of d.leads ?? []) {
    if (leadsComAgenda.has(l.id)) continue
    if (l.perdida_em && !l.reativada_em) continue
    const ultimo = l.ultima_interacao_em || l.created_at
    const diaUltimo = hojeSP(new Date(ultimo))
    const parado = diasEntre(diaUltimo, hoje)
    const nome = primeiroNome(l.cliente_nome)
    const wa = linkWhatsApp(l.cliente_phone, `Olá, ${nome}! Tudo bem?`)
    itens.push({
      chave: `lead:${l.id}:${diaUltimo}`, tipo: 'lead_parado',
      quando: parado >= DIAS_LEAD_PARADO ? hoje : somarDias(diaUltimo, DIAS_LEAD_PARADO),
      titulo: `Falar com ${nome}`,
      motivo: l.ultima_interacao_em ? `Sem contato há ${plural(parado, 'dia', 'dias')}` : `Lead novo sem contato há ${plural(parado, 'dia', 'dias')}`,
      acao: wa ? { rotulo: 'Mandar mensagem', href: wa, externo: true } : { rotulo: 'Ver lead', href: '/crm?aba=leads' },
    })
  }

  for (const n of d.negociacoes ?? []) {
    if (!n.coluna || !ETAPAS_COM_DOCUMENTOS.includes(n.coluna)) continue
    const feitos = itensFeitos(n.checklist, n.tipos_documentos)
    const faltam = CHECKLIST.filter((c) => !feitos[c.chave].feito)
    if (!faltam.length) continue
    itens.push({
      chave: `documentos:${n.id}:${faltam.length}`, tipo: 'documento_faltando', quando: hoje,
      titulo: `Faltam ${plural(faltam.length, 'item', 'itens')} de documentação`,
      motivo: `${n.titulo ? n.titulo + ': ' : ''}${faltam[0].rotulo}${faltam.length > 1 ? ' e mais' : ''}`,
      acao: { rotulo: 'Ver documentos', href: '/crm?aba=negociacoes' },
    })
  }

  for (const c of d.contratos ?? []) {
    // o checklist de saída fica na ficha do contrato (não entra no Hoje)
    const pend = pendenciasContrato(c, { reajusteAplicado: c.reajusteAplicado, entradaFeitos: c.entradaFeitos, saidaFeitos: CHECKLIST_SAIDA.length }, agora)
    const nome = primeiroNome(c.cliente_nome)
    const href = `/erp?aba=contratos&contrato=${c.id}`
    if (c.data_fim && pend.some((p) => p.chave === 'fim_contrato')) {
      const fim = c.data_fim.slice(0, 10)
      const dias = diasEntre(hoje, fim)
      itens.push({
        chave: `contrato_fim:${c.id}:${fim}`, tipo: 'contrato_terminando',
        quando: dias <= DIAS_HOJE_FIM ? hoje : somarDias(fim, -DIAS_HOJE_FIM),
        titulo: dias < 0 ? `Contrato de ${nome} já terminou` : dias === 0 ? `Contrato de ${nome} termina hoje` : `Contrato de ${nome} termina em ${plural(dias, 'dia', 'dias')}`,
        motivo: dias < 0 ? 'Renove ou encerre para as cobranças ficarem certas' : 'Combine a renovação ou a saída',
        acao: { rotulo: 'Ver contrato', href },
      })
    }
    const reaj = pend.find((p) => p.chave === 'reajuste')
    if (reaj) {
      const dias = calcReajuste(c.data_inicio, c.indice_reajuste, agora).diasParaAniversario
      const aniversario = somarDias(hoje, dias)
      itens.push({
        chave: `contrato_reajuste:${c.id}:${aniversario}`, tipo: 'contrato_reajuste',
        quando: dias <= DIAS_HOJE_REAJUSTE ? hoje : somarDias(aniversario, -DIAS_HOJE_REAJUSTE),
        titulo: `Reajuste do aluguel de ${nome}`,
        motivo: reaj.texto,
        acao: { rotulo: 'Ver reajuste', href },
      })
    }
    const chk = pend.find((p) => p.chave === 'checklist_entrada')
    if (chk) {
      const faltam = CHECKLIST_ENTRADA.length - (c.entradaFeitos ?? 0)
      itens.push({
        chave: `contrato_checklist:${c.id}:${faltam}`, tipo: 'contrato_checklist', quando: hoje,
        titulo: `Checklist de entrada de ${nome}`,
        motivo: `Faltam ${plural(faltam, 'item', 'itens')}`,
        acao: { rotulo: 'Abrir contrato', href },
      })
    }
  }

  return itens
}

export type Periodo = 'hoje' | 'semana'
/** "Feito": ate null (some ate a situacao mudar); "Adiar 1 dia": ate = dia em que volta. em = dia do clique. */
export type Dispensas = Record<string, { ate: string | null; em: string }>

export function dispensar(d: Dispensas, chave: string, acao: 'feito' | 'adiar', agora: Date = new Date()): Dispensas {
  const hoje = hojeSP(agora)
  return { ...podarDispensas(d, agora), [chave]: { ate: acao === 'feito' ? null : somarDias(hoje, 1), em: hoje } }
}

export function filtrarHoje(itens: ItemHoje[], periodo: Periodo, dispensas: Dispensas = {}, agora: Date = new Date()): ItemHoje[] {
  const hoje = hojeSP(agora)
  const limite = periodo === 'hoje' ? hoje : somarDias(hoje, 6)
  return itens
    .filter((i) => i.quando <= limite)
    .filter((i) => {
      const d = dispensas[i.chave]
      if (!d) return true
      return d.ate !== null && d.ate <= hoje // feito (ate null) some; adiado volta no dia
    })
    .sort((a, b) => PRIORIDADE[a.tipo] - PRIORIDADE[b.tipo] || a.quando.localeCompare(b.quando) || a.chave.localeCompare(b.chave))
    .slice(0, MAX_ITENS)
}

/** Limpa dispensas velhas (mais de 30 dias) para o armazenamento do aparelho nao crescer. */
export function podarDispensas(d: Dispensas, agora: Date = new Date()): Dispensas {
  const corte = somarDias(hojeSP(agora), -30)
  const r: Dispensas = {}
  for (const [k, v] of Object.entries(d ?? {})) {
    if (v && typeof v.em === 'string' && v.em >= corte) r[k] = v
  }
  return r
}
