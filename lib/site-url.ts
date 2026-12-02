/**
 * Endereco publico oficial do BID (sitemap, robots, links absolutos).
 * Na virada do dominio basta definir NEXT_PUBLIC_SITE_URL=https://www.bid.app.br
 * na Vercel; sem ela, usa o dominio de producao da Vercel.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://v0-bid-plataforma-imobiliaria.vercel.app')
).replace(/\/$/, '')
