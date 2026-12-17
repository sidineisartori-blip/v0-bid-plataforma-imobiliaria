'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Download, Share2 } from 'lucide-react'
import { Alerta, Botao, Skeleton } from '@/components/bid/ui'
import { Escolhas } from '@/components/ui/Escolhas'
import {
  alternarFoto, fotosPadrao, MAX_FOTOS_ARTE, seloPadrao, selosDaArte, textoDoSelo, urlParaCanvas,
} from '../regras/arte'
import { legendaDaArte, nomeDoArquivoArte } from '../regras/legenda'
import type { FormatoArte, RespostaArte } from '../tipos'
import { FAMILIA_ARTE, desenharArte } from './desenhar-arte'

/**
 * Arte do post pronta, sem formulário: sai do cadastro do imóvel e da marca de quem está
 * logado. O corretor só escolhe, se quiser, o selo e as fotos (botões), e baixa ou compartilha.
 */
const FORMATOS: { chave: FormatoArte; nome: string; medida: string; altura: number }[] = [
  { chave: 'feed', nome: 'Feed', medida: '1080 × 1350', altura: 1350 },
  { chave: 'story', nome: 'Story e status', medida: '1080 × 1920', altura: 1920 },
]

let fontes: Promise<void> | null = null
function carregarFontes(): Promise<void> {
  if (!fontes) {
    fontes = Promise.all([600, 700, 900].map(async (peso) => {
      const f = new FontFace(FAMILIA_ARTE, `url(/fonts/source-sans-3/${peso}.woff2) format('woff2')`, { weight: String(peso) })
      document.fonts.add(await f.load())
    })).then(() => undefined, () => undefined)
  }
  return fontes
}

const imagens = new Map<string, Promise<HTMLImageElement | null>>()
function abrir(src: string, cors: boolean): Promise<HTMLImageElement | null> {
  return new Promise((ok) => {
    const i = new Image()
    if (cors) i.crossOrigin = 'anonymous'
    i.onload = () => ok(i)
    i.onerror = () => ok(null)
    i.src = src
  })
}
/** Pelo otimizador do próprio BID (mesma origem); se falhar, direto com CORS (Supabase, Blob). */
function carregarImagem(src: string, largura?: number): Promise<HTMLImageElement | null> {
  const chave = `${src}|${largura ?? ''}`
  let p = imagens.get(chave)
  if (!p) {
    const via = urlParaCanvas(src, largura)
    p = abrir(via, false).then((i) => i ?? (via !== src ? abrir(src, true) : null))
    imagens.set(chave, p)
  }
  return p
}

