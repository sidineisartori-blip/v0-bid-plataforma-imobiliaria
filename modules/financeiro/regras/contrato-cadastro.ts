/**
 * Campos de cadastro do contrato de locação (migração 0044, benchmark Superlógica 6.2).
 * Só cadastro: nada aqui gera cobrança, repasse ou lançamento. Escolhas prontas sempre que possível.
 */
import { diaSP, diasEntre } from '@/lib/vencimento'

type Opcao<T extends string> = { valor: T; rotulo: string }

export type Finalidade = 'residencial' | 'comercial' | 'temporada' | 'mista'
export const FINALIDADES: readonly Opcao<Finalidade>[] = [
  { valor: 'residencial', rotulo: 'Residencial' },
  { valor: 'comercial', rotulo: 'Comercial' },
  { valor: 'temporada', rotulo: 'Temporada' },
  { valor: 'mista', rotulo: 'Mista' },
]

export const DURACOES_MESES = [12, 24, 30, 36] as const

export type SeguroResponsavel = 'inquilino' | 'proprietario' | 'imobiliaria' | 'sem_seguro'
export const SEGURO_RESPONSAVEIS: readonly Opcao<SeguroResponsavel>[] = [
  { valor: 'inquilino', rotulo: 'Inquilino contrata' },
  { valor: 'proprietario', rotulo: 'Proprietário contrata' },
  { valor: 'imobiliaria', rotulo: 'Imobiliária contrata' },
  { valor: 'sem_seguro', rotulo: 'Sem seguro' },
]

export type IsencaoMulta = 'sem_isencao' | 'apos_12_meses' | 'isento'
export const ISENCOES_MULTA: readonly Opcao<IsencaoMulta>[] = [
  { valor: 'sem_isencao', rotulo: 'Sem isenção' },
  { valor: 'apos_12_meses', rotulo: 'Isento após 12 meses' },
  { valor: 'isento', rotulo: 'Isento' },
]

export type PixTipo = 'cpf' | 'cnpj' | 'celular' | 'email' | 'aleatoria'
export const PIX_TIPOS: readonly Opcao<PixTipo>[] = [
  { valor: 'cpf', rotulo: 'CPF' },
  { valor: 'cnpj', rotulo: 'CNPJ' },
  { valor: 'celular', rotulo: 'Celular' },
  { valor: 'email', rotulo: 'E-mail' },
  { valor: 'aleatoria', rotulo: 'Chave aleatória' },
]

export const rotuloDe = <T extends string>(lista: readonly Opcao<T>[], v: string | null | undefined) =>
  lista.find((o) => o.valor === v)?.rotulo ?? null
export const valorDe = <T extends string>(lista: readonly Opcao<T>[], rotulo: string) =>
  lista.find((o) => o.rotulo === rotulo)?.valor ?? null

export const MAX_PESSOAS_EXTRA = 2
export interface PessoaExtra { nome: string; documento: string; whatsapp: string }
export const pessoaVazia = (): PessoaExtra => ({ nome: '', documento: '', whatsapp: '' })

/** Fim do contrato pela duração: início + N meses − 1 dia (01/01 + 12 meses = 31/12). */
export function fimPorDuracao(inicioISO: string, meses: number): string {
  const [a, m, d] = inicioISO.slice(0, 10).split('-').map(Number)
  const alvoMes = m - 1 + meses
  const ano = a + Math.floor(alvoMes / 12)
  const mes = ((alvoMes % 12) + 12) % 12
  const ultimo = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate()
  const dt = new Date(Date.UTC(ano, mes, Math.min(d, ultimo)))
  dt.setUTCDate(dt.getUTCDate() - 1)
  return dt.toISOString().slice(0, 10)
}

/** Duração exata em meses (se o fim bater com uma das opções prontas), senão null. */
export function duracaoDe(inicioISO: string | null | undefined, fimISO: string | null | undefined): number | null {
  if (!inicioISO || !fimISO) return null
  return DURACOES_MESES.find((n) => fimPorDuracao(inicioISO, n) === fimISO.slice(0, 10)) ?? null
}

