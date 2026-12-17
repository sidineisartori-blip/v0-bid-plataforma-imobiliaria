import { describe, expect, it } from 'vitest'
import {
  alternarFoto, areaDaArte, corDaArte, destaquesDaArte, faixaDaArte, fotosPadrao,
  nomeDoTipoArte, numerosDaArte, PALETA_ARTE, partesTelefone, seloPadrao,
  selosDaArte, textoAreaArte, textoCreci, textoDoSelo, textoDoSite, tituloDaArte, urlParaCanvas,
  vagasDasFotos, valorDaArte,
} from './arte'
import { legendaDaArte, nomeDoArquivoArte } from './legenda'
import type { DadosArteImovel, MarcaArte } from '../tipos'

const base: DadosArteImovel = {
  id: '00000000-0000-0000-0000-000000000001', codigo: '123', tipo_imovel: 'Casa', tipo_negocio: 'Venda',
  bairro: 'Centro', cidade: 'Jacarezinho', estado: 'PR', valor: 450000, valor_aluguel: null,
  quartos: 3, suites: 1, banheiros: 2, vagas: 2, area_total: 300, area_util: 140,
  image_urls: ['a', 'b', 'c', 'd', 'e'], piscina: true, mobiliado: false, tem_quintal: true, aceita_animal: true,
  formas_pagamento: ['À vista', 'Financiamento bancário', 'FGTS'], lancamento: false, status: 'disponivel',
  aguardando_autorizacao: false, link: null,
}
const im = (p: Partial<DadosArteImovel>): DadosArteImovel => ({ ...base, ...p })

const marca: MarcaArte = {
  nome: 'Sartori Corretor de Imóveis', corretor: 'Sidinei Sartori', creci: 'Creci 25226/PR',
  telefone: '43996495100', logo: null, foto: null, site: 'sartoricorretordeimoveis.com.br',
}

describe('tipo e cor', () => {
  it('terra fica verde e construído fica azul', () => {
    expect(corDaArte('Terreno')).toBe(PALETA_ARTE.verde)
    expect(corDaArte('Chácara / Sítio')).toBe(PALETA_ARTE.verde)
    expect(corDaArte('Casa')).toBe(PALETA_ARTE.azul)
    expect(corDaArte('Sala Comercial')).toBe(PALETA_ARTE.azul)
  })
  it('nome curto do tipo', () => {
    expect(nomeDoTipoArte('Chácara / Sítio')).toBe('Chácara')
    expect(nomeDoTipoArte('Comercial')).toBe('Imóvel comercial')
    expect(nomeDoTipoArte('')).toBe('Imóvel')
  })
  it('faixa com o negócio (inclusive "Locacao" sem acento, como vem da importação)', () => {
    expect(faixaDaArte(base)).toBe('CASA À VENDA')
    expect(faixaDaArte(im({ tipo_negocio: 'Locacao' }))).toBe('CASA PARA ALUGAR')
    expect(faixaDaArte(im({ tipo_imovel: 'Chácara / Sítio' }))).toBe('CHÁCARA À VENDA')
  })
})

