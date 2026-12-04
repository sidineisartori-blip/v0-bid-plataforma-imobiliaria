import { ETAPAS, normalizarEtapa, type Etapa } from '@/lib/kanban'

/**
 * Painel do gestor (0029): monta as linhas por corretor a partir do JSON de
 * public.painel_equipe. Funcao pura (sem banco), testada no Vitest.
 */

export interface PainelBruto {
  inicio: string
  fim: string
  membros: { usuario_id: string; papel: string }[]
  funil: { corretor_id: string | null; coluna: string | null; total: number }[]
  fechados: { corretor_id: string | null; total: number }[]
  comissoes: { corretor_id: string | null; prevista: number; paga: number; pendentes: number }[]
  imobiliaria_paga: number
  visitas: { corretor_id: string | null; total: number; realizadas: number }[]
  propostas: { corretor_id: string | null; total: number; aceitas: number }[]
}

export interface LinhaPainel {
  id: string
  nome: string
  papel: string
  funil: Record<Etapa, number>
  abertos: number
  fechados: number
  comissaoPrevista: number
  comissaoPaga: number
  pendentes: number
  visitas: number
  visitasRealizadas: number
  propostas: number
  propostasAceitas: number
}

export interface Painel {
  linhas: LinhaPainel[]
  totais: Omit<LinhaPainel, 'id' | 'nome' | 'papel'> & { imobiliariaPaga: number }
}

export const ROTULO_PAPEL_EQUIPE: Record<string, string> = {
  dono: 'Dono', gestor: 'Gestor', corretor: 'Corretor', financeiro: 'Financeiro', assistente: 'Assistente', saiu: 'Saiu da equipe',
}

const SEM_DONO = 'sem-responsavel'

function funilVazio(): Record<Etapa, number> {
  return Object.fromEntries(ETAPAS.map((e) => [e, 0])) as Record<Etapa, number>
}

function linhaVazia(id: string, nome: string, papel: string): LinhaPainel {
  return {
    id, nome, papel, funil: funilVazio(), abertos: 0, fechados: 0, comissaoPrevista: 0, comissaoPaga: 0,
    pendentes: 0, visitas: 0, visitasRealizadas: 0, propostas: 0, propostasAceitas: 0,
  }
}

/** Uma linha por membro ativo (na ordem de entrada) + quem saiu mas tem registro na imobiliaria (D5). */
export function montarPainel(b: PainelBruto, nomes: Record<string, string>): Painel {
  const linhas = new Map<string, LinhaPainel>()
  for (const m of b.membros || []) linhas.set(m.usuario_id, linhaVazia(m.usuario_id, nomes[m.usuario_id] || 'Corretor', m.papel))
  const linha = (id: string | null) => {
    const k = id || SEM_DONO
    if (!linhas.has(k)) linhas.set(k, linhaVazia(k, id ? nomes[id] || 'Corretor' : 'Sem responsável', 'saiu'))
    return linhas.get(k)!
  }
  const n = (v: unknown) => Number(v) || 0

  for (const f of b.funil || []) {
    const l = linha(f.corretor_id)
    const etapa = normalizarEtapa(f.coluna)
    l.funil[etapa] += n(f.total)
    if (etapa !== 'Fechamento') l.abertos += n(f.total)
  }
  for (const f of b.fechados || []) linha(f.corretor_id).fechados += n(f.total)
  for (const c of b.comissoes || []) {
    const l = linha(c.corretor_id)
    l.comissaoPrevista += n(c.prevista)
    l.comissaoPaga += n(c.paga)
    l.pendentes += n(c.pendentes)
  }
  for (const v of b.visitas || []) {
    const l = linha(v.corretor_id)
    l.visitas += n(v.total)
    l.visitasRealizadas += n(v.realizadas)
  }
  for (const p of b.propostas || []) {
    const l = linha(p.corretor_id)
    l.propostas += n(p.total)
    l.propostasAceitas += n(p.aceitas)
  }

  // Quem saiu e nao tem nenhum numero nao aparece
  const todas = [...linhas.values()].filter((l) => l.papel !== 'saiu' || temMovimento(l))
  const totais = {
    ...linhaVazia('', '', ''),
    imobiliariaPaga: n(b.imobiliaria_paga),
  }
  for (const l of todas) {
    for (const e of ETAPAS) totais.funil[e] += l.funil[e]
    totais.abertos += l.abertos
    totais.fechados += l.fechados
    totais.comissaoPrevista += l.comissaoPrevista
    totais.comissaoPaga += l.comissaoPaga
    totais.pendentes += l.pendentes
    totais.visitas += l.visitas
    totais.visitasRealizadas += l.visitasRealizadas
    totais.propostas += l.propostas
    totais.propostasAceitas += l.propostasAceitas
  }
  const { id: _i, nome: _n, papel: _p, ...resto } = totais
  void _i; void _n; void _p
  return { linhas: todas, totais: resto }
}

function temMovimento(l: LinhaPainel): boolean {
  return l.abertos + l.funil.Fechamento + l.fechados + l.comissaoPrevista + l.comissaoPaga + l.visitas + l.propostas > 0
}

/** Meses em botoes: este, o passado e o anterior. Devolve 'YYYY-MM-01'. */
export function mesesParaEscolher(hoje: Date): { rotulo: string; valor: string }[] {
  const rotulos = ['Este mês', 'Mês passado']
  return [0, 1, 2].map((atras) => {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - atras, 1)
    const valor = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
    const rotulo = rotulos[atras] || d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
    return { rotulo: rotulo.charAt(0).toUpperCase() + rotulo.slice(1), valor }
  })
}

export const MES_VALIDO = /^\d{4}-(0[1-9]|1[0-2])-01$/
