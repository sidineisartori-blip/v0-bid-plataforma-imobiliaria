/**
 * Aceite eletronico proprio (Fase 3, Etapa 4 — 0027; D1). As guardas de verdade
 * ficam no servidor (token, documento sem mudanca, nome conferido) e no banco
 * (link unico aberto por parte, desfecho imutavel). Aqui: rotulos, textos e regras puras.
 */
import { normalizar } from '@/lib/matching'

export type DocumentoTipo = 'termo_parceria' | 'contrato'
export type Parte = 'proponente' | 'receptor' | 'cliente' | 'proprietario'

export const ROTULO_PARTE: Record<Parte, string> = {
  proponente: 'Corretor proponente',
  receptor: 'Corretor receptor',
  cliente: 'Cliente',
  proprietario: 'Proprietário',
}

export const ROTULO_DOCUMENTO: Record<DocumentoTipo, string> = {
  termo_parceria: 'Termo de parceria',
  contrato: 'Contrato',
}

export const PARTES_DO_DOCUMENTO: Record<DocumentoTipo, Parte[]> = {
  termo_parceria: ['proponente', 'receptor'],
  contrato: ['cliente', 'proprietario'],
}

export function ehDocumentoTipo(x: unknown): x is DocumentoTipo {
  return x === 'termo_parceria' || x === 'contrato'
}

export const TOKEN_ACEITE = /^[A-Za-z0-9_-]{32}$/

/**
 * Nome digitado confere com o cadastro: primeiro e ultimo nome iguais (sem
 * acento, sem caixa). Cadastro com um nome so: basta ele. Igual a Autorizacao de Venda.
 */
export function nomeConfere(cadastro: string, digitado: string): boolean {
  const partes = (s: string) => normalizar(s).replace(/[^a-z\s]/g, ' ').split(' ').filter(Boolean)
  const cad = partes(cadastro)
  const dig = partes(digitado)
  if (cad.length === 0) return false
  const minimo = Math.min(2, cad.length)
  return dig.length >= minimo && dig[0] === cad[0] && dig[dig.length - 1] === cad[cad.length - 1]
}

/** Texto que entra no hash do aceite (documento + quem + quando). */
export function textoDoAceite(texto: string, nome: string, quando: string): string {
  return `${texto}\n---\nACEITO POR: ${nome}\nEM: ${quando}`
}

export type SituacaoParte = 'aceito' | 'recusado' | 'aguardando' | 'vencido' | 'sem_link'

export interface LinhaAceite {
  parte: string
  created_at: string
  expira_em: string
  aceito_em: string | null
  recusado_em: string | null
  cancelado_em: string | null
  nome_conferido: string | null
  hash_documento: string
}

/**
 * Situacao de cada parte pela linha mais recente (cancelados nao contam).
 * `versaoAntiga`: o aceite foi feito sobre um texto que mudou depois.
 */
export function situacaoDasPartes(partes: Parte[], linhas: LinhaAceite[], hashAtual: string | null, agora = new Date()) {
  return partes.map((parte) => {
    const ultima = linhas
      .filter((l) => l.parte === parte && !l.cancelado_em)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
    let situacao: SituacaoParte = 'sem_link'
    if (ultima?.aceito_em) situacao = 'aceito'
    else if (ultima?.recusado_em) situacao = 'recusado'
    else if (ultima) situacao = new Date(ultima.expira_em) < agora ? 'vencido' : 'aguardando'
    return {
      parte,
      rotulo: ROTULO_PARTE[parte],
      situacao,
      nome: ultima?.nome_conferido ?? null,
      quando: ultima?.aceito_em ?? ultima?.recusado_em ?? ultima?.created_at ?? null,
      versaoAntiga: !!ultima && !!hashAtual && ultima.hash_documento !== hashAtual,
    }
  })
}

