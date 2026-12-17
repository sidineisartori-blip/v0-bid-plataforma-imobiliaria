'use client'

/**
 * Banners e vídeos da capa do site (0048). O corretor sobe uma foto ou vídeo,
 * escreve um título curto e escolhe o botão numa lista pronta.
 * Os banners passam primeiro na capa; depois entram os imóveis em destaque.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ArrowDown, ArrowUp, Eye, EyeOff, ImagePlus, Loader2, Trash2, Video } from 'lucide-react'
import { baseSite, urlDoSite } from '@/lib/site/dominios'

interface Banner {
  id: string
  tipo: 'imagem' | 'video'
  midia_url: string
  titulo: string | null
  subtitulo: string | null
  botao: string | null
  link: string | null
  ordem: number
  ativo: boolean
}

const BOTOES: { valor: string; rotulo: string }[] = [
  { valor: '', rotulo: 'Sem botão' },
  { valor: 'ver_imoveis', rotulo: 'Ver imóveis' },
  { valor: 'anunciar', rotulo: 'Anunciar meu imóvel' },
  { valor: 'whatsapp', rotulo: 'Falar no WhatsApp' },
  { valor: 'link', rotulo: 'Abrir um link' },
]
const MAX_FOTO = 10 * 1024 * 1024
const MAX_VIDEO = 25 * 1024 * 1024
const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp']
const TIPOS_VIDEO = ['video/mp4', 'video/webm']

export default function GerenciarBanners({ corretorId, slug }: { corretorId: string; slug: string }) {
  const supabase = useRef(createClient()).current
  const [lista, setLista] = useState<Banner[]>([])
  const [carregando, setCarregando] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')

  // Formulário do novo banner
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [previa, setPrevia] = useState('')
  const [titulo, setTitulo] = useState('')
  const [subtitulo, setSubtitulo] = useState('')
  const [botao, setBotao] = useState('')
  const [link, setLink] = useState('')

  const carregar = useCallback(async () => {
    const { data, error } = await supabase
      .from('site_banners')
      .select('id, tipo, midia_url, titulo, subtitulo, botao, link, ordem, ativo')
      .order('ordem')
      .order('created_at')
    if (error) setErro('Não foi possível carregar os banners.')
    setLista((data as Banner[]) ?? [])
    setCarregando(false)
  }, [supabase])

  useEffect(() => {
    carregar()
  }, [carregar])

  useEffect(() => () => {
    if (previa) URL.revokeObjectURL(previa)
  }, [previa])

  const atualizarSite = async (msg: string) => {
    await fetch('/api/site/revalidar', { method: 'POST' }).catch(() => {})
    setAviso(msg)
    setTimeout(() => setAviso(''), 4000)
  }

  const escolherArquivo = (f: File | null) => {
    setErro('')
    if (!f) return
    const ehVideo = TIPOS_VIDEO.includes(f.type)
    if (!ehVideo && !TIPOS_FOTO.includes(f.type)) return setErro('Use foto JPG, PNG ou WebP, ou vídeo MP4/WebM.')
    if (f.size > (ehVideo ? MAX_VIDEO : MAX_FOTO)) return setErro(ehVideo ? 'O vídeo pode ter até 25 MB.' : 'A foto pode ter até 10 MB.')
    if (previa) URL.revokeObjectURL(previa)
    setArquivo(f)
    setPrevia(URL.createObjectURL(f))
  }

  const salvar = async () => {
    if (!arquivo) return setErro('Escolha uma foto ou um vídeo.')
    if (botao === 'link' && !/^https:\/\//.test(link)) return setErro('O link precisa começar com https://')
    setErro('')
    setEnviando(true)
    try {
      const ext = (arquivo.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '')
      const caminho = `${corretorId}/banners/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
      const { error: errUp } = await supabase.storage.from('site').upload(caminho, arquivo, { contentType: arquivo.type })
      if (errUp) throw new Error('Falha ao enviar o arquivo.')
      const { data: pub } = supabase.storage.from('site').getPublicUrl(caminho)
      const { error: errIns } = await supabase.from('site_banners').insert({
        tipo: TIPOS_VIDEO.includes(arquivo.type) ? 'video' : 'imagem',
        midia_url: pub.publicUrl,
        titulo: titulo.trim() || null,
        subtitulo: subtitulo.trim() || null,
        botao: botao || null,
        link: botao === 'link' ? link.trim() : null,
        ordem: lista.length ? Math.max(...lista.map((b) => b.ordem)) + 1 : 0,
      })
      if (errIns) throw new Error('Falha ao salvar o banner.')
      setArquivo(null)
      setPrevia('')
      setTitulo('')
      setSubtitulo('')
      setBotao('')
      setLink('')
      await carregar()
      await atualizarSite('Banner publicado na capa do site.')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
    } finally {
      setEnviando(false)
    }
  }

  const alternar = async (b: Banner) => {
    await supabase.from('site_banners').update({ ativo: !b.ativo }).eq('id', b.id)
    await carregar()
    await atualizarSite(b.ativo ? 'Banner pausado.' : 'Banner de volta na capa.')
  }

  const mover = async (k: number, d: -1 | 1) => {
    const outro = lista[k + d]
    const este = lista[k]
    if (!outro) return
    await Promise.all([
      supabase.from('site_banners').update({ ordem: outro.ordem === este.ordem ? este.ordem + d : outro.ordem }).eq('id', este.id),
      supabase.from('site_banners').update({ ordem: este.ordem }).eq('id', outro.id),
    ])
    await carregar()
    await atualizarSite('Ordem atualizada.')
  }

  const remover = async (b: Banner) => {
    if (!window.confirm('Remover este banner da capa? A foto ou vídeo também será apagado.')) return
    await supabase.from('site_banners').delete().eq('id', b.id)
    const marca = '/storage/v1/object/public/site/'
    const i = b.midia_url.indexOf(marca)
    if (i >= 0) await supabase.storage.from('site').remove([decodeURIComponent(b.midia_url.slice(i + marca.length))])
    await carregar()
    await atualizarSite('Banner removido.')
  }

  const campo = 'w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-blue-600'

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-xl bg-blue-50 border border-blue-100 p-4 text-sm text-slate-700">
        A capa do <a href={urlDoSite(slug, baseSite(slug) || '/')} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-700 underline">site novo</a> passa
        primeiro os banners abaixo e depois os imóveis em destaque (com 3 ou mais fotos), trocando a cada 6 segundos. Vídeos tocam sem som até o fim.
      </div>

      {/* Novo banner */}
      <div className="rounded-xl border border-slate-200 p-5">
        <p className="text-sm font-semibold text-slate-900">Novo banner</p>
        <p className="text-xs text-slate-500 mt-0.5">Foto ou vídeo deitado (horizontal), de preferência 1920 × 1080. Foto até 10 MB, vídeo até 25 MB.</p>

        <label className="mt-4 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 hover:border-blue-500 bg-slate-50 cursor-pointer overflow-hidden aspect-[16/7]">
          {previa && arquivo ? (
            TIPOS_VIDEO.includes(arquivo.type) ? (
              <video src={previa} muted autoPlay loop playsInline className="w-full h-full object-cover" />
            ) : (
              <img src={previa} alt="Prévia do banner" className="w-full h-full object-cover" />
            )
          ) : (
            <>
              <span className="flex gap-2 text-slate-400">
                <ImagePlus className="w-7 h-7" aria-hidden />
                <Video className="w-7 h-7" aria-hidden />
              </span>
              <span className="text-sm font-medium text-slate-600">Toque para escolher foto ou vídeo</span>
            </>
          )}
          <input
            type="file"
            accept={[...TIPOS_FOTO, ...TIPOS_VIDEO].join(',')}
            className="sr-only"
            onChange={(e) => escolherArquivo(e.target.files?.[0] ?? null)}
          />
        </label>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={80} placeholder="Título (opcional) — ex.: Lançamento no Centro" className={campo} />
          <input value={subtitulo} onChange={(e) => setSubtitulo(e.target.value)} maxLength={160} placeholder="Frase curta (opcional)" className={campo} />
        </div>

        <p className="mt-4 text-xs font-semibold text-slate-700">Botão no banner</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {BOTOES.map((b) => (
            <button
              key={b.valor}
              type="button"
              onClick={() => setBotao(b.valor)}
              className={`h-9 px-3.5 rounded-full text-sm font-medium border ${
                botao === b.valor ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600 hover:border-slate-400'
              }`}
            >
              {b.rotulo}
            </button>
          ))}
        </div>
        {botao === 'link' && (
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://..." className={`${campo} mt-3`} />
        )}

        {erro && <p className="mt-3 text-sm text-red-600">{erro}</p>}
        <button
          type="button"
          onClick={salvar}
          disabled={enviando}
          className="mt-4 inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold"
        >
          {enviando && <Loader2 className="w-4 h-4 animate-spin" aria-hidden />}
          {enviando ? 'Enviando…' : 'Publicar banner'}
        </button>
      </div>

      {aviso && <p className="text-sm text-green-700">{aviso}</p>}

      {/* Lista */}
      <div>
        <p className="text-sm font-semibold text-slate-900 mb-3">Banners da capa ({lista.length})</p>
        {carregando ? (
          <p className="text-sm text-slate-500">Carregando…</p>
        ) : lista.length === 0 ? (
          <p className="text-sm text-slate-500">Nenhum banner ainda. Sem banners, a capa passa só os imóveis em destaque.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {lista.map((b, k) => (
              <li key={b.id} className={`flex gap-3 items-center rounded-xl border border-slate-200 p-3 ${b.ativo ? '' : 'opacity-60'}`}>
                <div className="relative w-28 aspect-video rounded-lg overflow-hidden bg-slate-100 shrink-0">
                  {b.tipo === 'video' ? (
                    <video src={b.midia_url} muted playsInline preload="metadata" className="w-full h-full object-cover" />
                  ) : (
                    <img src={b.midia_url} alt="" className="w-full h-full object-cover" />
                  )}
                  {b.tipo === 'video' && (
                    <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/60 text-white text-[10px] font-semibold">VÍDEO</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{b.titulo || 'Sem título'}</p>
                  <p className="text-xs text-slate-500 truncate">
                    {b.ativo ? 'Na capa' : 'Pausado'} · {BOTOES.find((x) => x.valor === (b.botao || ''))?.rotulo}
                  </p>
                </div>
                <div className="flex gap-1 shrink-0">
                  <IconeBotao rotulo="Subir" onClick={() => mover(k, -1)} desativado={k === 0}>
                    <ArrowUp className="w-4 h-4" />
                  </IconeBotao>
                  <IconeBotao rotulo="Descer" onClick={() => mover(k, 1)} desativado={k === lista.length - 1}>
                    <ArrowDown className="w-4 h-4" />
                  </IconeBotao>
                  <IconeBotao rotulo={b.ativo ? 'Pausar' : 'Mostrar'} onClick={() => alternar(b)}>
                    {b.ativo ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </IconeBotao>
                  <IconeBotao rotulo="Remover" onClick={() => remover(b)} perigo>
                    <Trash2 className="w-4 h-4" />
                  </IconeBotao>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function IconeBotao({
  rotulo,
  onClick,
  desativado,
  perigo,
  children,
}: {
  rotulo: string
  onClick: () => void
  desativado?: boolean
  perigo?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      title={rotulo}
      aria-label={rotulo}
      onClick={onClick}
      disabled={desativado}
      className={`w-8 h-8 grid place-items-center rounded-lg border border-slate-200 disabled:opacity-30 ${
        perigo ? 'text-red-600 hover:bg-red-50' : 'text-slate-600 hover:bg-slate-50'
      }`}
    >
      {children}
    </button>
  )
}
