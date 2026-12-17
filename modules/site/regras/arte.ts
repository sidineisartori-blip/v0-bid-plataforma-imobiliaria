/**
 * Regras da arte do post do imóvel (feed 4:5 e story 9:16). Funções puras: o desenho
 * (canvas) fica em componentes/desenhar-arte.ts e só lê o que sai daqui.
 *
 * Identidade (ARTES SARTORI/LEIA-ME.md): azul para o que é construído (casa, apartamento,
 * comercial), verde para terra (terreno, chácara); coral para selos; fonte Source Sans 3.
 */
import { categoriaDoTipo } from '@/lib/tipos-imovel'
import type { DadosArteImovel, FormatoArte } from '../tipos'

/** Cores da peça (identidade da arte, não da interface do BID: o canvas não lê tokens CSS). */
export const PALETA_ARTE = {
  navy: '#0B2447',
  azul: '#1F4FA8',
  verde: '#1D9E75',
  coral: '#E9A28F',
  cinza: '#5B6676',
  claro: '#EEF3F9',
  ceu: '#9FD0EE',
  zap: '#25D366',
} as const

export const LARGURA_ARTE = 1080

export const MEDIDAS_ARTE = {
  feed: { H: 1350, fotoH: 760, seloY: 34, tTop: 64, gLocal: 54, gStats: 36, statH: 96, gPreco: 46, gValor: 76, rodY: 1210 },
  story: { H: 1920, fotoH: 1000, seloY: 150, tTop: 70, gLocal: 56, gStats: 40, statH: 104, gPreco: 50, gValor: 80, rodY: 1490 },
} as const

export const MAX_FOTOS_ARTE = 3

export type IconeArte = 'quarto' | 'banho' | 'vaga' | 'area' | 'moeda'

export interface NumeroArte {
  icone: IconeArte
  valor: string
  rotulo: string
  /** Complemento ao lado do número ("· 1 suíte") */
  sufixo?: string
}

// ── Texto ─────────────────────────────────────────────────────────────────
const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '')
const NUM = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })
const INTEIRO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })

function positivo(n: number | null | undefined): number {
  const v = Number(n)
  return Number.isFinite(v) && v > 0 ? v : 0
}

export function formatarNumeroArte(n: number): string {
  return NUM.format(n)
}

// ── Tipo e negócio ────────────────────────────────────────────────────────
export function ehLocacaoArte(negocio: string | null | undefined): boolean {
  return /^loca/i.test(semAcento(negocio || '').trim())
}

/** Terra (terreno, chácara) fica verde; o que é construído fica azul. */
export function grupoDaArte(tipo: string | null | undefined): 'terra' | 'construido' {
  const c = categoriaDoTipo(tipo)
  return c === 'terreno' || c === 'rural' ? 'terra' : 'construido'
}

export function corDaArte(tipo: string | null | undefined): string {
  return grupoDaArte(tipo) === 'terra' ? PALETA_ARTE.verde : PALETA_ARTE.azul
}

/** "Chácara / Sítio" → "Chácara"; "Comercial" → "Imóvel comercial". */
export function nomeDoTipoArte(tipo: string | null | undefined): string {
  const base = (tipo || '').split('/')[0].trim()
  if (!base) return 'Imóvel'
  if (/^comercial$/i.test(base)) return 'Imóvel comercial'
  return base.charAt(0).toUpperCase() + base.slice(1)
}

function feminino(tipo: string): boolean {
  return /^(casa|chacara|sala|loja|kitnet|cobertura|fazenda|edicula)/i.test(semAcento(nomeDoTipoArte(tipo)))
}

/** Faixa colorida sobre a foto: "CASA À VENDA", "TERRENO PARA ALUGAR". */
export function faixaDaArte(d: Pick<DadosArteImovel, 'tipo_imovel' | 'tipo_negocio'>): string {
  return `${nomeDoTipoArte(d.tipo_imovel).toUpperCase()} ${ehLocacaoArte(d.tipo_negocio) ? 'PARA ALUGAR' : 'À VENDA'}`
}

// ── Área ──────────────────────────────────────────────────────────────────
export function areaDaArte(d: Pick<DadosArteImovel, 'tipo_imovel' | 'area_total' | 'area_util'>): { m2: number; rotulo: string } | null {
  const util = positivo(d.area_util)
  const total = positivo(d.area_total)
  if (grupoDaArte(d.tipo_imovel) === 'terra') {
    const a = total || util
    return a ? { m2: a, rotulo: 'Área total' } : null
  }
  if (util) return { m2: util, rotulo: /^(apartamento|flat|studio|cobertura|kitnet)/i.test(semAcento(d.tipo_imovel || '')) ? 'Privativa' : 'Construída' }
  return total ? { m2: total, rotulo: 'Área total' } : null
}

/** Áreas grandes (chácara, gleba) em hectares, que é como se anuncia. */
export function textoAreaArte(m2: number): string {
  return m2 >= 10000 ? `${formatarNumeroArte(m2 / 10000)} ha` : `${formatarNumeroArte(m2)} m²`
}