export function mensagemAceite(tipo: DocumentoTipo, nome: string, link: string): string {
  const primeiro = (nome || '').trim().split(/\s+/)[0] || ''
  const oi = primeiro ? `Olá, ${primeiro}!` : 'Olá!'
  const doc = tipo === 'termo_parceria' ? 'o termo da nossa parceria no BID' : 'o contrato'
  return `${oi} Para formalizar, leia e aceite ${doc} por este link (leva 1 minuto): ${link}`
}

const moeda = (v: number | null | undefined) =>
  v == null ? null : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const data = (d: string | null | undefined) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR') : null)

export interface DadosContrato {
  id: string
  tipo: string
  cliente_nome: string | null
  cliente_cpf_cnpj: string | null
  proprietario_nome: string | null
  valor_contrato: number | null
  valor_aluguel: number | null
  dia_vencimento: number | null
  data_inicio: string | null
  data_fim: string | null
  indice_reajuste: string | null
  garantia: string | null
  forma_pagamento: string | null
  observacoes: string | null
  imovel: { titulo: string | null; bairro: string | null; cidade: string | null } | null
  corretor: { nome: string; creci: string | null }
}

/**
 * Resumo do contrato para aceite. Sem data de geracao: o mesmo contrato gera
 * sempre o mesmo texto, entao qualquer mudanca nos dados muda o hash e o link
 * antigo deixa de valer.
 */
export function gerarTextoContrato(c: DadosContrato): string {
  const locacao = c.tipo === 'locacao'
  const local = c.imovel ? [c.imovel.bairro, c.imovel.cidade].filter(Boolean).join(', ') : ''
  const linhas: (string | null)[] = [
    `${locacao ? 'CONTRATO DE LOCAÇÃO' : 'CONTRATO DE COMPRA E VENDA'} — RESUMO PARA ACEITE ELETRÔNICO`,
    `Contrato nº ${c.id}`,
    '',
    'PARTES',
    `${locacao ? 'Locatário(a)' : 'Comprador(a)'}: ${c.cliente_nome || '—'}${c.cliente_cpf_cnpj ? `, CPF/CNPJ ${c.cliente_cpf_cnpj}` : ''}.`,
    c.proprietario_nome ? `${locacao ? 'Locador(a)' : 'Vendedor(a)'}: ${c.proprietario_nome}.` : null,
    `Intermediação: ${c.corretor.nome}${c.corretor.creci ? `, CRECI ${c.corretor.creci}` : ''}.`,
    '',
    'IMÓVEL',
    `${c.imovel?.titulo || 'Imóvel do contrato'}${local ? `, em ${local}` : ''}.`,
    '',
    'CONDIÇÕES',
    c.valor_contrato != null ? `Valor do contrato: ${moeda(c.valor_contrato)}.` : null,
    locacao && c.valor_aluguel != null ? `Aluguel: ${moeda(c.valor_aluguel)} por mês${c.dia_vencimento ? `, vencimento todo dia ${c.dia_vencimento}` : ''}.` : null,
    c.forma_pagamento ? `Forma de pagamento: ${c.forma_pagamento}.` : null,
    data(c.data_inicio) ? `Início: ${data(c.data_inicio)}.` : null,
    locacao && data(c.data_fim) ? `Término: ${data(c.data_fim)}.` : null,
    locacao && c.indice_reajuste ? `Reajuste anual pelo ${c.indice_reajuste.toUpperCase()}.` : null,
    locacao && c.garantia ? `Garantia: ${c.garantia}.` : null,
    c.observacoes ? `\nOBSERVAÇÕES\n${c.observacoes}` : null,
    '',
    'ACEITE ELETRÔNICO',
    'Ao aceitar, a parte declara que leu e concorda com as condições acima. O aceite registra nome, data, hora, endereço IP e a impressão digital (SHA-256) deste texto, e tem valor de assinatura eletrônica simples (Lei 14.063/2020 e MP 2.200-2/2001, art. 10, § 2º).',
  ]
  return linhas.filter((l) => l !== null).join('\n')
}
