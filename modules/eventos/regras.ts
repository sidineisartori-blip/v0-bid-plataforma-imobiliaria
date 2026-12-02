/**
 * Regras puras do processador de eventos (plano da Fase 1, 7 e 13.3).
 * Sem acesso a banco: so decisoes.
 */

/** Espera antes de cada nova tentativa, em minutos (1a, 2a, 3a, 4a falha). */
export const BACKOFF_MINUTOS = [1, 5, 15, 60] as const

/** Na 5a falha o evento vira "falhou" e gera alerta no admin. */
export const MAX_TENTATIVAS = 5

export type DecisaoFalha =
  | { status: 'falhou'; tentativas: number }
  | { status: 'pendente'; tentativas: number; proximaTentativaEm: Date }

/** O que fazer depois de uma falha, dado quantas tentativas ja houve antes dela. */
export function decidirAposFalha(tentativasAntes: number, agora: Date = new Date()): DecisaoFalha {
  const tentativas = tentativasAntes + 1
  if (tentativas >= MAX_TENTATIVAS) return { status: 'falhou', tentativas }
  const minutos = BACKOFF_MINUTOS[Math.min(tentativas - 1, BACKOFF_MINUTOS.length - 1)]
  return { status: 'pendente', tentativas, proximaTentativaEm: new Date(agora.getTime() + minutos * 60_000) }
}

/** Mensagem de erro curta e segura para gravar no banco. */
export function textoErro(e: unknown): string {
  const msg = e instanceof Error ? e.message : typeof e === 'string' ? e : JSON.stringify(e)
  return (msg || 'erro desconhecido').slice(0, 1000)
}