// ── Título, local, números e destaques ───────────────────────────────────
export function tituloDaArte(d: DadosArteImovel): string {
  const nome = nomeDoTipoArte(d.tipo_imovel)
  const area = areaDaArte(d)
  const deArea = area ? `${nome} de ${textoAreaArte(area.m2)}` : nome
  if (categoriaDoTipo(d.tipo_imovel) !== 'residencial') return deArea
  const q = positivo(d.quartos)
  if (!q) return deArea
  return `${nome} com ${q} ${q === 1 ? 'quarto' : 'quartos'}${d.piscina ? ' e piscina' : ''}`
}

export function localDaArte(d: Pick<DadosArteImovel, 'bairro' | 'cidade'>): string {
  return [d.bairro?.trim(), d.cidade?.trim()].filter(Boolean).join(' · ')
}

/** Caixas de números (até 4). Terra começa pela área; construído pelos cômodos. */
export function numerosDaArte(d: DadosArteImovel): NumeroArte[] {
  const cat = categoriaDoTipo(d.tipo_imovel)
  const terra = grupoDaArte(d.tipo_imovel) === 'terra'
  const area = areaDaArte(d)
  const caixaArea: NumeroArte | null = area ? { icone: 'area', valor: textoAreaArte(area.m2), rotulo: area.rotulo } : null
  const out: NumeroArte[] = []
  if (terra && caixaArea) out.push(caixaArea)

  if (cat !== 'terreno') {
    const q = positivo(d.quartos), s = positivo(d.suites), b = positivo(d.banheiros), v = positivo(d.vagas)
    if (q && cat !== 'comercial') {
      out.push({ icone: 'quarto', valor: String(q), rotulo: q === 1 ? 'Quarto' : 'Quartos', sufixo: s ? `· ${s} ${s === 1 ? 'suíte' : 'suítes'}` : undefined })
    }
    if (b) out.push({ icone: 'banho', valor: String(b), rotulo: b === 1 ? 'Banheiro' : 'Banheiros' })
    if (v) out.push({ icone: 'vaga', valor: String(v), rotulo: v === 1 ? 'Vaga' : 'Vagas' })
  }
  if (!terra && caixaArea) out.push(caixaArea)

  // Terreno à venda: o preço do metro quadrado é o número que o comprador compara
  if (cat === 'terreno' && area && !ehLocacaoArte(d.tipo_negocio) && positivo(d.valor) && area.m2 < 10000) {
    out.push({ icone: 'moeda', valor: `R$ ${INTEIRO.format(positivo(d.valor) / area.m2)}`, rotulo: 'Por m²' })
  }
  return out.slice(0, 4)
}

/** Até 3 destaques, só do que está marcado no cadastro. */
export function destaquesDaArte(d: DadosArteImovel): string[] {
  const formas = (d.formas_pagamento || []).map((f) => semAcento(f).toLowerCase())
  const tem = (t: string) => formas.some((f) => f.includes(t))
  const locacao = ehLocacaoArte(d.tipo_negocio)
  const l: string[] = []
  if (d.piscina) l.push('Piscina')
  if (!locacao) {
    if (tem('financiamento')) l.push('Aceita financiamento')
    if (tem('fgts')) l.push('Aceita FGTS')
    if (tem('permuta')) l.push('Aceita permuta')
    if (tem('parcelado')) l.push('Parcela direto')
  }
  if (d.tem_quintal) l.push('Quintal')
  if (d.mobiliado) l.push(feminino(d.tipo_imovel) ? 'Mobiliada' : 'Mobiliado')
  if (locacao && d.aceita_animal) l.push('Aceita pet')
  return l.slice(0, 3)
}

// ── Valor ─────────────────────────────────────────────────────────────────
/** Na locação o aluguel fica em `valor` (como no site); `valor_aluguel` é o reserva. */
export function valorDaArte(d: Pick<DadosArteImovel, 'tipo_negocio' | 'valor' | 'valor_aluguel'>): { rotulo: string; numero: string | null; mensal: boolean } {
  const locacao = ehLocacaoArte(d.tipo_negocio)
  const v = locacao ? positivo(d.valor) || positivo(d.valor_aluguel) : positivo(d.valor)
  return { rotulo: locacao ? 'ALUGUEL' : 'VALOR', numero: v ? INTEIRO.format(v) : null, mensal: locacao }
}

// ── Selo ──────────────────────────────────────────────────────────────────
export const SEM_SELO = 'Nenhum'

/** Opções do selo (escolha única, sem texto livre). */
export function selosDaArte(d: Pick<DadosArteImovel, 'tipo_negocio'>): string[] {
  return [SEM_SELO, 'Novidade', 'Oportunidade', 'Baixou o preço', 'Lançamento', ehLocacaoArte(d.tipo_negocio) ? 'Alugado' : 'Vendido']
}

