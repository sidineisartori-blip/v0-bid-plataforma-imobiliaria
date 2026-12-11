/**
 * Limite de tentativas do login do painel admin (homologacao H3, N-10).
 * As falhas ficam em `audit_log` (action = 'admin_login_falhou'), lida so pelo servidor.
 * Regra: 5 falhas em 15 minutos, pelo mesmo e-mail ou pelo mesmo IP, bloqueiam o login
 * ate a janela passar. Login certo nao apaga as falhas: a janela expira sozinha.
 */
export const ADMIN_LOGIN_MAX_FALHAS = 5
export const ADMIN_LOGIN_JANELA_MIN = 15
export const ACAO_FALHA_LOGIN = 'admin_login_falhou'

export function inicioDaJanela(agora: Date = new Date()): string {
  return new Date(agora.getTime() - ADMIN_LOGIN_JANELA_MIN * 60_000).toISOString()
}

export function loginBloqueado(falhasEmail: number, falhasIp: number): boolean {
  return falhasEmail >= ADMIN_LOGIN_MAX_FALHAS || falhasIp >= ADMIN_LOGIN_MAX_FALHAS
}

/** Primeiro IP do x-forwarded-for (a Vercel preenche); '' se nao houver. */
export function ipDaRequisicao(cabecalho: string | null): string {
  return (cabecalho ?? '').split(',')[0]?.trim() ?? ''
}