describe('área, título e números', () => {
  it('casa usa a área construída; apartamento, a privativa; terreno, a total', () => {
    expect(areaDaArte(base)).toEqual({ m2: 140, rotulo: 'Construída' })
    expect(areaDaArte(im({ tipo_imovel: 'Apartamento' }))).toEqual({ m2: 140, rotulo: 'Privativa' })
    expect(areaDaArte(im({ tipo_imovel: 'Terreno', area_util: null }))).toEqual({ m2: 300, rotulo: 'Área total' })
    expect(areaDaArte(im({ area_util: null, area_total: null }))).toBeNull()
  })
  it('área grande em hectares', () => {
    expect(textoAreaArte(360)).toBe('360 m²')
    expect(textoAreaArte(24200)).toBe('2,42 ha')
  })
  it('título automático por tipo', () => {
    expect(tituloDaArte(base)).toBe('Casa com 3 quartos e piscina')
    expect(tituloDaArte(im({ quartos: 1, piscina: false }))).toBe('Casa com 1 quarto')
    expect(tituloDaArte(im({ tipo_imovel: 'Terreno', area_util: null, area_total: 360 }))).toBe('Terreno de 360 m²')
    expect(tituloDaArte(im({ tipo_imovel: 'Comercial', area_util: 250 }))).toBe('Imóvel comercial de 250 m²')
    expect(tituloDaArte(im({ quartos: 0, area_util: null, area_total: null }))).toBe('Casa')
  })
  it('casa: quartos com suíte, banheiros, vagas e área', () => {
    expect(numerosDaArte(base)).toEqual([
      { icone: 'quarto', valor: '3', rotulo: 'Quartos', sufixo: '· 1 suíte' },
      { icone: 'banho', valor: '2', rotulo: 'Banheiros' },
      { icone: 'vaga', valor: '2', rotulo: 'Vagas' },
      { icone: 'area', valor: '140 m²', rotulo: 'Construída' },
    ])
  })
  it('sem vaga e sem suíte, a caixa some', () => {
    const n = numerosDaArte(im({ vagas: 0, suites: 0 }))
    expect(n.map((x) => x.icone)).toEqual(['quarto', 'banho', 'area'])
    expect(n[0].sufixo).toBeUndefined()
  })
  it('terreno à venda: área e preço do m²; nunca quartos', () => {
    const t = im({ tipo_imovel: 'Terreno', quartos: 3, area_util: null, area_total: 360, valor: 95000 })
    expect(numerosDaArte(t)).toEqual([
      { icone: 'area', valor: '360 m²', rotulo: 'Área total' },
      { icone: 'moeda', valor: 'R$ 264', rotulo: 'Por m²' },
    ])
  })
  it('comercial não mostra quartos', () => {
    expect(numerosDaArte(im({ tipo_imovel: 'Sala Comercial' })).map((x) => x.icone)).toEqual(['banho', 'vaga', 'area'])
  })
  it('chácara: área primeiro, depois os cômodos', () => {
    const c = im({ tipo_imovel: 'Chácara / Sítio', area_util: null, area_total: 24200, suites: 0 })
    expect(numerosDaArte(c).map((x) => x.valor)).toEqual(['2,42 ha', '3', '2', '2'])
  })
})

describe('destaques', () => {
  it('vêm do cadastro, no máximo 3', () => {
    expect(destaquesDaArte(base)).toEqual(['Piscina', 'Aceita financiamento', 'Aceita FGTS'])
  })
  it('locação não fala de financiamento e mostra pet', () => {
    expect(destaquesDaArte(im({ tipo_negocio: 'Locação', piscina: false, mobiliado: true }))).toEqual(['Quintal', 'Mobiliada', 'Aceita pet'])
  })
  it('gênero do "mobiliado"', () => {
    expect(destaquesDaArte(im({ tipo_imovel: 'Apartamento', piscina: false, formas_pagamento: [], tem_quintal: false, mobiliado: true }))).toEqual(['Mobiliado'])
  })
})

describe('valor e selo', () => {
  it('venda e locação', () => {
    expect(valorDaArte(base)).toEqual({ rotulo: 'VALOR', numero: '450.000', mensal: false })
    expect(valorDaArte(im({ tipo_negocio: 'Locação', valor: 1250 }))).toEqual({ rotulo: 'ALUGUEL', numero: '1.250', mensal: true })
    expect(valorDaArte(im({ valor: 0 })).numero).toBeNull()
  })
  it('selo padrão pelo status', () => {
    expect(seloPadrao(base)).toBe('Nenhum')
    expect(seloPadrao(im({ status: 'concluido' }))).toBe('Vendido')
    expect(seloPadrao(im({ status: 'concluido', tipo_negocio: 'Locação' }))).toBe('Alugado')
    expect(seloPadrao(im({ lancamento: true }))).toBe('Lançamento')
  })
  it('opções do selo seguem o negócio', () => {
    expect(selosDaArte(base)).toContain('Vendido')
    expect(selosDaArte(im({ tipo_negocio: 'Locação' }))).toContain('Alugado')
    expect(textoDoSelo('Nenhum')).toBe('')
    expect(textoDoSelo('Baixou o preço')).toBe('BAIXOU O PREÇO')
  })
})

describe('marca', () => {
  it('Creci sem o F de pessoa física', () => {
    expect(textoCreci('25226-F', 'PR')).toBe('Creci 25226/PR')
    expect(textoCreci('1234-J', 'sp')).toBe('Creci 1234-J/SP')
    expect(textoCreci('', 'PR')).toBeNull()
  })
  it('telefone em DDD e número', () => {
    expect(partesTelefone('43996495100')).toEqual({ ddd: '(43)', numero: '99649-5100' })
    expect(partesTelefone('+55 (43) 3525-1234')).toEqual({ ddd: '(43)', numero: '3525-1234' })
    expect(partesTelefone('123')).toBeNull()
  })
  it('site sem https e sem www', () => {
    expect(textoDoSite('https://www.sartoricorretordeimoveis.com.br/')).toBe('sartoricorretordeimoveis.com.br')
    expect(textoDoSite(null)).toBeNull()
  })
})