export function seloPadrao(d: Pick<DadosArteImovel, 'tipo_negocio' | 'status' | 'lancamento'>): string {
  if (d.status === 'concluido') return ehLocacaoArte(d.tipo_negocio) ? 'Alugado' : 'Vendido'
  if (d.lancamento) return 'Lançamento'
  return SEM_SELO
}

/** Texto do selo na arte ("" = sem selo). */
export function textoDoSelo(opcao: string): string {
  return !opcao || opcao === SEM_SELO ? '' : opcao.toUpperCase()
}

export function seloFechado(texto: string): boolean {
  return texto === 'VENDIDO' || texto === 'ALUGADO'
}

// ── Marca ─────────────────────────────────────────────────────────────────
/** "25226-F" + "PR" → "Creci 25226/PR" (o F de pessoa física sai; o J fica). */
export function textoCreci(creci: string | null | undefined, uf: string | null | undefined): string | null {
  const n = (creci || '').trim().replace(/^creci\s*/i, '').replace(/[-\s]*F$/i, '')
  if (!n) return null
  const u = (uf || '').trim().toUpperCase()
  return `Creci ${n}${u && !n.includes('/') ? `/${u}` : ''}`
}

export function partesTelefone(t: string | null | undefined): { ddd: string; numero: string } | null {
  let d = (t || '').replace(/\D/g, '')
  if (d.startsWith('55') && d.length >= 12) d = d.slice(2)
  if (d.length === 11) return { ddd: `(${d.slice(0, 2)})`, numero: `${d.slice(2, 7)}-${d.slice(7)}` }
  if (d.length === 10) return { ddd: `(${d.slice(0, 2)})`, numero: `${d.slice(2, 6)}-${d.slice(6)}` }
  return null
}

/** "https://www.sartoricorretordeimoveis.com.br" → "sartoricorretordeimoveis.com.br" */
export function textoDoSite(url: string | null | undefined): string | null {
  const s = (url || '').trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '')
  return s || null
}

// ── Fotos ─────────────────────────────────────────────────────────────────
/**
 * O canvas só exporta a imagem se as fotos vierem do mesmo endereço (CORS). As fotos
 * externas passam pelo otimizador do Next (`/_next/image`), que aceita os hosts de
 * `next.config.mjs` e devolve a foto a partir do próprio BID. Qualidade 75: no Next 16 é a
 * única aceita sem `images.qualities` (com 80 a Vercel responde 400).
 */
export function urlParaCanvas(u: string, largura = 1920): string {
  if (!/^https?:\/\//i.test(u)) return u
  return `/_next/image?url=${encodeURIComponent(u)}&w=${largura}&q=75`
}

/** Terra fica melhor com uma foto grande; construído mostra fachada e dois ambientes. */
export function fotosPadrao(d: Pick<DadosArteImovel, 'tipo_imovel' | 'image_urls'>): number[] {
  const n = Math.min(d.image_urls.length, grupoDaArte(d.tipo_imovel) === 'terra' ? 1 : MAX_FOTOS_ARTE)
  return Array.from({ length: n }, (_, i) => i)
}

/** Clique numa miniatura: marca (vai para o fim da fila) ou desmarca. Máximo 3. */
export function alternarFoto(escolhidas: readonly number[], i: number): number[] {
  if (escolhidas.includes(i)) return escolhidas.filter((x) => x !== i)
  if (escolhidas.length >= MAX_FOTOS_ARTE) return [...escolhidas]
  return [...escolhidas, i]
}

export interface Retangulo { x: number; y: number; w: number; h: number }

/** Onde cada foto entra: 1 grande; 2 lado a lado (story: empilhadas); 3 = principal + 2. */
export function vagasDasFotos(n: number, formato: FormatoArte): Retangulo[] {
  const W = LARGURA_ARTE, fotoH = MEDIDAS_ARTE[formato].fotoH, g = 6
  if (n <= 1) return [{ x: 0, y: 0, w: W, h: fotoH }]
  if (formato === 'story') {
    const h1 = Math.round(fotoH * 0.6), h2 = fotoH - h1 - g
    if (n === 2) return [{ x: 0, y: 0, w: W, h: h1 }, { x: 0, y: h1 + g, w: W, h: h2 }]
    const w2 = (W - g) / 2
    return [{ x: 0, y: 0, w: W, h: h1 }, { x: 0, y: h1 + g, w: w2, h: h2 }, { x: w2 + g, y: h1 + g, w: w2, h: h2 }]
  }
  if (n === 2) {
    const w1 = (W - g) / 2
    return [{ x: 0, y: 0, w: w1, h: fotoH }, { x: w1 + g, y: 0, w: w1, h: fotoH }]
  }
  const w1 = 700, w2 = W - w1 - g, h2 = (fotoH - g) / 2
  return [{ x: 0, y: 0, w: w1, h: fotoH }, { x: w1 + g, y: 0, w: w2, h: h2 }, { x: w1 + g, y: h2 + g, w: w2, h: h2 }]
}
