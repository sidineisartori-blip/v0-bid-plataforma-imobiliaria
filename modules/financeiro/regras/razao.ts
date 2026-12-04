/**
 * Livro-razao (Fase 4, 0030): categorias em lista fixa, motivos de estorno em
 * botoes e o calculo do extrato do mes (saldo anterior, linhas com saldo
 * corrente, entradas, saidas e saldo final). Regras puras, sem banco.
 * O banco confere as mesmas listas (check e funcoes): aqui so para a tela.
 */

export type TipoLancamento = 'entrada' | 'saida'

export const CATEGORIAS: Record<TipoLancamento, readonly { valor: string; rotulo: string }[]> = {
  entrada: [
    { valor: 'aluguel_recebido', rotulo: 'Aluguel recebido' },
    { valor: 'taxa_administracao', rotulo: 'Taxa de administração' },
    { valor: 'honorarios_venda', rotulo: 'Honorários de venda' },
    { valor: 'honorarios_locacao', rotulo: 'Honorários de locação' },
    { valor: 'multa_juros', rotulo: 'Multa e juros' },
    { valor: 'outra_receita', rotulo: 'Outra receita' },
  ],
  saida: [
    { valor: 'repasse_proprietario', rotulo: 'Repasse ao proprietário' },
    { valor: 'comissao_corretor', rotulo: 'Comissão de corretor' },
    { valor: 'aluguel_escritorio', rotulo: 'Aluguel do escritório' },
    { valor: 'marketing_portais', rotulo: 'Marketing e portais' },
    { valor: 'salarios_prolabore', rotulo: 'Salários e pró-labore' },
    { valor: 'impostos_taxas', rotulo: 'Impostos e taxas' },
    { valor: 'mensalidade_bid', rotulo: 'Mensalidade BID' },
    { valor: 'tarifas_bancarias', rotulo: 'Tarifas bancárias' },
    { valor: 'despesa_proprietario', rotulo: 'Despesa do proprietário' },
    { valor: 'outra_despesa', rotulo: 'Outra despesa' },
  ],
}

/** Categorias que o lancamento manual oferece (as demais nascem sozinhas nas proximas etapas). */
export const CATEGORIAS_MANUAIS: Record<TipoLancamento, readonly string[]> = {
  entrada: ['honorarios_venda', 'honorarios_locacao', 'taxa_administracao', 'outra_receita'],
  saida: ['aluguel_escritorio', 'marketing_portais', 'salarios_prolabore', 'impostos_taxas',
    'mensalidade_bid', 'tarifas_bancarias', 'comissao_corretor', 'outra_despesa'],
}

export function ehCategoria(tipo: unknown, categoria: unknown): boolean {
  if (tipo !== 'entrada' && tipo !== 'saida') return false
  return CATEGORIAS[tipo].some((c) => c.valor === categoria)
}

export function rotuloCategoria(categoria: string | null | undefined): string {
  for (const t of ['entrada', 'saida'] as const) {
    const c = CATEGORIAS[t].find((x) => x.valor === categoria)
    if (c) return c.rotulo
  }
  return 'Outro'
}

export const MOTIVOS_ESTORNO = [
  { valor: 'valor_errado', rotulo: 'Valor errado' },
  { valor: 'duplicado', rotulo: 'Lançado em dobro' },
  { valor: 'nao_aconteceu', rotulo: 'Não aconteceu' },
  { valor: 'outro', rotulo: 'Outro motivo' },
] as const
export type MotivoEstorno = (typeof MOTIVOS_ESTORNO)[number]['valor']

export function ehMotivoEstorno(v: unknown): v is MotivoEstorno {
  return MOTIVOS_ESTORNO.some((m) => m.valor === v)
}

export interface LancamentoRazao {
  id: string
  tipo: TipoLancamento
  categoria: string
  descricao: string
  valor: number
  realizadoEm: string
  contaId: string | null
  estornoDe: string | null
  estornadoEm: string | null
  origem: string | null
}

export interface ContaSaldo {
  id: string
  nome: string
  tipo: 'banco' | 'caixa'
  principal: boolean
  ativa: boolean
  saldoInicial: number
  saldoInicialEm: string
  saldo: number
}

/** +1 aumenta o saldo, -1 diminui. O estorno inverte o sinal do lancamento original. */
export function sinal(l: Pick<LancamentoRazao, 'tipo' | 'estornoDe'>): 1 | -1 {
  const base = l.tipo === 'entrada' ? 1 : -1
  return (l.estornoDe ? -base : base) as 1 | -1
}

