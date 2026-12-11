/**
 * Fotos de imovel (N-28): reduz no navegador para no maximo 1600 px no lado maior
 * e JPEG 0,82 antes do envio. Foto de celular cai de 3-4 MB para ~300-500 KB.
 * Se o navegador nao conseguir ler a imagem, envia o arquivo original.
 */
export const LADO_MAXIMO = 1600
const QUALIDADE = 0.82
const COMPRIMIR_ACIMA_DE = 400 * 1024

/** Tamanho final mantendo a proporcao; nunca aumenta a imagem. */
export function medidaReduzida(largura: number, altura: number, max = LADO_MAXIMO): { largura: number; altura: number } {
  const maior = Math.max(largura, altura)
  if (maior <= max) return { largura, altura }
  const f = max / maior
  return { largura: Math.round(largura * f), altura: Math.round(altura * f) }
}

/** Precisa comprimir? Imagem pequena ou que nao e foto (gif/svg) segue como esta. */
export function deveComprimir(tipo: string, bytes: number): boolean {
  return /^image\/(jpeg|png|webp|heic|heif)$/.test(tipo) && bytes > COMPRIMIR_ACIMA_DE
}

export async function comprimirFoto(file: File): Promise<File> {
  if (!deveComprimir(file.type, file.size) || typeof createImageBitmap !== 'function') return file
  try {
    const bmp = await createImageBitmap(file)
    const { largura, altura } = medidaReduzida(bmp.width, bmp.height)
    const canvas = document.createElement('canvas')
    canvas.width = largura
    canvas.height = altura
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(bmp, 0, 0, largura, altura)
    bmp.close?.()
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', QUALIDADE))
    if (!blob || blob.size >= file.size) return file
    const nome = file.name.replace(/\.[^.]+$/, '') + '.jpg'
    return new File([blob], nome, { type: 'image/jpeg' })
  } catch {
    return file
  }
}
