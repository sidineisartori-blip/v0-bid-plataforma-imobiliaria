'use client'

import { useEffect, useState } from 'react'
import { Escolhas } from '@/components/ui/Escolhas'
import { TAMANHOS, TONS, type Tamanho, type Tom } from '../prompts/anuncio'

/**
 * "Gerar textos" do anuncio (Fase 5, Etapa 2). Tom e tamanho em botoes; 3 cartoes com "Copiar";
 * o cartao do portal tem "Usar no anuncio" (so grava com o clique). Sem IA (sem chave, limite ou
 * erro), mostra o motivo e o "Copiar prompt" para colar no Claude.
 */
type Textos = { instagram: string; portal: string; whatsapp: string }
type Uso = { usados: number; limite: number }
type Resposta =
  | { situacao: 'ok'; dados: Textos; prompt: string; uso: Uso | null }
  | { situacao: 'desligada' | 'limite' | 'recusado' | 'erro'; mensagem: string; prompt: string; uso: Uso | null }

const CARTOES: { chave: keyof Textos; nome: string }[] = [
  { chave: 'portal', nome: 'Portal' },
  { chave: 'instagram', nome: 'Instagram' },
  { chave: 'whatsapp', nome: 'WhatsApp' },
]

export default function TextosAnuncio({ imovelId, onUsar, avisoUsar }: {
  imovelId: string
  /** Grava (ou coloca no formulario) o texto do portal. */
  onUsar: (texto: string) => Promise<void> | void
  /** Mensagem depois de usar (ex.: "Descrição atualizada"). */
  avisoUsar: string
}) {
  const [ativa, setAtiva] = useState<boolean | null>(null)
  const [uso, setUso] = useState<Uso | null>(null)
  const [tom, setTom] = useState<Tom>('Neutro')
  const [tamanho, setTamanho] = useState<Tamanho>('Médio')
  const [gerando, setGerando] = useState(false)
  const [resp, setResp] = useState<Resposta | null>(null)
  const [copiado, setCopiado] = useState<string | null>(null)
  const [usado, setUsado] = useState(false)
  const [usando, setUsando] = useState(false)
  const [erroUsar, setErroUsar] = useState('')

  useEffect(() => {
    let vivo = true
    fetch('/api/ia/uso').then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!vivo) return
      setAtiva(!!d?.ativa)
      if (d) setUso({ usados: d.usados, limite: d.limite })
    }).catch(() => vivo && setAtiva(false))
    return () => { vivo = false }
  }, [])

  // trocar de imovel: quem usa passa key={imovelId}, o que limpa o resultado

  async function gerar() {
    setGerando(true); setUsado(false); setErroUsar('')
    try {
      const r = await fetch('/api/ia/anuncio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imovelId, tom, tamanho }),
      })
      const d = await r.json().catch(() => null)
      if (!r.ok || !d?.situacao) {
        setResp({ situacao: 'erro', mensagem: d?.error || 'Não foi possível gerar agora.', prompt: '', uso: null })
      } else {
        setResp(d)
        if (d.uso) setUso(d.uso)
      }
    } catch {
      setResp({ situacao: 'erro', mensagem: 'Sem conexão. Tente de novo.', prompt: '', uso: null })
    } finally {
      setGerando(false)
    }
  }

  async function copiar(chave: string, texto: string) {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(chave)
      setTimeout(() => setCopiado(null), 2000)
    } catch { /* navegador bloqueou: o texto segue na tela para copiar a mao */ }
  }

  async function usar(texto: string) {
    setUsando(true); setErroUsar('')
    try {
      await onUsar(texto)
      setUsado(true)
    } catch (e) {
      setErroUsar(e instanceof Error ? e.message : 'Não foi possível salvar.')
    } finally {
      setUsando(false)
    }
  }

  const limiteAtingido = !!uso && uso.usados >= uso.limite
  const rotuloBotao = gerando ? 'Gerando…' : !ativa || limiteAtingido ? 'Montar prompt' : resp?.situacao === 'ok' ? 'Gerar de novo' : 'Gerar textos'

  return (
    <div className="flex flex-col gap-3 text-[var(--bid-text)]">
      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--bid-muted)]">Tom</span>
        <Escolhas rotulo="Tom do texto" opcoes={TONS} marcadas={[tom]} onChange={(m) => m[0] && setTom(m[0] as Tom)} />
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--bid-muted)]">Tamanho</span>
        <Escolhas rotulo="Tamanho do texto" opcoes={TAMANHOS} marcadas={[tamanho]} onChange={(m) => m[0] && setTamanho(m[0] as Tamanho)} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={gerar}
          disabled={gerando || ativa === null}
          className="min-h-[40px] rounded-md bg-[var(--bid-primary)] px-4 text-[13px] font-semibold text-white disabled:opacity-60"
        >
          {rotuloBotao}
        </button>
        {uso && ativa && (
          <span className="text-[12px] text-[var(--bid-muted)]">{uso.usados} de {uso.limite} usos de IA neste mês</span>
        )}
      </div>
      {gerando && <p className="text-[12px] text-[var(--bid-muted)]">A IA está escrevendo. Leva cerca de 20 segundos.</p>}

      {resp && resp.situacao !== 'ok' && (
        <div className="flex flex-col gap-2 rounded-md border border-[var(--bid-border)] bg-[var(--bid-surface)] p-3">
          <p className="text-[13px]">{resp.mensagem}</p>
          {resp.prompt && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => copiar('prompt', resp.prompt)}
                className="min-h-[36px] rounded-md bg-[var(--bid-primary)] px-3 text-[12px] font-semibold text-white">
                {copiado === 'prompt' ? 'Copiado!' : 'Copiar prompt'}
              </button>
              <a href="https://claude.ai" target="_blank" rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center rounded-md border border-[var(--bid-border)] px-3 text-[12px] font-medium text-[var(--bid-primary)]">
                Abrir Claude.ai
              </a>
            </div>
          )}
        </div>
      )}

      {resp?.situacao === 'ok' && (
        <div className="flex flex-col gap-3">
          {CARTOES.map(({ chave, nome }) => (
            <div key={chave} className="rounded-md border border-[var(--bid-border)] bg-[var(--bid-surface)]">
              <div className="flex items-center justify-between border-b border-[var(--bid-border)] px-3 py-2">
                <span className="text-[12px] font-semibold uppercase tracking-wider text-[var(--bid-primary)]">{nome}</span>
                <div className="flex gap-2">
                  {chave === 'portal' && (
                    <button type="button" onClick={() => usar(resp.dados.portal)} disabled={usando || usado}
                      className="min-h-[32px] rounded-md bg-[var(--bid-primary)] px-3 text-[12px] font-semibold text-white disabled:opacity-60">
                      {usado ? 'Usado ✓' : usando ? 'Salvando…' : 'Usar no anúncio'}
                    </button>
                  )}
                  <button type="button" onClick={() => copiar(chave, resp.dados[chave])}
                    className="min-h-[32px] rounded-md border border-[var(--bid-border)] px-3 text-[12px] font-medium text-[var(--bid-primary)]">
                    {copiado === chave ? 'Copiado!' : 'Copiar'}
                  </button>
                </div>
              </div>
              <p className="whitespace-pre-wrap px-3 py-2.5 text-[13px] leading-relaxed">{resp.dados[chave]}</p>
            </div>
          ))}
          {usado && <p className="text-[12px] text-[var(--bid-success,#15803D)]">{avisoUsar}</p>}
          {erroUsar && <p className="text-[12px] text-[var(--bid-danger,#B91C1C)]">{erroUsar}</p>}
          <p className="text-[11px] text-[var(--bid-muted)]">Texto gerado por IA: confira os dados antes de publicar.</p>
        </div>
      )}
    </div>
  )
}
