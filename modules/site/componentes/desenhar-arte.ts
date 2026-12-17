/**
 * Desenho da arte no canvas (só no navegador). Layout validado no gerador da identidade
 * visual (ARTES SARTORI/_fonte/gerador.src.html); os textos e números vêm de regras/arte.ts.
 */
import {
  LARGURA_ARTE, MEDIDAS_ARTE, PALETA_ARTE, corDaArte, destaquesDaArte, faixaDaArte, localDaArte,
  numerosDaArte, partesTelefone, seloFechado, tituloDaArte, vagasDasFotos, valorDaArte,
  type IconeArte, type Retangulo,
} from '../regras/arte'
import type { DadosArteImovel, FormatoArte, MarcaArte } from '../tipos'

export const FAMILIA_ARTE = 'SS3 Arte'

export interface ImagensArte {
  /** Na ordem escolhida; a primeira é a principal */
  fotos: HTMLImageElement[]
  logo: HTMLImageElement | null
  foto: HTMLImageElement | null
}

const { navy: NAVY, cinza: CINZA, claro: CLARO, coral: CORAL, ceu: CEU } = PALETA_ARTE
const W = LARGURA_ARTE

const ICONE: Record<IconeArte | 'pin' | 'casa' | 'check', string> = {
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM14.5 10a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0',
  area: 'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6M9 8h6a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z',
  quarto: 'M3 19v-7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v7M3 15h18M6 10V7.5A1.5 1.5 0 0 1 7.5 6h3A1.5 1.5 0 0 1 12 7.5V10',
  banho: 'M4 12h17v2a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM6 12V6a2 2 0 0 1 4 0v.5M7 19l-1 2M18 19l1 2',
  vaga: 'M4 17v-4l2-5a2 2 0 0 1 1.9-1.3h8.2A2 2 0 0 1 18 8l2 5v4zM4 13h16M6 17v2M18 17v2',
  moeda: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M15 9.2c-.6-.9-1.7-1.4-3-1.4-1.7 0-3 .8-3 2s1.3 1.6 3 2 3 .8 3 2-1.3 2-3 2c-1.3 0-2.4-.5-3-1.4M12 6.3v1.5M12 16.2v1.5',
  casa: 'M3 11.5 12 4l9 7.5M5.5 10v10h13V10M10 20v-5h4v5',
  check: 'M5 12.5l4.5 4.5L19 7.5',
}
const ZAP = 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z'

const caminhos = new Map<string, Path2D>()
const caminho = (d: string) => {
  let p = caminhos.get(d)
  if (!p) { p = new Path2D(d); caminhos.set(d, p) }
  return p
}
const fonte = (peso: number, px: number) => `${peso} ${px}px "${FAMILIA_ARTE}", "Source Sans 3", sans-serif`

type Alinha = 'left' | 'center' | 'right'

