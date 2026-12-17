import { describe, expect, it } from 'vitest'
import { baseSite, dominioDoSlug, ehRotaDoPainel, ehRotaDoSite, normalizarHost, slugDoHost, urlDoSite } from './dominios'

describe('domínio próprio do site', () => {
  it('reconhece o domínio com e sem www, porta e maiúsculas', () => {
    expect(slugDoHost('sartoricorretordeimoveis.com.br')).toBe('sidinei-sartori')
    expect(slugDoHost('WWW.SartoriCorretorDeImoveis.com.br:443')).toBe('sidinei-sartori')
    expect(normalizarHost('www.exemplo.com.br.')).toBe('exemplo.com.br')
  })
  it('não confunde outros hosts', () => {
    expect(slugDoHost('v0-bid-plataforma-imobiliaria.vercel.app')).toBeNull()
    expect(slugDoHost('www.bid.app.br')).toBeNull()
    expect(slugDoHost('sartoricorretordeimoveis.com.br.evil.com')).toBeNull()
    expect(slugDoHost(null)).toBeNull()
  })
  it('separa rotas do site e do painel', () => {
    for (const p of ['/', '/imoveis', '/imovel/casa/venda/x', '/entrar', '/minha-busca/abc', '/meu-imovel', '/anunciar']) expect(ehRotaDoSite(p)).toBe(true)
    for (const p of ['/login', '/dashboard', '/imoveis-x', '/api/site/acesso', '/portal/inquilino/x', '/sitemap.xml']) expect(ehRotaDoSite(p)).toBe(false)
    for (const p of ['/login', '/dashboard', '/site', '/admin/painel', '/solicitacoes/1']) expect(ehRotaDoPainel(p)).toBe(true)
    for (const p of ['/sitemap.xml', '/portal/inquilino/x', '/aceite/x']) expect(ehRotaDoPainel(p)).toBe(false)
  })
  it('com o domínio ativo, o site da Sartori usa o domínio e os outros seguem em /s/<slug>', () => {
    expect(dominioDoSlug('sidinei-sartori')).toBe('https://www.sartoricorretordeimoveis.com.br')
    expect(baseSite('sidinei-sartori')).toBe('')
    expect(urlDoSite('sidinei-sartori', '/imoveis')).toBe('https://www.sartoricorretordeimoveis.com.br/imoveis')
    expect(baseSite('outro')).toBe('/s/outro')
    expect(dominioDoSlug('outro')).toBeNull()
  })
})
