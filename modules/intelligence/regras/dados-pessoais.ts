/**
 * Corte de dados pessoais antes de qualquer texto ir para a IA (Fase 5, D4).
 * Nunca vai para fora: e-mail, CPF/CNPJ, telefone e o nome do cliente (trocado por "o cliente").
 * Puro e testado; o gateway aplica em todo texto montado pelos casos de uso.
 */

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g
// CNPJ antes do CPF (o CPF casaria um pedaco do CNPJ)
const CNPJ = /\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g
const CPF = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g
// (47) 99999-9999, 47999999999, +55 47 9 9999 9999, 4733334444 — 10 ou 11 digitos com DDD
const TELEFONE = /(?:\+?55[\s.-]?)?\(?\b\d{2}\)?[\s.-]?9?[\s.-]?\d{4}[\s.-]?\d{4}\b/g

// partes de nome que nao identificam ninguem sozinhas
const CONECTIVOS = new Set(['da', 'de', 'do', 'das', 'dos', 'e'])

function escapar(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function limparDadosPessoais(texto: string, nomes: (string | null | undefined)[] = []): string {
  let t = texto
    .replace(EMAIL, '[e-mail]')
    .replace(CNPJ, '[documento]')
    .replace(CPF, '[documento]')
    .replace(TELEFONE, '[telefone]')

  const completos = nomes.map((n) => (n || '').trim()).filter((n) => n.length >= 2)
  // o nome inteiro primeiro, depois cada parte com 3+ letras
  for (const nome of completos.sort((a, b) => b.length - a.length)) {
    t = t.replace(new RegExp(`(?<![\\p{L}])${escapar(nome)}(?![\\p{L}])`, 'giu'), 'o cliente')
  }
  const partes = new Set(
    completos.flatMap((n) => n.split(/\s+/)).filter((p) => p.length >= 3 && !CONECTIVOS.has(p.toLowerCase())),
  )
  for (const p of partes) {
    t = t.replace(new RegExp(`(?<![\\p{L}])${escapar(p)}(?![\\p{L}])`, 'giu'), 'o cliente')
  }
  // "o cliente o cliente" -> "o cliente"
  return t.replace(/o cliente(?:\s+o cliente)+/gi, 'o cliente')
}

/** Confere se ainda sobrou algo com cara de contato ou documento (usado nos testes e no gateway). */
export function temDadoPessoal(texto: string): boolean {
  return [EMAIL, CNPJ, CPF, TELEFONE].some((r) => {
    r.lastIndex = 0
    const achou = r.test(texto)
    r.lastIndex = 0
    return achou
  })
}
