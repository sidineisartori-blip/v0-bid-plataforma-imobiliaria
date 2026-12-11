import { calcularEncargos } from '@/lib/financeiro/encargos'

/**
 * Cobranca de aluguel (Fase 4, Etapa 2). Escolhas em botoes; o calculo que vale e o
 * do banco (cobranca_receber). Aqui so se mostra o "valor do dia" antes de receber.
 */

export const FORMAS_RECEBIMENTO = [
  { valor: 'pix', rotulo: 'PIX' },
  { valor: 'boleto', rotulo: 'Boleto' },
  { valor: 'transferencia', rotulo: 'Transferência' },
  { valor: 'dinheiro', rotulo: 'Dinheiro' },
] as const
export type FormaRecebimento = (typeof FORMAS_RECEBIMENTO)[number]['valor']
export const ehFormaRecebimento = (v: unknown): v is FormaRecebimento =>
  FORMAS_RECEBIMENTO.some((f) => f.valor === v)

export const MOTIVOS_ISENCAO = [
  { valor: 'acordo', rotulo: 'Acordo com o inquilino' },
  { valor: 'carencia', rotulo: 'Carência' },
  { valor: 'erro', rotulo: 'Cobrança errada' },
  { valor: 'pago_fora', rotulo: 'Pago fora do BID' },
] as const
export type MotivoIsencao = (typeof MOTIVOS_ISENCAO)[number]['valor']
export const ehMotivoIsencao = (v: unknown): v is MotivoIsencao =>
  MOTIVOS_ISENCAO.some((m) => m.valor === v)

export function rotuloIsencao(m: string | null | undefined): string {
  if (m === 'contrato_encerrado') return 'Contrato encerrado'
  if (m === 'acordo_desfeito') return 'Acordo desfeito'
  return MOTIVOS_ISENCAO.find((x) => x.valor === m)?.rotulo || 'Isenta'
}
export function rotuloForma(f: string | null | undefined): string {
  return FORMAS_RECEBIMENTO.find((x) => x.valor === f)?.rotulo || ''
}

export type StatusCobranca = 'aberto' | 'atrasado' | 'pago' | 'isento'

export interface CobrancaTela {
  id: string
  contratoId: string
  /** 0043: 'acordo' = parcela de acordo de parcelamento */
  tipo?: 'aluguel' | 'acordo'
  acordoId?: string | null
  parcelaNumero?: number | null
  totalParcelas?: number | null
  competencia: string // AAAA-MM-01
  vencimento: string | null
  valor: number
  status: StatusCobranca
  dataPagamento: string | null
  valorPago: number | null
  multa: number
  juros: number
  desconto: number
  forma: string | null
  isencaoMotivo: string | null
  cliente: string
  whatsapp: string | null
  imovel: string | null
  multaPct: number
  jurosMesPct: number
  portalToken: string | null
  /** Lembretes já enviados pelo app (0041). */
  lembretes?: { total: number; ultimoEm: string | null; porMim: boolean }
  /** 0042: último aviso automático enviado pela régua */
  automatico?: { etapa: string; em: string; canal: string | null } | null
}

export interface ValorDoDia { dias: number; multa: number; juros: number; total: number }

/** Mesma conta do banco: multa uma vez + juros pro rata (mes de 30 dias). */
export function valorDoDia(c: Pick<CobrancaTela, 'valor' | 'vencimento' | 'multaPct' | 'jurosMesPct'>, data: string): ValorDoDia {
  if (!c.vencimento) return { dias: 0, multa: 0, juros: 0, total: c.valor }
  const r = calcularEncargos(c.valor, c.vencimento, data, {
    multaPercentual: c.multaPct / 100, jurosMoraMensal: c.jurosMesPct / 100,
  })
  return { dias: r.diasAtraso, multa: r.multa, juros: r.juros, total: r.valorTotal }
}

export const emAberto = (s: StatusCobranca) => s === 'aberto' || s === 'atrasado'

