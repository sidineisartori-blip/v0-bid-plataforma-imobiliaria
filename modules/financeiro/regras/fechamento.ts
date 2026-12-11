/**
 * Fechamento do mes e relatorios (Fase 4, Etapa 5 / 0034). Regras puras para a tela:
 * montar o resultado do mes por categoria, o fluxo de 6 meses, a lista de inadimplencia
 * e o CSV do mes. A trava e as contas de verdade ficam no banco (mes_fechar, mes_reabrir,
 * financeiro_resumo, financeiro_fluxo, financeiro_inadimplencia).
 */
import { rotuloCategoria, type TipoLancamento } from './razao'

export const MOTIVOS_REABERTURA = [
  { valor: 'lancamento_esquecido', rotulo: 'Faltou um lançamento' },
  { valor: 'valor_errado', rotulo: 'Valor errado' },
  { valor: 'conciliacao', rotulo: 'Conferência com o banco' },
  { valor: 'outro', rotulo: 'Outro motivo' },
] as const
export type MotivoReabertura = (typeof MOTIVOS_REABERTURA)[number]['valor']

export function ehMotivoReabertura(v: unknown): v is MotivoReabertura {
  return MOTIVOS_REABERTURA.some((m) => m.valor === v)
}

export function rotuloMotivoReabertura(v: string | null | undefined): string {
  return MOTIVOS_REABERTURA.find((m) => m.valor === v)?.rotulo ?? 'Outro motivo'
}

/** So fecha mes que ja terminou (o banco confere de novo). */
export function podeFecharMes(mes: string, hoje: string): boolean {
  return mes < hoje.slice(0, 7)
}

export interface LinhaResumo { tipo: TipoLancamento; categoria: string; realizado: number; emAberto: number; qtd: number }
export interface GrupoResumo { categoria: string; rotulo: string; realizado: number; emAberto: number }
export interface Relatorio {
  receitas: number
  despesas: number
  resultado: number
  receitasEmAberto: number
  despesasEmAberto: number
  entradas: GrupoResumo[]
  saidas: GrupoResumo[]
}

const cent = (n: number) => Math.round(n * 100) / 100

export function montarRelatorio(linhas: LinhaResumo[]): Relatorio {
  const grupo = (t: TipoLancamento) => linhas
    .filter((l) => l.tipo === t && (l.realizado !== 0 || l.emAberto !== 0))
    .map((l) => ({ categoria: l.categoria, rotulo: rotuloCategoria(l.categoria), realizado: cent(l.realizado), emAberto: cent(l.emAberto) }))
    .sort((a, b) => b.realizado - a.realizado || b.emAberto - a.emAberto)
  const soma = (t: TipoLancamento, k: 'realizado' | 'emAberto') => cent(linhas.filter((l) => l.tipo === t).reduce((s, l) => s + l[k], 0))
  const receitas = soma('entrada', 'realizado')
  const despesas = soma('saida', 'realizado')
  return {
    receitas, despesas, resultado: cent(receitas - despesas),
    receitasEmAberto: soma('entrada', 'emAberto'), despesasEmAberto: soma('saida', 'emAberto'),
    entradas: grupo('entrada'), saidas: grupo('saida'),
  }
}

export interface MesFluxo { mes: string; entradas: number; saidas: number; entradasPrevistas: number; saidasPrevistas: number }

/** Maior valor do fluxo (para a largura das barras). */
export function maiorDoFluxo(f: MesFluxo[]): number {
  return Math.max(1, ...f.flatMap((m) => [m.entradas + m.entradasPrevistas, m.saidas + m.saidasPrevistas]))
}

/** Primeiro mes da janela de 6 meses que termina no mes escolhido. */
export function inicioDoFluxo(mes: string, meses = 6): string {
  const [a, m] = mes.split('-').map(Number)
  const d = new Date(Date.UTC(a, m - 1 - (meses - 1), 1))
  return d.toISOString().slice(0, 7)
}

export interface Inadimplente {
  parcelaId: string; contratoId: string; tipo: string; cliente: string; competencia: string | null
  vencimento: string; dias: number; valor: number; multa: number; juros: number; total: number
}

export function totalInadimplencia(l: Inadimplente[]): number {
  return cent(l.reduce((s, x) => s + x.total, 0))
}

/** Faixas de atraso (benchmark Superlógica, P2): o primeiro grupo e os "pequenos atrasos". */
export const FAIXAS_ATRASO = [
  { chave: 'ate5', rotulo: '1 a 5 dias', ate: 5 },
  { chave: 'ate30', rotulo: '6 a 30 dias', ate: 30 },
  { chave: 'ate90', rotulo: '31 a 90 dias', ate: 90 },
  { chave: 'mais90', rotulo: 'Mais de 90 dias', ate: Infinity },
] as const

export interface FaixaAtraso { chave: string; rotulo: string; qtd: number; total: number }

export function faixasInadimplencia(l: Inadimplente[]): FaixaAtraso[] {
  return FAIXAS_ATRASO.map((f, i) => {
    const de = i === 0 ? -Infinity : FAIXAS_ATRASO[i - 1].ate
    const dentro = l.filter((x) => x.dias > de && x.dias <= f.ate)
    return { chave: f.chave, rotulo: f.rotulo, qtd: dentro.length, total: cent(dentro.reduce((s, x) => s + x.total, 0)) }
  })
}

// ---------- CSV ----------

export interface LinhaCsv {
  data: string; tipo: TipoLancamento; categoria: string; descricao: string; valor: number
  conta: string; estorno: boolean
}

const dinheiro = (n: number) => n.toFixed(2).replace('.', ',')
const dataBR = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`

function celula(v: string): string {
  // texto que comeca com = + - @ vira formula no Excel: prefixa com apostrofo
  const t = /^[=+\-@]/.test(v) ? `'${v}` : v
  return /[";\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
}

/**
 * CSV do mes para o contador (abre no Excel em portugues): BOM, separador ";",
 * virgula decimal. Valor com sinal (saida e estorno de entrada negativos).
 */
export function gerarCsv(linhas: LinhaCsv[]): string {
  const cab = ['Data', 'Tipo', 'Categoria', 'Descrição', 'Conta', 'Valor']
  const corpo = linhas.map((l) => {
    const base = l.tipo === 'entrada' ? 1 : -1
    const sinal = l.estorno ? -base : base
    return [
      dataBR(l.data),
      l.estorno ? 'Estorno' : (l.tipo === 'entrada' ? 'Entrada' : 'Saída'),
      rotuloCategoria(l.categoria),
      l.descricao,
      l.conta,
    ].map(celula).concat(dinheiro(cent(sinal * l.valor))).join(';')
  })
  return '﻿' + [cab.join(';'), ...corpo].join('\r\n') + '\r\n'
}

export function nomeDoCsv(mes: string): string {
  return `bid-caixa-${mes}.csv`
}
