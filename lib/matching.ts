import { categoriaDoTipo } from '@/lib/tipos-imovel'
/**
 * Motor de match do BID — PRD v1.0, secao 4.1.1.
 *
 * Cidade e eliminatoria (cidade diferente = 0%). Depois, soma de pontos:
 *   Preco compativel  +25  imovel entre 20% abaixo e 10% acima do valor pedido
 *   Quartos           +20  imovel >= pedido
 *   Banheiros         +20  imovel >= pedido
 *   Bairro            +20  bairro do imovel esta entre os pedidos, ou pedido em branco
 *   Extras            +15  +5 por item atendido (piscina, mobiliado, quintal)
 *
 * Um extra que o cliente nao pediu conta como atendido, do mesmo jeito que
 * bairro em branco: so perde ponto quem pediu e nao recebeu.
 *
 * Tambem e eliminatorio o tipo de negocio incompativel (venda x aluguel),
 * quando os dois lados usam valores conhecidos — o PRD nao cita, mas um
 * pedido de aluguel nao pode casar com um imovel a venda.
 */

export type BandaMatch = 'forte' | 'medio' | 'fraco'

export interface ImovelMatch {
  tipo_imovel?: string | null
  cidade: string | null
  bairro: string | null
  tipo_negocio?: string | null
  quartos: number | null
  banheiros: number | null
  valor: number | null
  valor_aluguel?: number | null
  piscina?: boolean | null
  mobiliado?: boolean | null
  quintal?: boolean | null
  tem_quintal?: boolean | null
}

export interface SolicitacaoMatch {
  tipo_imovel?: string | null
  cidade: string | null
  bairro_desejado?: string | null
  bairros_desejados?: string[] | null
  tipo_negocio?: string | null
  quartos: number | null
  banheiros: number | null
  valor_min?: number | null
  valor_max: number | null
  quer_piscina?: boolean | null
  quer_mobiliado?: boolean | null
  quer_quintal?: boolean | null
}

export interface ScoreDetalhado {
  cidade: boolean
  preco: number
  quartos: number
  banheiros: number
  bairro: number
  extras: number
}

