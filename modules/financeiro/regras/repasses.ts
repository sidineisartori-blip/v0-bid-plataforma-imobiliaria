import { brl } from '@/modules/comissoes/regras/comissoes'

/**
 * Repasse ao proprietario (Fase 4, Etapa 3 / 0032). O calculo que vale e o do banco
 * (cobranca_receber cria o repasse; despesas sao descontadas sozinhas). Aqui: listas
 * fixas para os botoes, resumo do mes e a mensagem de extrato para o proprietario.
 */

export const CATEGORIAS_DESPESA = [
  { valor: 'iptu', rotulo: 'IPTU' },
  { valor: 'condominio', rotulo: 'Condomínio' },
  { valor: 'manutencao', rotulo: 'Manutenção' },
  { valor: 'seguro', rotulo: 'Seguro' },
  { valor: 'outra', rotulo: 'Outra' },
] as const
export type CategoriaDespesa = (typeof CATEGORIAS_DESPESA)[number]['valor']
export const ehCategoriaDespesa = (v: unknown): v is CategoriaDespesa => CATEGORIAS_DESPESA.some((c) => c.valor === v)
export const rotuloDespesa = (c: string | null | undefined) => CATEGORIAS_DESPESA.find((x) => x.valor === c)?.rotulo || 'Despesa'

export type StatusRepasse = 'pendente' | 'realizado' | 'cancelado'

export interface RepasseTela {
  id: string
  contratoId: string
  competencia: string // AAAA-MM-01
  /** Aluguel recebido (sem multa e juros). */
  aluguel: number
  /** Multa e juros, que sao do proprietario (D2). */
  encargos: number
  taxaPct: number | null
  taxa: number
  despesas: number
  liquido: number
  status: StatusRepasse
  recebidoEm: string | null
  previstoPara: string | null
  dataRepasse: string | null
  inquilino: string
  proprietario: string | null
  proprietarioWhatsapp: string | null
  proprietarioToken: string | null
  imovel: string | null
}

export interface DespesaTela {
  id: string
  contratoId: string
  categoria: string
  descricao: string | null
  valor: number
  data: string
  status: 'ativa' | 'cancelada'
  repasseId: string | null
  /** Status do repasse em que foi descontada (null = esperando o proximo aluguel). */
  repasseStatus: StatusRepasse | null
  inquilino: string
  proprietario: string | null
}

export interface ContratoDespesa { id: string; inquilino: string; proprietario: string | null; imovel: string | null }

export function resumoRepasses(lista: RepasseTela[]) {
  const pend = lista.filter((r) => r.status === 'pendente')
  const feitos = lista.filter((r) => r.status === 'realizado')
  const soma = (l: RepasseTela[], f: (r: RepasseTela) => number) => Math.round(l.reduce((s, r) => s + f(r), 0) * 100) / 100
  return {
    aRepassar: soma(pend, (r) => r.liquido),
    qtdARepassar: pend.length,
    repassado: soma(feitos, (r) => r.liquido),
    qtdRepassado: feitos.length,
    taxa: soma([...pend, ...feitos], (r) => r.taxa),
  }
}

/** Situacao do repasse pendente em relacao a hoje (AAAA-MM-DD). */
export function situacaoRepasse(r: Pick<RepasseTela, 'status' | 'previstoPara'>, hoje: string): 'feito' | 'cancelado' | 'atrasado' | 'hoje' | 'futuro' {
  if (r.status === 'realizado') return 'feito'
  if (r.status === 'cancelado') return 'cancelado'
  if (!r.previstoPara) return 'hoje'
  if (r.previstoPara < hoje) return 'atrasado'
  if (r.previstoPara === hoje) return 'hoje'
  return 'futuro'
}

const dataBR = (s: string | null) => (s ? s.slice(0, 10).split('-').reverse().join('/') : '')
const mesBR = (s: string) => {
  const t = new Date(s.slice(0, 10) + 'T00:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** Extrato do repasse para mandar ao proprietario pelo WhatsApp. */
export function mensagemExtrato(r: RepasseTela, despesas: Pick<DespesaTela, 'categoria' | 'descricao' | 'valor'>[], link: string | null): string {
  const nome = r.proprietario?.trim().split(/\s+/)[0]
  const linhas = [
    `Olá${nome ? `, ${nome}` : ''}! Segue o extrato do aluguel de ${mesBR(r.competencia)}${r.imovel ? ` (${r.imovel})` : ''}:`,
    `Aluguel recebido: ${brl(r.aluguel)}${r.recebidoEm ? ` em ${dataBR(r.recebidoEm)}` : ''}`,
  ]
  if (r.encargos > 0) linhas.push(`Multa e juros: + ${brl(r.encargos)}`)
  linhas.push(`Taxa de administração${r.taxaPct ? ` (${String(r.taxaPct).replace('.', ',')}%)` : ''}: - ${brl(r.taxa)}`)
  for (const d of despesas) linhas.push(`${rotuloDespesa(d.categoria)}${d.descricao ? ` - ${d.descricao}` : ''}: - ${brl(d.valor)}`)
  linhas.push(`Valor do repasse: ${brl(r.liquido)}`)
  if (r.status === 'realizado' && r.dataRepasse) linhas.push(`Repassado em ${dataBR(r.dataRepasse)}.`)
  else if (r.previstoPara) linhas.push(`Previsto para ${dataBR(r.previstoPara)}.`)
  if (link) linhas.push(`Todos os seus repasses: ${link}`)
  return linhas.join('\n')
}
