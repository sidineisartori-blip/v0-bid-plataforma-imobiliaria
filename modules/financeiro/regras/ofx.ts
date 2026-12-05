/**
 * Leitor de extrato bancario OFX (Fase 4, Etapa 6 / 0035). Puro: recebe o texto do arquivo
 * e devolve as linhas (FITID, data, valor com sinal, descricao). Aceita OFX 1.x (SGML, tags
 * sem fechamento) e OFX 2.x (XML). O arquivo nao e guardado: so as linhas resolvidas vao
 * para o banco (conciliacoes), pela funcao conciliacao_resolver.
 */
import type { TipoLancamento } from './razao'

export interface LinhaOfx {
  fitid: string
  data: string // AAAA-MM-DD
  valor: number // com sinal: credito > 0, debito < 0
  descricao: string
}

export interface ExtratoOfx {
  banco: string | null
  conta: string | null
  inicio: string | null
  fim: string | null
  saldo: number | null
  linhas: LinhaOfx[]
}

export class OfxInvalido extends Error {}

/** Le o conteudo de uma tag (SGML ou XML) dentro de um bloco. */
function tag(bloco: string, nome: string): string | null {
  const m = bloco.match(new RegExp(`<${nome}>([^<\\r\\n]*)`, 'i'))
  return m ? m[1].trim() : null
}

/** 20261203, 20261203120000, 20261203120000.000[-3:BRT] -> 2026-12-03 */
export function dataOfx(v: string | null): string | null {
  if (!v) return null
  const m = v.match(/^(\d{4})(\d{2})(\d{2})/)
  if (!m) return null
  const [, a, mes, d] = m
  const iso = `${a}-${mes}-${d}`
  const dt = new Date(`${iso}T00:00:00Z`)
  return Number.isNaN(dt.getTime()) || dt.toISOString().slice(0, 10) !== iso ? null : iso
}

/** "-150.50", "-150,50", "1.234,56", "1,234.56" -> numero */
export function valorOfx(v: string | null): number | null {
  if (!v) return null
  let s = v.replace(/\s/g, '')
  if (!/^[+-]?[\d.,]+$/.test(s)) return null
  const ultVirg = s.lastIndexOf(',')
  const ultPonto = s.lastIndexOf('.')
  if (ultVirg > ultPonto) s = s.replace(/\./g, '').replace(',', '.')
  else s = s.replace(/,/g, '')
  const n = Number(s)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null
}

function limpar(t: string | null): string {
  return (t || '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ').trim().slice(0, 200)
}

/** Decodifica os bytes conforme o cabecalho (CHARSET:1252 e comum nos bancos brasileiros). */
export function textoDoArquivo(bytes: Uint8Array): string {
  const inicio = new TextDecoder('latin1').decode(bytes.slice(0, 600))
  const latin = /CHARSET:\s*(1252|ISO-8859-1|8859-1)/i.test(inicio) || /encoding="(windows-1252|iso-8859-1)"/i.test(inicio)
  return new TextDecoder(latin ? 'windows-1252' : 'utf-8').decode(bytes)
}

