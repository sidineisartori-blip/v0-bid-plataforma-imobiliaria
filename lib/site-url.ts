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
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'https://v0-bid-plataforma-imobiliaria.vercel.app')
).replace(/\/$/, '')