const norm = (s: string | null | undefined) => (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
/** A garantia escolhida pede fiador? (as opções vêm da lista configurável da imobiliária) */
export const garantiaComFiador = (g: string | null | undefined) => norm(g).includes('fiador') && !norm(g).includes('seguro')
/** A garantia tem seguradora (seguro-fiança, título de capitalização)? */
export const garantiaComSeguradora = (g: string | null | undefined) => /seguro|titulo|capitaliza/.test(norm(g))

export interface CadastroLocacao {
  finalidade: Finalidade | null
  garantia_valor: string
  garantia_fim: string
  garantia_seguradora: string
  fiadores: PessoaExtra[]
  colocatarios: PessoaExtra[]
  seguro_responsavel: SeguroResponsavel | null
  seguro_seguradora: string
  seguro_apolice: string
  seguro_fim: string
  isencao_multa: IsencaoMulta | null
  repasse_forma: 'pix' | 'conta' | null
  repasse_pix_tipo: PixTipo | null
  repasse_pix_chave: string
  repasse_banco: string
  repasse_agencia: string
  repasse_conta: string
  repasse_titular: string
  agua_codigo: string
  energia_codigo: string
  gas_codigo: string
}

type Linha = Partial<Record<keyof CadastroLocacao, unknown>> & Record<string, unknown>
const s = (v: unknown) => (v == null ? '' : String(v))
const pessoas = (v: unknown): PessoaExtra[] =>
  Array.isArray(v) ? v.slice(0, MAX_PESSOAS_EXTRA).map((p) => ({ nome: s(p?.nome), documento: s(p?.documento), whatsapp: s(p?.whatsapp) })) : []

export function cadastroDoContrato(c: Linha | null | undefined): CadastroLocacao {
  const r = c ?? {}
  const temConta = !!(r.repasse_banco || r.repasse_conta)
  return {
    finalidade: (r.finalidade as Finalidade) ?? null,
    garantia_valor: r.garantia_valor != null ? String(r.garantia_valor) : '',
    garantia_fim: s(r.garantia_fim).slice(0, 10),
    garantia_seguradora: s(r.garantia_seguradora),
    fiadores: pessoas(r.fiadores),
    colocatarios: pessoas(r.colocatarios),
    seguro_responsavel: (r.seguro_responsavel as SeguroResponsavel) ?? null,
    seguro_seguradora: s(r.seguro_seguradora),
    seguro_apolice: s(r.seguro_apolice),
    seguro_fim: s(r.seguro_fim).slice(0, 10),
    isencao_multa: (r.isencao_multa as IsencaoMulta) ?? null,
    repasse_forma: r.repasse_pix_chave ? 'pix' : temConta ? 'conta' : null,
    repasse_pix_tipo: (r.repasse_pix_tipo as PixTipo) ?? null,
    repasse_pix_chave: s(r.repasse_pix_chave),
    repasse_banco: s(r.repasse_banco),
    repasse_agencia: s(r.repasse_agencia),
    repasse_conta: s(r.repasse_conta),
    repasse_titular: s(r.repasse_titular),
    agua_codigo: s(r.agua_codigo),
    energia_codigo: s(r.energia_codigo),
    gas_codigo: s(r.gas_codigo),
  }
}

const t = (v: string, max: number) => (v.trim() ? v.trim().slice(0, max) : null)
const limparPessoas = (l: PessoaExtra[]) =>
  l.filter((p) => p.nome.trim()).slice(0, MAX_PESSOAS_EXTRA)
    .map((p) => ({ nome: p.nome.trim().slice(0, 120), documento: p.documento.trim().slice(0, 20), whatsapp: p.whatsapp.trim().slice(0, 20) }))

/** Valida o que o corretor preencheu; devolve a mensagem do primeiro problema ou null. */
export function validarCadastro(c: CadastroLocacao, garantia: string | null): string | null {
  if (c.garantia_valor.trim()) {
    const v = Number(c.garantia_valor.replace(',', '.'))
    if (!Number.isFinite(v) || v < 0) return 'Valor da garantia inválido.'
  }
  if (c.repasse_forma === 'pix') {
    if (!c.repasse_pix_tipo) return 'Escolha o tipo da chave PIX do proprietário.'
    if (!c.repasse_pix_chave.trim()) return 'Informe a chave PIX do proprietário.'
    if (c.repasse_pix_tipo === 'email' && !/^\S+@\S+\.\S+$/.test(c.repasse_pix_chave.trim())) return 'A chave PIX de e-mail parece incompleta.'
    const dig = c.repasse_pix_chave.replace(/\D/g, '').length
    if (c.repasse_pix_tipo === 'cpf' && dig !== 11) return 'A chave PIX de CPF precisa de 11 números.'
    if (c.repasse_pix_tipo === 'cnpj' && dig !== 14) return 'A chave PIX de CNPJ precisa de 14 números.'
  }
  if (c.repasse_forma === 'conta' && (!c.repasse_banco.trim() || !c.repasse_agencia.trim() || !c.repasse_conta.trim())) {
    return 'Para pagar em conta, informe banco, agência e conta do proprietário.'
  }
  if (garantiaComFiador(garantia) && c.fiadores.some((f) => !f.nome.trim() && (f.documento.trim() || f.whatsapp.trim()))) {
    return 'Informe o nome do fiador.'
  }
  return null
}

/** Colunas da 0044 prontas para gravar (vazios viram null; o que não se aplica é limpo). */
export function payloadCadastro(c: CadastroLocacao, garantia: string | null): Record<string, unknown> {
  const temGarantia = !!garantia
  const comFiador = garantiaComFiador(garantia)
  const comSeguro = c.seguro_responsavel != null && c.seguro_responsavel !== 'sem_seguro'
  const valorG = c.garantia_valor.trim() ? Number(c.garantia_valor.replace(',', '.')) : null
  return {
    finalidade: c.finalidade,
    garantia_valor: temGarantia && !comFiador ? valorG : null,
    garantia_fim: temGarantia && !comFiador ? (c.garantia_fim || null) : null,
    garantia_seguradora: temGarantia && garantiaComSeguradora(garantia) ? t(c.garantia_seguradora, 120) : null,
    fiadores: comFiador ? limparPessoas(c.fiadores) : [],
    colocatarios: limparPessoas(c.colocatarios),
    seguro_responsavel: c.seguro_responsavel,
    seguro_seguradora: comSeguro ? t(c.seguro_seguradora, 120) : null,
    seguro_apolice: comSeguro ? t(c.seguro_apolice, 60) : null,
    seguro_fim: comSeguro ? (c.seguro_fim || null) : null,
    isencao_multa: c.isencao_multa,
    repasse_pix_tipo: c.repasse_forma === 'pix' ? c.repasse_pix_tipo : null,
    repasse_pix_chave: c.repasse_forma === 'pix' ? t(c.repasse_pix_chave, 120) : null,
    repasse_banco: c.repasse_forma === 'conta' ? t(c.repasse_banco, 80) : null,
    repasse_agencia: c.repasse_forma === 'conta' ? t(c.repasse_agencia, 20) : null,
    repasse_conta: c.repasse_forma === 'conta' ? t(c.repasse_conta, 30) : null,
    repasse_titular: c.repasse_forma === 'conta' ? t(c.repasse_titular, 120) : null,
    agua_codigo: t(c.agua_codigo, 40),
    energia_codigo: t(c.energia_codigo, 40),
    gas_codigo: t(c.gas_codigo, 40),
  }
}

/** Dias de antecedência para avisar garantia e seguro vencendo. */
export const DIAS_AVISO_VIGENCIA = 60

/** Situação de uma vigência (garantia ou seguro): null se não há data ou está longe. */
export function situacaoVigencia(fimISO: string | null | undefined, agora: Date = new Date()): { dias: number; texto: string } | null {
  if (!fimISO) return null
  const dias = diasEntre(diaSP(agora), fimISO.slice(0, 10))
  if (dias > DIAS_AVISO_VIGENCIA) return null
  const br = fimISO.slice(0, 10).split('-').reverse().join('/')
  if (dias < 0) return { dias, texto: `venceu em ${br}` }
  if (dias === 0) return { dias, texto: 'vence hoje' }
  return { dias, texto: `vence em ${dias} ${dias === 1 ? 'dia' : 'dias'}` }
}