export function lerOfx(texto: string): ExtratoOfx {
  if (!/<OFX>/i.test(texto)) throw new OfxInvalido('Este arquivo não é um extrato OFX.')
  const blocos = texto.split(/<STMTTRN>/i).slice(1).map((b) => b.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0])
  const vistos = new Map<string, number>()
  const linhas: LinhaOfx[] = []
  for (const b of blocos) {
    const data = dataOfx(tag(b, 'DTPOSTED'))
    const valor = valorOfx(tag(b, 'TRNAMT'))
    if (!data || valor === null || valor === 0) continue
    const descricao = limpar([tag(b, 'NAME'), tag(b, 'MEMO')].filter(Boolean).join(' - ')) || 'Sem descrição'
    // sem FITID (alguns bancos): chave estavel pela data, valor e descricao (repetidas ganham #2, #3)
    let fitid = limpar(tag(b, 'FITID')).slice(0, 200)
    if (!fitid) {
      const base = `${data}|${valor.toFixed(2)}|${descricao}`
      const n = (vistos.get(base) || 0) + 1
      vistos.set(base, n)
      fitid = n > 1 ? `${base}#${n}` : base
    }
    linhas.push({ fitid, data, valor, descricao })
  }
  if (!linhas.length) throw new OfxInvalido('Nenhuma movimentação encontrada no arquivo.')
  const ledger = texto.split(/<LEDGERBAL>/i)[1] || ''
  return {
    banco: tag(texto, 'BANKID') || tag(texto, 'ORG'),
    conta: tag(texto, 'ACCTID'),
    inicio: dataOfx(tag(texto, 'DTSTART')),
    fim: dataOfx(tag(texto, 'DTEND')),
    saldo: valorOfx(tag(ledger, 'BALAMT')),
    linhas,
  }
}

// ---------- Tela ----------

export type OrigemSugestao = 'previsto' | 'cobranca' | 'parcela_venda' | 'repasse' | 'realizado'

export interface Sugestao { origem: OrigemSugestao; id: string; descricao: string; valor: number; data: string; dias: number }

export const ROTULO_ORIGEM: Record<OrigemSugestao, string> = {
  previsto: 'Conta prevista',
  cobranca: 'Aluguel em aberto',
  parcela_venda: 'Parcela de venda',
  repasse: 'Repasse ao proprietário',
  realizado: 'Já está no caixa',
}

/** O que o botao "É este" faz, em palavras. */
export function acaoDaSugestao(o: OrigemSugestao): string {
  switch (o) {
    case 'previsto': return 'marca como pago/recebido'
    case 'cobranca': return 'dá baixa no aluguel'
    case 'parcela_venda': return 'dá baixa na parcela'
    case 'repasse': return 'marca o repasse como feito'
    case 'realizado': return 'só confere, não lança de novo'
  }
}

/** Forma do recebimento pela descricao do banco (vai para a cobranca/parcela). */
export function formaDaLinha(descricao: string): 'pix' | 'boleto' | 'transferencia' {
  const d = descricao.toUpperCase()
  if (d.includes('PIX')) return 'pix'
  if (d.includes('BOLETO') || d.includes('TITULO') || d.includes('TÍTULO')) return 'boleto'
  return 'transferencia'
}

/** Categoria ja marcada em "Criar lançamento" (o financeiro troca se quiser). */
export function categoriaSugerida(tipo: TipoLancamento, descricao: string): string {
  const d = descricao.toUpperCase()
  if (tipo === 'saida') {
    if (/TARIFA|TAR\b|CESTA|PACOTE|MANUT.*CONTA|IOF/.test(d)) return 'tarifas_bancarias'
    if (/DARF|DAS\b|SIMPLES|ISS|IPTU|TRIBUTO|IMPOSTO/.test(d)) return 'impostos_taxas'
    if (/ZAP|VIVAREAL|OLX|IMOVELWEB|GOOGLE|FACEBOOK|META|INSTAGRAM/.test(d)) return 'marketing_portais'
    if (/SALARIO|SALÁRIO|PRO.?LABORE|FOLHA/.test(d)) return 'salarios_prolabore'
    if (/ALUGUEL/.test(d)) return 'aluguel_escritorio'
    return 'outra_despesa'
  }
  return 'outra_receita'
}

export interface ResumoConciliacao { total: number; conferidas: number; comSugestao: number; semPar: number }

export function resumoConciliacao(linhas: { conferida: boolean; sugestoes: unknown[] }[]): ResumoConciliacao {
  const conferidas = linhas.filter((l) => l.conferida).length
  const comSugestao = linhas.filter((l) => !l.conferida && l.sugestoes.length > 0).length
  return { total: linhas.length, conferidas, comSugestao, semPar: linhas.length - conferidas - comSugestao }
}