describe('fotos', () => {
  it('foto externa passa pelo otimizador do próprio BID (qualidade 75, a única aceita no Next 16)', () => {
    expect(urlParaCanvas('https://static.arboimoveis.com.br/x/1.jpg')).toBe('/_next/image?url=https%3A%2F%2Fstatic.arboimoveis.com.br%2Fx%2F1.jpg&w=1920&q=75')
    expect(urlParaCanvas('https://x.supabase.co/a.jpg', 256)).toContain('&w=256&q=75')
    expect(urlParaCanvas('/marcas/sartori-corretor/logo-fundo-claro.webp')).toBe('/marcas/sartori-corretor/logo-fundo-claro.webp')
  })
  it('terra começa com 1 foto; construído com 3', () => {
    expect(fotosPadrao(im({ tipo_imovel: 'Terreno' }))).toEqual([0])
    expect(fotosPadrao(base)).toEqual([0, 1, 2])
    expect(fotosPadrao(im({ image_urls: [] }))).toEqual([])
  })
  it('alternar: marca no fim, desmarca, e para em 3', () => {
    expect(alternarFoto([0, 1], 3)).toEqual([0, 1, 3])
    expect(alternarFoto([0, 1, 3], 1)).toEqual([0, 3])
    expect(alternarFoto([0, 1, 2], 4)).toEqual([0, 1, 2])
  })
  it('vagas cobrem a área da foto sem passar da largura', () => {
    for (const f of ['feed', 'story'] as const) {
      for (const n of [1, 2, 3]) {
        const v = vagasDasFotos(n, f)
        expect(v).toHaveLength(n)
        for (const r of v) expect(r.x + r.w).toBeLessThanOrEqual(1080.0001)
      }
    }
  })
})

describe('legenda', () => {
  it('traz números, destaques, valor, contato e hashtags; nada de endereço', () => {
    const t = legendaDaArte(im({ link: 'https://www.sartoricorretordeimoveis.com.br/imovel/casa/venda/jacarezinho/pr/centro/123' }), marca, 'Oportunidade')
    expect(t).toContain('🏡 CASA À VENDA | Centro · Jacarezinho')
    expect(t).toContain('🔥 Oportunidade!')
    expect(t).toContain('✅ 3 quartos · 1 suíte')
    expect(t).toContain('✅ 2 vagas de garagem')
    expect(t).toContain('✅ 140 m² de área construída')
    expect(t).toContain('💰 R$ 450.000')
    expect(t).toContain('🔗 Veja todas as fotos: https://www.sartoricorretordeimoveis.com.br/imovel/')
    expect(t).toContain('📲 WhatsApp: (43) 99649-5100')
    expect(t).toContain('Sartori Corretor de Imóveis · Creci 25226/PR')
    expect(t).toContain('#SartoriCorretorDeImoveis #Jacarezinho #ImoveisJacarezinho #CasaAVenda')
  })
  it('vendido vira post de negócio fechado', () => {
    const t = legendaDaArte(base, marca, 'Vendido')
    expect(t.startsWith('🎉 VENDIDO! Casa · Centro · Jacarezinho')).toBe(true)
    expect(t).not.toContain('💰')
  })
  it('terreno: "de área total", sem repetir a palavra', () => {
    const t = legendaDaArte(im({ tipo_imovel: 'Terreno', area_util: null, area_total: 1250, valor: 600000 }), marca, 'Nenhum')
    expect(t).toContain('✅ 1.250 m² de área total')
    expect(t).toContain('✅ R$ 480 por m²')
    expect(t).not.toContain('área área')
  })
  it('sem valor: sob consulta', () => {
    expect(legendaDaArte(im({ valor: 0 }), marca, 'Nenhum')).toContain('💰 Valor sob consulta')
  })
})

it('nome do arquivo', () => {
  expect(nomeDoArquivoArte(base, marca, 'feed')).toBe('sartori-casa-centro-feed.jpg')
  expect(nomeDoArquivoArte(im({ bairro: null, tipo_imovel: 'Chácara / Sítio' }), marca, 'story')).toBe('sartori-chacara-jacarezinho-story.jpg')
})
