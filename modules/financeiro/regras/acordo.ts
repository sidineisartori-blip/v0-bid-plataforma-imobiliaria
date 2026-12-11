/**
 * Acordo de parcelamento de dívida (0043, benchmark P3 item 9). Três escolhas prontas;
 * o cálculo que vale é o do banco (acordo_criar). Aqui só a prévia, com o mesmo arredondamento.
 */

export type OpcaoEncargos = 'tudo' | 'perdoar_juros' | 'perdoar_multa_juros'

export const OPCOES_ENCARGOS: { valor: OpcaoEncargos; rotulo: string }[] = [
  { valor: 'tudo', rotulo: 'Cobrar multa e juros' },
  { valor: 'perdoar_juros', rotulo: 'Perdoar os juros' },
  { valor: 'perdoar_multa_juros', rotulo: 'Perdoar multa e juros' },
]
export const OPCOES_PARCELAS = [1, 2, 3, 4, 5, 6] as const
export const OPCOES_PRIMEIRA = [
  { valor: 3, rotulo: 'Em 3 dias' },
  { valor: 7, rotulo: 'Em 7 dias' },
  { valor: 15, rotulo: 'Em 15 dias' },
] as const

export const ehOpcaoEncargos = (v: unknown): v is OpcaoEncargos => OPCOES_ENCARGOS.some((o) => o.valor === v)
export const ehParcelas = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 6
export const ehPrimeira = (v: unknown): v is 3 | 7 | 15 => v === 3 || v === 7 || v === 15

export interface Atrasada { valor: number; vencimento: string } // AAAA-MM-DD

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
const diasEntre = (de: string, ate: string) =>
  Math.round((Date.UTC(+ate.slice(0, 4), +ate.slice(5, 7) - 1, +ate.slice(8, 10)) - Date.UTC(+de.slice(0, 4), +de.slice(5, 7) - 1, +de.slice(8, 10))) / 86_400_000)

function somarMeses(iso: string, dias: number, meses: number): string {
  const d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + dias))
  const alvo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + meses, 1))
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate()
  alvo.setUTCDate(Math.min(d.getUTCDate(), ultimo)) // como o interval do Postgres: 31/01 + 1 mês = 28/02
  return alvo.toISOString().slice(0, 10)
}

export interface PreviaAcordo {
  aluguel: number; multa: number; juros: number; encargos: number; perdoado: number; total: number
  parcelas: { numero: number; valor: number; vencimento: string }[]
}

/** Prévia do acordo (igual a acordo_criar): multa e juros calculados hoje, parcelas iguais, a última leva os centavos. */
export function simularAcordo(atrasadas: Atrasada[], cfg: { multaPct: number; jurosMesPct: number },
  escolha: { encargos: OpcaoEncargos; parcelas: number; primeiraEm: number }, hoje: string): PreviaAcordo {
  let aluguel = 0, multa = 0, juros = 0
  for (const a of atrasadas) {
    aluguel = r2(aluguel + a.valor)
    multa = r2(multa + r2(a.valor * cfg.multaPct / 100))
    juros = r2(juros + r2(a.valor * (cfg.jurosMesPct / 100 / 30) * Math.max(0, diasEntre(a.vencimento, hoje))))
  }
  const encargos = escolha.encargos === 'tudo' ? r2(multa + juros) : escolha.encargos === 'perdoar_juros' ? multa : 0
  const total = r2(aluguel + encargos)
  const base = Math.trunc((total / escolha.parcelas) * 100) / 100
  const parcelas = Array.from({ length: escolha.parcelas }, (_, i) => ({
    numero: i + 1,
    valor: i === escolha.parcelas - 1 ? r2(total - base * (escolha.parcelas - 1)) : base,
    vencimento: somarMeses(hoje, escolha.primeiraEm, i),
  }))
  return { aluguel, multa, juros, encargos, perdoado: r2(multa + juros - encargos), total, parcelas }
}
