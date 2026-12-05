/**
 * Custo de cada chamada a IA, em dolar (Fase 5, 0036: ia_uso.custo_usd). Precos da Anthropic por
 * milhao de tokens (tabela de 2026-11). Modelo desconhecido (ex.: plano B do servidor) usa o mais caro
 * da tabela, para nunca subestimar.
 */

export interface PrecoModelo { entrada: number; saida: number; leituraCache: number }

export const PRECOS_IA: Record<string, PrecoModelo> = {
  'claude-opus-5-5': { entrada: 4, saida: 20, leituraCache: 0.2 },
  'claude-opus-5': { entrada: 5, saida: 25, leituraCache: 0.5 },
  'claude-opus-4-8': { entrada: 5, saida: 25, leituraCache: 0.5 },
  'claude-haiku-5-5': { entrada: 0.1, saida: 0.5, leituraCache: 0.01 },
}

const MAIS_CARO: PrecoModelo = { entrada: 5, saida: 25, leituraCache: 0.5 }

export interface UsoTokens {
  input_tokens?: number | null
  output_tokens?: number | null
  cache_read_input_tokens?: number | null
  cache_creation_input_tokens?: number | null
}

export function custoUsd(modelo: string, uso: UsoTokens): number {
  const p = PRECOS_IA[modelo] ?? MAIS_CARO
  const n = (v: number | null | undefined) => (typeof v === 'number' && v > 0 ? v : 0)
  const total =
    n(uso.input_tokens) * p.entrada +
    n(uso.cache_creation_input_tokens) * p.entrada * 1.25 +
    n(uso.cache_read_input_tokens) * p.leituraCache +
    n(uso.output_tokens) * p.saida
  return Math.round((total / 1_000_000) * 100000) / 100000
}

export function tokensEntrada(uso: UsoTokens): number {
  return (uso.input_tokens ?? 0) + (uso.cache_creation_input_tokens ?? 0) + (uso.cache_read_input_tokens ?? 0)
}