export function desenharArte(cv: HTMLCanvasElement, o: {
  dados: DadosArteImovel
  marca: MarcaArte
  formato: FormatoArte
  /** Texto do selo já em maiúsculas ("" = sem selo) */
  selo: string
  imagens: ImagensArte
}) {
  const ctx = cv.getContext('2d')
  if (!ctx) return
  const { dados: d, marca, formato, selo, imagens } = o
  const m = MEDIDAS_ARTE[formato]
  const H = m.H
  const cor = corDaArte(d.tipo_imovel)
  if (cv.width !== W) cv.width = W
  if (cv.height !== H) cv.height = H

  // ── utilidades de desenho ──
  const largura = (s: string, peso: number, px: number, esp = 0) => {
    ctx.font = fonte(peso, px)
    return ctx.measureText(s).width + esp * px * Math.max(0, [...s].length - 1)
  }
  // espaçamento entre letras desenhado letra a letra (funciona em todo navegador)
  const texto = (s: string, x: number, y: number, peso: number, px: number, corT: string, esp = 0, alinha: Alinha = 'left') => {
    const w = largura(s, peso, px, esp)
    ctx.font = fonte(peso, px)
    ctx.fillStyle = corT
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    let cx = alinha === 'center' ? x - w / 2 : alinha === 'right' ? x - w : x
    if (!esp) { ctx.fillText(s, cx, y); return w }
    for (const ch of s) { ctx.fillText(ch, cx, y); cx += ctx.measureText(ch).width + esp * px }
    return w
  }
  // maior tamanho (até px) em que o texto cabe na largura
  const caber = (s: string, peso: number, px: number, max: number, esp = 0, min = 10) => {
    while (px > min && largura(s, peso, px, esp) > max) px -= 1
    return px
  }
  const retRed = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
  }
  const sombra = (blur: number, dy: number, a: number) => {
    ctx.shadowColor = `rgba(11,36,71,${a})`; ctx.shadowBlur = blur; ctx.shadowOffsetY = dy
  }
  const semSombra = () => { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0 }
  const icone = (nome: keyof typeof ICONE, x: number, y: number, tam: number, corI: string, larg = 2) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(tam / 24, tam / 24)
    ctx.strokeStyle = corI; ctx.lineWidth = larg; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.stroke(caminho(ICONE[nome])); ctx.restore()
  }
  const zap = (cx: number, cy: number, diam: number) => {
    ctx.save(); ctx.fillStyle = PALETA_ARTE.zap; ctx.beginPath(); ctx.arc(cx, cy, diam / 2, 0, Math.PI * 2); ctx.fill()
    const s = (diam * 0.56) / 24
    ctx.translate(cx - 12 * s, cy - 12 * s); ctx.scale(s, s); ctx.fillStyle = '#fff'; ctx.fill(caminho(ZAP)); ctx.restore()
  }
  const cobrir = (img: HTMLImageElement, v: Retangulo) => {
    const s = Math.max(v.w / img.naturalWidth, v.h / img.naturalHeight)
    const dw = img.naturalWidth * s, dh = img.naturalHeight * s
    ctx.save(); ctx.beginPath(); ctx.rect(v.x, v.y, v.w, v.h); ctx.clip()
    ctx.drawImage(img, v.x + (v.w - dw) / 2, v.y + (v.h - dh) / 2, dw, dh); ctx.restore()
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0)
  semSombra()
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, W, H)

  // ── fotos ──
  const fotos = imagens.fotos
  if (fotos.length) {
    const vs = vagasDasFotos(fotos.length, formato)
    fotos.forEach((f, i) => cobrir(f, vs[i]))
  } else {
    const g = ctx.createLinearGradient(0, 0, W * 0.4, m.fotoH)
    g.addColorStop(0, '#DCE6F2'); g.addColorStop(1, '#AFC3DB')
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, m.fotoH)
    icone('casa', W / 2 - 70, m.fotoH / 2 - 70, 140, 'rgba(255,255,255,.9)', 1.6)
  }
  const gr = ctx.createLinearGradient(0, 0, 0, m.fotoH)
  gr.addColorStop(0, 'rgba(11,36,71,.38)'); gr.addColorStop(0.22, 'rgba(11,36,71,0)')
  gr.addColorStop(0.72, 'rgba(11,36,71,0)'); gr.addColorStop(1, 'rgba(11,36,71,.45)')
  ctx.fillStyle = gr; ctx.fillRect(0, 0, W, m.fotoH)

  // ── VENDIDO / ALUGADO atravessando a foto ──
  const fechado = seloFechado(selo)
  if (fechado) {
    ctx.save(); ctx.translate(W / 2, m.fotoH * 0.5); ctx.rotate((-8 * Math.PI) / 180)
    sombra(30, 10, 0.35); ctx.fillStyle = CORAL; ctx.fillRect(-W * 0.75, -80, W * 1.5, 160); semSombra()
    texto(selo, 0, 40, 900, 118, NAVY, 0.1, 'center'); ctx.restore()
  }

  // ── marca no topo (logo da imobiliária num cartão branco) ──
  const ph = 120, px = 34, py = m.seloY
  let pw: number
  if (imagens.logo) {
    const lh = 96, lw = Math.min(460, (lh * imagens.logo.naturalWidth) / imagens.logo.naturalHeight)
    pw = lw + 44
    sombra(28, 8, 0.25); ctx.fillStyle = '#fff'; retRed(px, py, pw, ph, 26); ctx.fill(); semSombra()
    ctx.drawImage(imagens.logo, px + 22, py + 12, lw, lh)
  } else {
    const np = caber(marca.nome, 900, 30, 520, 0, 18)
    const tw = Math.max(largura(marca.nome, 900, np), marca.creci ? largura(marca.creci, 700, 17) : 0)
    pw = tw + 56
    sombra(28, 8, 0.25); ctx.fillStyle = '#fff'; retRed(px, py, pw, ph, 26); ctx.fill(); semSombra()
    texto(marca.nome, px + 28, py + (marca.creci ? 58 : 71), 900, np, NAVY)
    if (marca.creci) texto(marca.creci, px + 28, py + 88, 700, 17, CINZA)
  }

  // ── selo de destaque (canto direito) ──
  if (selo && !fechado) {
    const livre = W - 34 - (px + pw) - 24
    const sp = caber(selo, 900, 28, Math.min(360, livre - 48), 0.06, 16)
    const sw = largura(selo, 900, sp, 0.06) + 48
    sombra(24, 8, 0.3); ctx.fillStyle = CORAL; retRed(W - 34 - sw, py + ph / 2 - 30, sw, 60, 30); ctx.fill(); semSombra()
    texto(selo, W - 34 - sw / 2, py + ph / 2 + 10, 900, sp, NAVY, 0.06, 'center')
  }

  // ── faixa do tipo ──
  const faixa = faixaDaArte(d)
  const fp = caber(faixa, 900, 34, W - 140, 0.08)
  const fw = largura(faixa, 900, fp, 0.08) + 60
  sombra(26, 10, 0.28); ctx.fillStyle = cor; retRed(56, m.fotoH - 34, fw, 68, 14); ctx.fill(); semSombra()
  texto(faixa, 56 + 30, m.fotoH + 12, 900, fp, '#fff', 0.08)

  // ── título e local ──
  let y = m.fotoH + m.tTop + 46
  const tit = tituloDaArte(d)
  texto(tit, 56, y, 900, caber(tit, 900, 58, W - 112, 0, 30), NAVY)
  y += m.gLocal
  const loc = localDaArte(d)
  if (loc) {
    icone('pin', 56, y - 25, 30, cor)
    texto(loc, 96, y, 600, caber(loc, 600, 29, W - 152), CINZA)
  }

  // ── caixas de números ──
  const st = numerosDaArte(d)
  const n = st.length
  const top = y + m.gStats
  const bw = n ? (W - 112 - 16 * (n - 1)) / n : 0
  st.forEach((s, i) => {
    const bx = 56 + i * (bw + 16), mid = top + m.statH / 2
    ctx.fillStyle = CLARO; retRed(bx, top, bw, m.statH, 18); ctx.fill()
    icone(s.icone, bx + 18, mid - 23, 46, cor)
    const tx = bx + 18 + 46 + 14, lim = bw - (tx - bx) - 14
    const sufW = s.sufixo ? largura(s.sufixo, 700, 20) : 0
    const vp = caber(s.valor, 900, 36, lim - sufW - 6, 0, 18)
    const vw = texto(s.valor, tx, mid - 2, 900, vp, NAVY)
    if (s.sufixo) texto(s.sufixo, tx + vw + 6, mid - 2, 700, caber(s.sufixo, 700, 20, lim - vw - 6, 0, 11), CINZA)
    const R = s.rotulo.toUpperCase()
    texto(R, tx, mid + 26, 700, caber(R, 700, 17, lim, 0.06, 11), CINZA, 0.06)
  })

  // ── valor e destaques ──
  const yL = (n ? top + m.statH : y) + m.gPreco
  const yV = yL + m.gValor
  let precoW: number
  if (fechado) {
    texto('NEGÓCIO FECHADO', 56, yL, 700, 20, CINZA, 0.12)
    precoW = texto(selo === 'VENDIDO' ? 'Vendido!' : 'Alugado!', 56, yV, 900, 80, NAVY)
  } else {
    const v = valorDaArte(d)
    texto(v.rotulo, 56, yL, 700, 20, CINZA, 0.12)
    if (!v.numero) {
      precoW = texto('Sob consulta', 56, yV, 900, 66, NAVY)
    } else {
      const rs = texto('R$', 56, yV, 700, 40, cor) + 8
      const vp = caber(v.numero, 900, 80, 470 - rs, 0, 44)
      precoW = rs + texto(v.numero, 56 + rs, yV, 900, vp, NAVY)
      if (v.mensal) precoW += 6 + texto('/mês', 56 + precoW + 6, yV, 700, 32, CINZA)
    }
  }
  const ds = fechado ? [] : destaquesDaArte(d)
  if (ds.length) {
    const livre = W - 56 - (56 + precoW + 40) - 40
    let dp = 25
    for (const t of ds) dp = Math.min(dp, caber(t, 700, 25, livre, 0, 15))
    const dw = Math.max(...ds.map((t) => largura(t, 700, dp))) + 40
    const dx = W - 56 - dw
    ds.forEach((t, i) => {
      const by = yV - 4 - (ds.length - 1 - i) * (ds.length > 2 ? 37 : 40)
      ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(dx + 15, by - 9, 15, 0, Math.PI * 2); ctx.fill()
      icone('check', dx + 5, by - 19, 20, '#fff', 2.6)
      texto(t, dx + 40, by, 700, dp, NAVY)
    })
  }

  // ── rodapé: WhatsApp, Creci e site ──
  const ry = m.rodY
  ctx.fillStyle = NAVY; ctx.fillRect(0, ry, W, H - ry)
  ctx.fillStyle = cor; ctx.fillRect(0, ry, W, 6)
  const cy = formato === 'story' ? ry + 82 : ry + 73
  let lx = 56
  if (imagens.foto) {
    const dm = 104, c = imagens.foto
    const s = Math.max(dm / c.naturalWidth, dm / c.naturalHeight)
    ctx.save(); ctx.beginPath(); ctx.arc(lx + dm / 2, cy, dm / 2, 0, Math.PI * 2); ctx.clip()
    ctx.drawImage(c, lx + (dm - c.naturalWidth * s) / 2, cy - dm / 2 + (dm - c.naturalHeight * s) / 2, c.naturalWidth * s, c.naturalHeight * s)
    ctx.restore()
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(lx + dm / 2, cy, dm / 2, 0, Math.PI * 2); ctx.stroke()
    ctx.strokeStyle = NAVY; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(lx + dm - 10, cy + dm / 2 - 12, 19, 0, Math.PI * 2); ctx.stroke()
    zap(lx + dm - 10, cy + dm / 2 - 12, 38)
    lx += dm + 22
  } else {
    zap(lx + 35, cy, 70)
    lx += 70 + 18
  }
  const tel = partesTelefone(marca.telefone)
  let foneFim: number
  if (tel) {
    texto('CHAME NO WHATSAPP', lx, cy - 14, 700, 19, CEU, 0.14)
    const dw2 = texto(`${tel.ddd} `, lx, cy + 31, 700, 48, CEU)
    foneFim = lx + dw2 + texto(tel.numero, lx + dw2, cy + 31, 900, 48, '#fff')
  } else {
    texto('FALE COM', lx, cy - 14, 700, 19, CEU, 0.14)
    foneFim = lx + texto(marca.corretor, lx, cy + 28, 900, caber(marca.corretor, 900, 44, 520, 0, 24), '#fff')
  }
  if (formato === 'story') {
    if (marca.creci) texto(marca.creci, W - 56, cy + 8, 900, caber(marca.creci, 900, 24, W - 56 - foneFim - 30, 0, 14), '#fff', 0, 'right')
    if (marca.site) {
      texto('VEJA FOTOS E MAIS IMÓVEIS EM', W / 2, ry + 158, 700, 19, CEU, 0.14, 'center')
      texto(marca.site, W / 2, ry + 204, 900, caber(marca.site, 900, 40, W - 112), '#fff', 0, 'center')
    } else {
      texto(marca.nome, W / 2, ry + 190, 900, caber(marca.nome, 900, 40, W - 112), '#fff', 0, 'center')
    }
  } else {
    const lim = W - 56 - foneFim - 36
    if (marca.site) {
      if (marca.creci) texto(marca.creci, W - 56, cy - 12, 700, caber(marca.creci, 700, 20, lim, 0, 12), CEU, 0, 'right')
      texto(marca.site, W - 56, cy + 22, 900, caber(marca.site, 900, 27, lim, 0, 16), '#fff', 0, 'right')
    } else if (marca.creci) {
      texto(marca.creci, W - 56, cy + 9, 900, caber(marca.creci, 900, 24, lim, 0, 14), '#fff', 0, 'right')
    }
  }
}