export function resumoCobrancas(lista: CobrancaTela[]) {
  const soma = (xs: CobrancaTela[], f: (c: CobrancaTela) => number) => xs.reduce((s, c) => s + f(c), 0)
  const pagas = lista.filter((c) => c.status === 'pago')
  const abertas = lista.filter((c) => emAberto(c.status))
  const atrasadas = lista.filter((c) => c.status === 'atrasado')
  return {
    recebido: soma(pagas, (c) => c.valorPago ?? c.valor), qtdRecebidas: pagas.length,
    aReceber: soma(abertas, (c) => c.valor), qtdAReceber: abertas.length,
    atrasado: soma(atrasadas, (c) => c.valor), qtdAtrasadas: atrasadas.length,
  }
}

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const dataBR = (iso: string) => iso.split('-').reverse().join('/')

/** Texto do lembrete pelo WhatsApp (o corretor so confere e envia). */
export function mensagemLembrete(c: CobrancaTela, hoje: string, linkPortal: string | null): string {
  const primeiro = c.cliente.trim().split(/\s+/)[0] || ''
  const mes = `${c.competencia.slice(5, 7)}/${c.competencia.slice(0, 4)}`
  const d = valorDoDia(c, hoje)
  const linhas = [`Olá${primeiro ? `, ${primeiro}` : ''}! Tudo bem?`]
  if (d.dias > 0 && c.vencimento) {
    linhas.push(`O aluguel de ${mes}${c.imovel ? ` (${c.imovel})` : ''} venceu em ${dataBR(c.vencimento)}.`)
    linhas.push(`Valor para pagamento hoje: ${brl(d.total)} (aluguel ${brl(c.valor)} + multa e juros ${brl(d.multa + d.juros)}).`)
  } else {
    linhas.push(`Lembrete: o aluguel de ${mes}${c.imovel ? ` (${c.imovel})` : ''} de ${brl(c.valor)} vence em ${c.vencimento ? dataBR(c.vencimento) : 'breve'}.`)
  }
  if (linkPortal) linhas.push(`Acompanhe pelo seu portal: ${linkPortal}`)
  return linhas.join('\n')
}

/** Dia p_dia no mes de `mes` (AAAA-MM-..); dia 31 em fevereiro vira o ultimo dia (= privado.vencimento_no_mes). */
export function vencimentoNoMes(ano: number, mes1a12: number, dia: number): string {
  const ultimo = new Date(Date.UTC(ano, mes1a12, 0)).getUTCDate()
  return `${ano}-${String(mes1a12).padStart(2, '0')}-${String(Math.min(dia, ultimo)).padStart(2, '0')}`
}

/** Primeiro vencimento quando o corretor nao escolhe: o dia de vencimento do mes seguinte ao inicio (= 0031). */
export function primeiroVencimentoPadrao(dataInicio: string | null | undefined, dia: number | null | undefined): string | null {
  if (!dataInicio || !/^\d{4}-\d{2}-\d{2}$/.test(dataInicio) || !dia || dia < 1 || dia > 31) return null
  const ano = Number(dataInicio.slice(0, 4))
  const mes = Number(dataInicio.slice(5, 7))
  return mes === 12 ? vencimentoNoMes(ano + 1, 1, dia) : vencimentoNoMes(ano, mes + 1, dia)
}

/** Opcoes prontas do contrato de locacao (D1, D2, D3). */
export const TAXAS_ADMINISTRACAO = [6, 8, 10, 12] as const
export const MULTA_PADRAO = 2
export const JUROS_PADRAO = 1
export const REPASSE_OPCOES = [
  { dias: 0, rotulo: 'No dia do recebimento' },
  { dias: 5, rotulo: '5 dias depois' },
  { dias: 10, rotulo: '10 dias depois' },
] as const
export const rotuloRepasse = (dias: number) => REPASSE_OPCOES.find((r) => r.dias === dias)?.rotulo || `${dias} dias depois`