export function normalizar(s: string | null | undefined): string {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Categoria comparavel; null quando o tipo e vago ('Outro', vazio) e nao deve eliminar. */
function categoriaComparavel(t: string | null | undefined) {
  const n = normalizar(t)
  if (!n || n === 'outro' || n === 'outros') return null
  return categoriaDoTipo(n)
}

const VENDA = new Set(['venda', 'comprar', 'compra'])
const LOCACAO = new Set(['locacao', 'alugar', 'aluguel', 'temporada'])

function familiaNegocio(t: string | null | undefined): 'venda' | 'locacao' | null {
  const n = normalizar(t)
  if (VENDA.has(n)) return 'venda'
  if (LOCACAO.has(n)) return 'locacao'
  return null
}

/** Lista de bairros pedidos: array novo, ou o campo texto antigo separado por virgula. */
export function bairrosPedidos(sol: SolicitacaoMatch): string[] {
  const lista = sol.bairros_desejados?.length
    ? sol.bairros_desejados
    : (sol.bairro_desejado || '').split(/[,;]/)
  return lista.map(normalizar).filter(Boolean)
}

export function calcularMatch(imovel: ImovelMatch, sol: SolicitacaoMatch): { score: number; detalhe: ScoreDetalhado } {
  const zero: ScoreDetalhado = { cidade: false, preco: 0, quartos: 0, banheiros: 0, bairro: 0, extras: 0 }

  if (!normalizar(imovel.cidade) || normalizar(imovel.cidade) !== normalizar(sol.cidade)) {
    return { score: 0, detalhe: zero }
  }

  const fi = familiaNegocio(imovel.tipo_negocio)
  const fs = familiaNegocio(sol.tipo_negocio)
  if (fi && fs && fi !== fs) return { score: 0, detalhe: { ...zero, cidade: true } }

  // Categoria eliminatoria: terreno nao casa com quem procura casa, nem
  // comercial com residencial (sem isso um terreno sem quartos fazia 100%)
  const ci = categoriaComparavel(imovel.tipo_imovel)
  const cs = categoriaComparavel(sol.tipo_imovel)
  if (ci && cs && ci !== cs) return { score: 0, detalhe: { ...zero, cidade: true } }

  const d: ScoreDetalhado = { ...zero, cidade: true }

  // Preco: para locacao usa o valor do aluguel quando existir
  const precoImovel = fi === 'locacao' && imovel.valor_aluguel ? imovel.valor_aluguel : (imovel.valor || 0)
  const pedido = sol.valor_max || 0
  if (pedido > 0 && precoImovel > 0 && precoImovel >= pedido * 0.8 && precoImovel <= pedido * 1.1) {
    d.preco = 25
  }

  if ((imovel.quartos || 0) >= (sol.quartos || 0)) d.quartos = 20
  if ((imovel.banheiros || 0) >= (sol.banheiros || 0)) d.banheiros = 20

  const bairros = bairrosPedidos(sol)
  if (bairros.length === 0 || bairros.includes(normalizar(imovel.bairro))) d.bairro = 20

  if (!sol.quer_piscina || imovel.piscina) d.extras += 5
  if (!sol.quer_mobiliado || imovel.mobiliado) d.extras += 5
  if (!sol.quer_quintal || imovel.quintal || imovel.tem_quintal) d.extras += 5

  const score = d.preco + d.quartos + d.banheiros + d.bairro + d.extras
  return { score, detalhe: d }
}

/** Faixas do PRD 5.3: forte 80-100, medio 51-79, fraco ate 50. */
export function bandaMatch(score: number): BandaMatch {
  if (score >= 80) return 'forte'
  if (score >= 51) return 'medio'
  return 'fraco'
}

/** PRD 5.4: notifica cliente por WhatsApp acima de 70%. */
export const LIMIAR_NOTIFICAR_CLIENTE = 70

// ---------- Sigilo (PRD 4.2) ----------

const CAMPOS_SOLICITACAO_PUBLICOS = [
  'id', 'corretor_id', 'tipo_negocio', 'tipo_imovel', 'cidade', 'bairro_desejado', 'bairros_desejados',
  'quartos', 'banheiros', 'vagas', 'valor_min', 'valor_max', 'tem_animal', 'prazo_fechar',
  'quer_piscina', 'quer_mobiliado', 'quer_quintal', 'status', 'created_at',
] as const

const CAMPOS_IMOVEL_PUBLICOS = [
  'id', 'corretor_id', 'titulo', 'tipo_negocio', 'tipo_imovel', 'cidade', 'bairro', 'estado',
  'quartos', 'banheiros', 'vagas', 'area_total', 'valor', 'valor_aluguel', 'image_urls',
  'aceita_animal', 'piscina', 'mobiliado', 'quintal', 'tem_quintal', 'status', 'created_at',
] as const

function pick<T extends Record<string, unknown>>(obj: T, campos: readonly string[]) {
  const out: Record<string, unknown> = {}
  for (const c of campos) if (c in obj) out[c] = obj[c]
  return out
}

/** Remove nome, contato e endereco do cliente. O corretor dono continua vendo tudo. */
export function solicitacaoSigilosa(sol: Record<string, unknown>, viewerId: string) {
  if (sol.corretor_id === viewerId) return sol
  return pick(sol, CAMPOS_SOLICITACAO_PUBLICOS)
}

/** Remove dados do proprietario e endereco exato. O corretor dono continua vendo tudo. */
export function imovelSigiloso(im: Record<string, unknown>, viewerId: string) {
  if (im.corretor_id === viewerId) return im
  return pick(im, CAMPOS_IMOVEL_PUBLICOS)
}