export default function ArteImovel({ imovelId }: { imovelId: string }) {
  const [resp, setResp] = useState<RespostaArte | null>(null)
  const [erro, setErro] = useState('')
  const [selo, setSelo] = useState('Nenhum')
  const [escolhidas, setEscolhidas] = useState<number[]>([])
  const [pronta, setPronta] = useState(false)
  const [aviso, setAviso] = useState('')
  const [copiado, setCopiado] = useState(false)
  const [podeCompartilhar, setPodeCompartilhar] = useState(false)
  const telas = useRef<Record<FormatoArte, HTMLCanvasElement | null>>({ feed: null, story: null })

  // Dados do imóvel e da marca (quem usa troca de imóvel com key={imovelId})
  useEffect(() => {
    let vivo = true
    fetch(`/api/imoveis/${imovelId}/arte`)
      .then(async (r) => {
        const j = (await r.json().catch(() => null)) as (RespostaArte & { error?: string }) | null
        if (!vivo) return
        if (!r.ok || !j?.dados) { setErro(j?.error || 'Não foi possível montar a arte agora.'); return }
        setResp(j)
        setSelo(seloPadrao(j.dados))
        setEscolhidas(fotosPadrao(j.dados))
        setPodeCompartilhar(typeof navigator.canShare === 'function')
      })
      .catch(() => { if (vivo) setErro('Sem conexão. Tente de novo.') })
    return () => { vivo = false }
  }, [imovelId])

  // Desenha as duas artes quando fontes e fotos chegam (canvas = sistema externo ao React)
  useEffect(() => {
    if (!resp) return
    let vivo = true
    const { dados, marca } = resp
    const urls = escolhidas.map((i) => dados.image_urls[i]).filter(Boolean)
    Promise.all([
      carregarFontes(),
      Promise.all(urls.map((u) => carregarImagem(u))),
      marca.logo ? carregarImagem(marca.logo, 640) : Promise.resolve(null),
      marca.foto ? carregarImagem(marca.foto, 256) : Promise.resolve(null),
    ]).then(([, fotos, logo, foto]) => {
      if (!vivo) return
      const ok = fotos.filter((f): f is HTMLImageElement => !!f)
      for (const f of FORMATOS) {
        const cv = telas.current[f.chave]
        if (cv) desenharArte(cv, { dados, marca, formato: f.chave, selo: textoDoSelo(selo), imagens: { fotos: ok, logo, foto } })
      }
      setPronta(true)
      setAviso(ok.length < urls.length ? 'Uma das fotos não abriu e ficou de fora. Escolha outra.' : '')
    })
    return () => { vivo = false }
  }, [resp, escolhidas, selo])

  if (erro) return <Alerta tom="perigo" titulo="Não foi possível montar a arte">{erro}</Alerta>
  if (!resp) {
    return (
      <div className="grid gap-3" style={{ gridTemplateColumns: '1.42fr 1fr' }} aria-busy="true">
        <Skeleton className="aspect-[4/5] w-full" />
        <Skeleton className="aspect-[9/16] w-full" />
      </div>
    )
  }

  const { dados, marca } = resp
  const legenda = legendaDaArte(dados, marca, selo)

  async function gerarArquivo(formato: FormatoArte): Promise<File | null> {
    const cv = telas.current[formato]
    if (!cv) return null
    const blob = await new Promise<Blob | null>((ok) => {
      try { cv.toBlob(ok, 'image/jpeg', 0.92) } catch { ok(null) }
    })
    return blob ? new File([blob], nomeDoArquivoArte(dados, marca, formato), { type: 'image/jpeg' }) : null
  }

  async function baixar(formato: FormatoArte) {
    const f = await gerarArquivo(formato)
    if (!f) { setAviso('Não foi possível gerar a imagem. Tente escolher outras fotos.'); return }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(f)
    a.download = f.name
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    setAviso(`Imagem baixada: ${f.name}`)
  }

  async function copiarLegenda(): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(legenda)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2500)
      return true
    } catch {
      return false
    }
  }

  // No celular: copia a legenda e abre o compartilhar (Instagram, WhatsApp...)
  async function compartilhar(formato: FormatoArte) {
    const f = await gerarArquivo(formato)
    if (!f) { setAviso('Não foi possível gerar a imagem. Tente escolher outras fotos.'); return }
    if (!navigator.canShare?.({ files: [f] })) { await baixar(formato); return }
    const copiou = await copiarLegenda()
    setAviso(copiou ? 'Legenda copiada: é só colar no post.' : '')
    try { await navigator.share({ files: [f] }) } catch { /* o corretor fechou o compartilhar */ }
  }

  return (
    <div className="flex flex-col gap-5">
      {dados.aguardando_autorizacao && (
        <Alerta tom="aviso" titulo="Aguardando a autorização do proprietário">
          A arte já está pronta, mas só divulgue o imóvel depois que o proprietário autorizar.
        </Alerta>
      )}

      <div className="grid items-start gap-3" style={{ gridTemplateColumns: '1.42fr 1fr' }}>
        {FORMATOS.map((f) => (
          <figure key={f.chave} className="m-0 flex min-w-0 flex-col gap-2">
            <div className="relative overflow-hidden rounded-lg shadow-[var(--bid-shadow-md)] ring-1 ring-[var(--bid-border)]">
              <canvas
                ref={(el) => { telas.current[f.chave] = el }}
                width={1080}
                height={f.altura}
                role="img"
                aria-label={`Arte do post no formato ${f.nome}`}
                className="block h-auto w-full"
              />
              {!pronta && <Skeleton className="absolute inset-0" />}
            </div>
            <figcaption className="text-[12px] text-[var(--bid-muted)]">{f.nome} · {f.medida}</figcaption>
            <div className="flex flex-wrap gap-2">
              <Botao tamanho="sm" onClick={() => baixar(f.chave)} disabled={!pronta}>
                <Download size={15} aria-hidden /> Baixar
              </Botao>
              {podeCompartilhar && (
                <Botao tamanho="sm" variante="secundario" onClick={() => compartilhar(f.chave)} disabled={!pronta}>
                  <Share2 size={15} aria-hidden /> Compartilhar
                </Botao>
              )}
            </div>
          </figure>
        ))}
      </div>

      {aviso && <p role="status" className="text-[13px] font-medium text-[var(--bid-text-2)]">{aviso}</p>}

      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-semibold text-[var(--bid-text)]">Selo</p>
        <Escolhas opcoes={selosDaArte(dados)} marcadas={[selo]} onChange={(m) => m[0] && setSelo(m[0])} rotulo="Selo da arte" />
      </div>

      {dados.image_urls.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-[13px] font-semibold text-[var(--bid-text)]">
            Fotos da arte <span className="font-normal text-[var(--bid-muted)]">· toque para trocar (até {MAX_FOTOS_ARTE}; a nº 1 é a principal)</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {dados.image_urls.map((u, i) => {
              const ordem = escolhidas.indexOf(i)
              return (
                <button
                  key={`${i}-${u}`}
                  type="button"
                  aria-pressed={ordem >= 0}
                  aria-label={ordem >= 0 ? `Foto ${i + 1}, nº ${ordem + 1} na arte` : `Foto ${i + 1}`}
                  onClick={() => setEscolhidas(alternarFoto(escolhidas, i))}
                  className={`relative h-14 w-20 overflow-hidden rounded-md border-2 ${ordem >= 0 ? 'border-[var(--bid-primary)]' : 'border-transparent opacity-60 hover:opacity-100'}`}
                >
                  <img src={urlParaCanvas(u, 256)} alt="" loading="lazy" className="h-full w-full object-cover" />
                  {ordem >= 0 && (
                    <span className="absolute left-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--bid-primary)] text-[11px] font-bold text-[var(--bid-on-primary)]">
                      {ordem + 1}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[13px] font-semibold text-[var(--bid-text)]">Legenda</p>
          <Botao tamanho="sm" variante="secundario" onClick={copiarLegenda}>
            {copiado ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />} {copiado ? 'Copiada' : 'Copiar legenda'}
          </Botao>
        </div>
        <textarea
          readOnly
          value={legenda}
          rows={9}
          aria-label="Legenda do post"
          className="w-full resize-y rounded-md border border-[var(--bid-border)] bg-[var(--bid-surface-2)] px-3 py-2 text-[13px] leading-relaxed text-[var(--bid-text)]"
        />
      </div>
    </div>
  )
}
