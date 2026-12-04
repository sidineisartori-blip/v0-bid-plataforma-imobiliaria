/**
 * Documentos do negocio e checklist (Fase 3, Etapa 3 — 0026). As guardas de
 * verdade vivem no banco (RLS de `documentos`, gatilho tg_documento_vinculo);
 * aqui ficam os rotulos, os limites e a conferencia do arquivo.
 */

/** As 6 chaves que negociacoes.checklist ja usa, na ordem da tela. */
export const CHECKLIST = [
  { chave: 'matricula_atualizada', rotulo: 'Matrícula atualizada do imóvel' },
  { chave: 'certidoes_proprietario', rotulo: 'Certidões do proprietário' },
  { chave: 'docs_comprador', rotulo: 'Documentos do comprador/locatário' },
  { chave: 'contrato_elaborado', rotulo: 'Contrato elaborado' },
  { chave: 'contrato_assinado', rotulo: 'Contrato assinado' },
  { chave: 'registro_cartorio', rotulo: 'Registro em cartório' },
] as const

export type ChaveChecklist = (typeof CHECKLIST)[number]['chave']

/** Tipos de documento: as chaves do checklist + comprovante e outro (escolha em chips). */
export const TIPOS_DOCUMENTO: { id: string; rotulo: string }[] = [
  { id: 'matricula_atualizada', rotulo: 'Matrícula' },
  { id: 'certidoes_proprietario', rotulo: 'Certidões' },
  { id: 'docs_comprador', rotulo: 'Docs do comprador' },
  { id: 'contrato_elaborado', rotulo: 'Contrato (minuta)' },
  { id: 'contrato_assinado', rotulo: 'Contrato assinado' },
  { id: 'registro_cartorio', rotulo: 'Registro' },
  { id: 'comprovante', rotulo: 'Comprovante' },
  { id: 'outro', rotulo: 'Outro' },
]

export function rotuloTipo(id: string): string {
  return TIPOS_DOCUMENTO.find((t) => t.id === id)?.rotulo ?? 'Documento'
}

export function ehTipoDocumento(id: unknown): id is string {
  return typeof id === 'string' && TIPOS_DOCUMENTO.some((t) => t.id === id)
}

export function ehChaveChecklist(c: unknown): c is ChaveChecklist {
  return typeof c === 'string' && CHECKLIST.some((i) => i.chave === c)
}

export const TAMANHO_MAXIMO = 15 * 1024 * 1024

export const EXTENSAO_POR_MIME: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
}

/** Confere o que o navegador declarou antes de liberar o envio. */
export function validarDeclaracao(mime: unknown, tamanho: unknown): { erro: string } | { mime: string; ext: string } {
  const m = typeof mime === 'string' ? mime.toLowerCase() : ''
  const ext = EXTENSAO_POR_MIME[m]
  if (!ext) return { erro: 'Envie PDF ou foto (JPG, PNG, WEBP ou HEIC).' }
  const t = typeof tamanho === 'number' ? tamanho : 0
  if (t <= 0) return { erro: 'Arquivo vazio.' }
  if (t > TAMANHO_MAXIMO) return { erro: 'Arquivo maior que 15 MB.' }
  return { mime: m, ext }
}

/** Tipo real do arquivo pelos primeiros bytes (nao confia na extensao). */
export function mimePelosBytes(b: Uint8Array): string | null {
  const ascii = (ini: number, fim: number) => String.fromCharCode(...b.slice(ini, fim))
  if (b.length >= 5 && ascii(0, 5) === '%PDF-') return 'application/pdf'
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  if (b.length >= 8 && b[0] === 0x89 && ascii(1, 4) === 'PNG') return 'image/png'
  if (b.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp'
  if (b.length >= 12 && ascii(4, 8) === 'ftyp' && ['heic', 'heix', 'mif1', 'msf1', 'heim', 'heis'].includes(ascii(8, 12))) return 'image/heic'
  return null
}

/** Caminho no bucket: org/negociacao/uuid.ext (o servidor gera; o navegador nao escolhe). */
export function caminhoDocumento(orgId: string, negociacaoId: string, id: string, ext: string): string {
  return `${orgId}/${negociacaoId}/${id}.${ext}`
}

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'

/** O caminho devolvido na confirmacao precisa ser o que o servidor gerou para esta negociacao. */
export function caminhoEhDaNegociacao(caminho: unknown, orgId: string, negociacaoId: string): caminho is string {
  if (typeof caminho !== 'string') return false
  const re = new RegExp(`^${orgId}/${negociacaoId}/${UUID}\\.(pdf|jpg|png|webp|heic)$`)
  return re.test(caminho)
}

export function nomeSeguro(nome: unknown): string {
  const n = typeof nome === 'string' ? nome.replace(/[\u0000-\u001f]/g, '').trim() : ''
  return (n || 'documento').slice(0, 200)
}

/**
 * Itens feitos do checklist: marcado a mao OU com documento daquele tipo
 * (nos dois lados da parceria).
 */
export function itensFeitos(checklist: unknown, tiposEnviados: string[]): Record<ChaveChecklist, { feito: boolean; porDocumento: boolean }> {
  const salvo = (checklist && typeof checklist === 'object' && !Array.isArray(checklist) ? checklist : {}) as Record<string, unknown>
  const enviados = new Set(tiposEnviados)
  const r = {} as Record<ChaveChecklist, { feito: boolean; porDocumento: boolean }>
  for (const { chave } of CHECKLIST) {
    const porDocumento = enviados.has(chave)
    r[chave] = { feito: salvo[chave] === true || porDocumento, porDocumento }
  }
  return r
}

export function tamanhoLegivel(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}
