/**
 * Utilitários de vencimento — usados no ERP, Dashboard e listagens.
 * Lógica inspirada no padrão do Superlógica: status inline com urgência visual.
 */

export type VencimentoStatus =
  | 'vence_hoje'
  | 'vence_amanha'
  | 'vence_em_breve'   // 2–7 dias
  | 'a_vencer'         // 8–30 dias
  | 'venceu_hoje'
  | 'atrasado_leve'    // 1–3 dias
  | 'atrasado'         // 4–15 dias
  | 'atrasado_grave'   // > 15 dias
  | 'sem_data'
  | 'ok'               // > 30 dias

export interface VencimentoInfo {
  status: VencimentoStatus
  label: string        // ex: "Vence amanhã", "Venceu há 3 dias"
  dias: number         // positivo = futuro, negativo = passado
  cor: string
  bgCor: string
}

// RSK-10: "hoje" e sempre o dia em Brasilia, mesmo no servidor (Vercel roda em UTC).
// Antes, das 21h a meia-noite o vencimento aparecia com 1 dia de diferenca.
/** Dia (AAAA-MM-DD) em America/Sao_Paulo. */
export function diaSP(agora: Date = new Date()): string {
  return agora.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
}

/** Data do valor: AAAA-MM-DD fica como esta; data-hora vira o dia em Brasilia. */
function diaDe(valor: string): string {
  return valor.length === 10 ? valor : diaSP(new Date(valor))
}

function utc(dia: string): number {
  const [a, m, d] = dia.slice(0, 10).split('-').map(Number)
  return Date.UTC(a, m - 1, d)
}

/** Dias de calendario de `de` ate `ate` (AAAA-MM-DD). */
export function diasEntre(de: string, ate: string): number {
  return Math.round((utc(ate) - utc(de)) / 86400000)
}

export function calcVencimento(dataISO: string | null | undefined, agora: Date = new Date()): VencimentoInfo {
  if (!dataISO) return { status: 'sem_data', label: '—', dias: 0, cor: '#64748B', bgCor: 'rgba(100,116,139,0.1)' }

  const diff = diasEntre(diaSP(agora), diaDe(dataISO))

  // Vencido primeiro: antes, um diff negativo caia em 'diff <= 7' ("Vence em -3d")
  // e os estados de atraso nunca apareciam (bug achado pelos testes em 2026-12-02)
  if (diff < 0) {
    const atraso = -diff
    if (atraso <= 3)  return { status: 'atrasado_leve', label: `Venceu há ${atraso}d`, dias: diff, cor: '#DC2626', bgCor: 'rgba(220,38,38,0.1)'  }
    if (atraso <= 15) return { status: 'atrasado',      label: `Atrasado ${atraso}d`,  dias: diff, cor: '#DC2626', bgCor: 'rgba(220,38,38,0.12)' }
    return              { status: 'atrasado_grave', label: `Atrasado ${atraso}d`,  dias: diff, cor: '#DC2626', bgCor: 'rgba(220,38,38,0.16)' }
  }
  if (diff === 0)  return { status: 'vence_hoje',    label: 'Vence hoje',          dias: 0,    cor: '#DC2626', bgCor: 'rgba(220,38,38,0.12)' }
  if (diff === 1)  return { status: 'vence_amanha',  label: 'Vence amanhã',        dias: 1,    cor: '#1D4ED8', bgCor: 'rgba(29,78,216,0.12)' }
  if (diff <= 7)   return { status: 'vence_em_breve',label: `Vence em ${diff}d`,   dias: diff, cor: '#1D4ED8', bgCor: 'rgba(29,78,216,0.1)'  }
  if (diff <= 30)  return { status: 'a_vencer',      label: `Vence em ${diff}d`,   dias: diff, cor: '#64748B', bgCor: 'rgba(100,116,139,0.08)' }
  if (diff > 30)   return { status: 'ok',            label: `Vence em ${diff}d`,   dias: diff, cor: '#15803D', bgCor: 'rgba(21,128,61,0.08)'  }

  const atraso = Math.abs(diff)
  if (atraso === 0) return { status: 'venceu_hoje',   label: 'Venceu hoje',         dias: diff, cor: '#DC2626', bgCor: 'rgba(220,38,38,0.12)' }
  if (atraso <= 3)  return { status: 'atrasado_leve', label: `Venceu há ${atraso}d`,dias: diff, cor: '#DC2626', bgCor: 'rgba(220,38,38,0.1)'  }
  if (atraso <= 15) return { status: 'atrasado',      label: `Atrasado ${atraso}d`, dias: diff, cor: '#DC2626', bgCor: 'rgba(220,38,38,0.12)' }
  return              { status: 'atrasado_grave', label: `Atrasado ${atraso}d`, dias: diff, cor: '#DC2626', bgCor: 'rgba(220,38,38,0.16)' }
}

/** Calcula se um contrato de locação precisa de reajuste (aniversário nos próximos 30 dias) */
export function calcReajuste(dataInicioISO: string | null | undefined, indice: string | null, agora: Date = new Date()): {
  precisaReajuste: boolean
  diasParaAniversario: number
  label: string
} {
  if (!dataInicioISO) return { precisaReajuste: false, diasParaAniversario: Infinity, label: '' }

  const hoje = diaSP(agora)
  const [, mi, di] = diaDe(dataInicioISO).split('-')
  const anoHoje = Number(hoje.slice(0, 4))
  // Proximo aniversario anual (29/02 vira 01/03 em ano comum, como antes)
  const noAno = (ano: number) => { const d = new Date(Date.UTC(ano, Number(mi) - 1, Number(di))); return d.toISOString().slice(0, 10) }
  let proximo = noAno(anoHoje)
  if (diasEntre(hoje, proximo) < 0) proximo = noAno(anoHoje + 1)

  const dias = diasEntre(hoje, proximo)
  const precisaReajuste = dias <= 30

  return {
    precisaReajuste,
    diasParaAniversario: dias,
    label: precisaReajuste
      ? dias === 0 ? `Reajuste hoje (${indice || 'IGPM'})`
      : dias === 1 ? `Reajuste amanhã (${indice || 'IGPM'})`
      : `Reajuste em ${dias}d (${indice || 'IGPM'})`
      : '',
  }
}

/** Formata valor em BRL sem centavos para KPIs */
export function fmtBRL(v: number): string {
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1).replace('.', ',')}M`
  if (v >= 1_000)     return `R$ ${(v / 1_000).toFixed(0)}k`
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(v)
}

/** Formata valor completo */
export function fmtBRLFull(v: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v)
}

/** Mês anterior / seguinte para navegação temporal */
export function mesAnterior(mes: string): string {
  const [ano, m] = mes.split('-').map(Number)
  const d = new Date(ano, m - 2, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
export function mesSeguinte(mes: string): string {
  const [ano, m] = mes.split('-').map(Number)
  const d = new Date(ano, m, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
export function mesAtual(agora: Date = new Date()): string {
  return diaSP(agora).slice(0, 7)
}
export function formatarMes(mes: string): string {
  const [ano, m] = mes.split('-').map(Number)
  const nomes = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
  return `${nomes[m - 1]} ${ano}`
}