/** Ultimo dia do mes anterior a "AAAA-MM" (data ISO). */
export function fimDoMesAnterior(mes: string): string {
  const [a, m] = mes.split('-').map(Number)
  const d = new Date(Date.UTC(a, m - 1, 0))
  return d.toISOString().slice(0, 10)
}

/** Ultimo dia do mes "AAAA-MM" (data ISO). */
export function fimDoMes(mes: string): string {
  const [a, m] = mes.split('-').map(Number)
  return new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10)
}

export function ehMes(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)
}

export interface LinhaExtrato {
  id: string
  data: string
  descricao: string
  categoria: string
  valor: number
  sinal: 1 | -1
  saldoCorrente: number
  estorno: boolean
  estornado: boolean
  saldoInicial: boolean
  contaId: string | null
  lancamento: LancamentoRazao | null
}

export interface Extrato {
  saldoAnterior: number
  entradas: number
  saidas: number
  saldoFinal: number
  linhas: LinhaExtrato[]
}

const cent = (n: number) => Math.round(n * 100) / 100

/**
 * Extrato do mes, de uma conta ou de todas (contaId null).
 * - contasAntes: saldos das contas no fim do mes anterior (financeiro_contas(p_ate)).
 *   Conta cujo saldo inicial comeca depois disso nao entra no saldo anterior:
 *   o saldo inicial vira uma linha no dia em que comeca (se for no mes).
 * - lancamentos: realizados do mes (ja filtrados por realizado_em >= saldo_inicial_em da conta).
 */
export function montarExtrato(mes: string, contasAntes: ContaSaldo[], lancamentos: LancamentoRazao[], contaId: string | null): Extrato {
  const ate = fimDoMesAnterior(mes)
  const contas = contasAntes.filter((c) => !contaId || c.id === contaId)
  const ids = new Set(contas.map((c) => c.id))
  let saldoAnterior = 0
  const iniciais: LinhaExtrato[] = []
  for (const c of contas) {
    if (c.saldoInicialEm > ate) {
      if (c.saldoInicialEm.startsWith(mes) && c.saldoInicial !== 0) {
        iniciais.push({
          id: `inicial-${c.id}`, data: c.saldoInicialEm, descricao: `Saldo inicial — ${c.nome}`, categoria: '',
          valor: Math.abs(c.saldoInicial), sinal: c.saldoInicial >= 0 ? 1 : -1, saldoCorrente: 0,
          estorno: false, estornado: false, saldoInicial: true, contaId: c.id, lancamento: null,
        })
      }
    } else {
      saldoAnterior += c.saldo
    }
  }
  const doMes: LinhaExtrato[] = lancamentos
    .filter((l) => l.realizadoEm.startsWith(mes) && (!l.contaId || ids.has(l.contaId)))
    .map((l) => ({
      id: l.id, data: l.realizadoEm, descricao: l.descricao, categoria: l.categoria, valor: l.valor, sinal: sinal(l),
      saldoCorrente: 0, estorno: !!l.estornoDe, estornado: !!l.estornadoEm, saldoInicial: false, contaId: l.contaId, lancamento: l,
    }))
  const linhas = [...iniciais, ...doMes].sort((a, b) =>
    a.data === b.data ? Number(b.saldoInicial) - Number(a.saldoInicial) : a.data.localeCompare(b.data))
  let saldo = cent(saldoAnterior)
  let entradas = 0
  let saidas = 0
  for (const l of linhas) {
    saldo = cent(saldo + l.sinal * l.valor)
    l.saldoCorrente = saldo
    if (l.saldoInicial) continue
    if (l.sinal > 0) entradas += l.valor; else saidas += l.valor
  }
  return { saldoAnterior: cent(saldoAnterior), entradas: cent(entradas), saidas: cent(saidas), saldoFinal: saldo, linhas }
}

/** Pode estornar pelo Extrato: lancamento manual, nao e estorno e ainda nao foi estornado.
 * O que veio de uma cobranca se corrige na cobranca ("Desfazer recebimento", 0031). */
export function podeEstornar(l: Pick<LancamentoRazao, 'estornoDe' | 'estornadoEm' | 'origem'>): boolean {
  return l.origem === 'manual' && !l.estornoDe && !l.estornadoEm
}
