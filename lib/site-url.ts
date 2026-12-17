/**
 * Endereco publico oficial do BID (sitemap, robots, links absolutos enviados
 * por WhatsApp/e-mail: autorizacao, avaliacao, escolha de corretor, termo).
 *
 * Na virada do dominio basta definir NEXT_PUBLIC_SITE_URL=https://www.bid.app.br
 * na Vercel. Sem ela, usa o dominio de producao do proprio projeto.
 *
 * NEXT_PUBLIC_APP_URL e IGNORADA de proposito: na Vercel ela aponta para
 * bid-plataforma.vercel.app (outro projeto, outro banco) desde 2026-06-01 e
 * mandava os links dos clientes para o lugar errado. Pode ser apagada.
 */
const PADRAO = 'https://v0-bid-plataforma-imobiliaria.vercel.app'

/**
 * VERCEL_PROJECT_PRODUCTION_URL e o dominio proprio MAIS CURTO do projeto assim
 * que existe um. Em 17/12/2026 o site da Sartori (sartoricorretordeimoveis.com.br)
 * entrou no projeto e o BID passou a achar que o endereco dele era o do site:
 * o painel redirecionava para si mesmo (laco) e os links aos clientes sairiam
 * no dominio da Sartori. So vale quando e endereco do proprio BID.
 */
export function enderecoDoBid(host: string | undefined): string | null {
  if (!host) return null
  const h = host.toLowerCase().replace(/\/$/, '')
  return /\.vercel\.app$/.test(h) || /(^|\.)bid\.app\.br$/.test(h) ? `https://${h}` : null
}

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  enderecoDoBid(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
  PADRAO
).replace(/\/$/, '')
