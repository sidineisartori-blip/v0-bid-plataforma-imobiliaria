/**
 * Documentos do contrato de locação (0045). Mesma tabela, gatilho e RLS dos documentos
 * do negócio (0026); muda só a lista de tipos e o caminho no bucket.
 */
export const TIPOS_DOCUMENTO_CONTRATO: { id: string; rotulo: string }[] = [
  { id: 'contrato_assinado', rotulo: 'Contrato assinado' },
  { id: 'aditivo', rotulo: 'Aditivo' },
  { id: 'docs_inquilino', rotulo: 'Docs do inquilino' },
  { id: 'docs_fiador', rotulo: 'Docs do fiador' },
  { id: 'docs_proprietario', rotulo: 'Docs do proprietário' },
  { id: 'garantia', rotulo: 'Garantia' },
  { id: 'apolice_seguro', rotulo: 'Apólice do seguro' },
  { id: 'laudo_vistoria', rotulo: 'Vistoria' },
  { id: 'termo_chaves', rotulo: 'Termo de chaves' },
  { id: 'comprovante', rotulo: 'Comprovante' },
  { id: 'outro', rotulo: 'Outro' },
]

export function rotuloTipoContrato(id: string): string {
  return TIPOS_DOCUMENTO_CONTRATO.find((t) => t.id === id)?.rotulo ?? 'Documento'
}

export function ehTipoDocumentoContrato(id: unknown): id is string {
  return typeof id === 'string' && TIPOS_DOCUMENTO_CONTRATO.some((t) => t.id === id)
}

/** Caminho no bucket: org/contratos/contrato/uuid.ext (gerado no servidor). */
export function caminhoDocumentoContrato(orgId: string, contratoId: string, id: string, ext: string): string {
  return `${orgId}/contratos/${contratoId}/${id}.${ext}`
}

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'

export function caminhoEhDoContrato(caminho: unknown, orgId: string, contratoId: string): caminho is string {
  if (typeof caminho !== 'string') return false
  return new RegExp(`^${orgId}/contratos/${contratoId}/${UUID}\\.(pdf|jpg|png|webp|heic)$`).test(caminho)
}

/** Tipo sugerido: o primeiro dos essenciais que ainda não foi enviado. */
const ESSENCIAIS = ['contrato_assinado', 'docs_inquilino', 'garantia', 'laudo_vistoria'] as const
export function tipoSugerido(enviados: string[]): string {
  const s = new Set(enviados)
  return ESSENCIAIS.find((t) => !s.has(t)) ?? 'outro'
}
