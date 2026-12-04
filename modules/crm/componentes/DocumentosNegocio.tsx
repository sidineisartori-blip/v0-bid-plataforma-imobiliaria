'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  CHECKLIST, TAMANHO_MAXIMO, TIPOS_DOCUMENTO, rotuloTipo, tamanhoLegivel, type ChaveChecklist,
} from '@/modules/crm/regras/documentos'
import { SecaoPainel } from './PainelDetalhe'

interface Documento {
  id: string
  tipo: string
  nome: string
  tamanho: number
  mime: string
  criado_em: string
  meu: boolean
  doParceiro: boolean
  url: string | null
}
type Checklist = Record<ChaveChecklist, { feito: boolean; porDocumento: boolean }>

interface Props {
  negociacaoId: string
  /** Etapa Proposta: mostra o checklist e o botao de concluir. */
  mostrarChecklist: boolean
  onConcluir: () => void
  carregando: boolean
}

/**
 * Documentos do negocio + checklist salvo (Fase 3, Etapa 3 — 0026).
 * O corretor escolhe o tipo em chips e o arquivo; o item do checklist com o
 * mesmo tipo fica marcado sozinho. Na parceria, os dois lados veem os arquivos.
 */
export default function DocumentosNegocio({ negociacaoId, mostrarChecklist, onConcluir, carregando }: Props) {
  const [docs, setDocs] = useState<Documento[]>([])
  const [checklist, setChecklist] = useState<Checklist | null>(null)
  const [tipo, setTipo] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const arquivoRef = useRef<HTMLInputElement>(null)

  const carregar = useCallback(async () => {
    const r = await fetch(`/api/negociacoes/${negociacaoId}/documentos`)
    if (!r.ok) { setErro('Não foi possível carregar os documentos.'); return }
    const j = await r.json()
    setDocs(j.documentos || [])
    setChecklist(j.checklist || null)
  }, [negociacaoId])

  useEffect(() => { void carregar() }, [carregar])

  // Tipo ja marcado: o primeiro item do checklist que ainda falta (o caso mais comum)
  const tipoEscolhido = tipo ?? (checklist ? CHECKLIST.find((i) => !checklist[i.chave].feito)?.chave ?? 'outro' : 'outro')

  async function enviar(file: File) {
    setErro(null); setOk(null)
    if (file.size > TAMANHO_MAXIMO) { setErro('Arquivo maior que 15 MB.'); return }
    setEnviando(true)
    try {
      const p = await fetch(`/api/negociacoes/${negociacaoId}/documentos/preparar`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mime: file.type, tamanho: file.size }),
      })
      const pj = await p.json().catch(() => ({}))
      if (!p.ok) { setErro(pj.error || 'Não foi possível enviar.'); return }

      const { error: errEnvio } = await createClient().storage.from('documentos')
        .uploadToSignedUrl(pj.caminho, pj.token, file, { contentType: file.type })
      if (errEnvio) { setErro('O envio falhou. Confira a conexão e tente de novo.'); return }

      const c = await fetch(`/api/negociacoes/${negociacaoId}/documentos`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caminho: pj.caminho, tipo: tipoEscolhido, nome: file.name }),
      })
      const cj = await c.json().catch(() => ({}))
      if (!c.ok) { setErro(cj.error || 'Não foi possível guardar o documento.'); return }
      setOk(`${rotuloTipo(tipoEscolhido)} enviado.`)
      setTipo(null)
      await carregar()
    } catch {
      setErro('Sem conexão. Tente de novo.')
    } finally {
      setEnviando(false)
      if (arquivoRef.current) arquivoRef.current.value = ''
    }
  }

  async function remover(d: Documento) {
    if (!window.confirm(`Tirar "${d.nome}" da lista? O arquivo fica guardado no histórico.`)) return
    setErro(null); setOk(null)
    const r = await fetch(`/api/documentos/${d.id}`, { method: 'DELETE' })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) { setErro(j.error || 'Não foi possível remover.'); return }
    await carregar()
  }

  async function marcar(chave: ChaveChecklist, feito: boolean) {
    if (!checklist) return
    setErro(null)
    setChecklist({ ...checklist, [chave]: { ...checklist[chave], feito: feito || checklist[chave].porDocumento } })
    const r = await fetch(`/api/negociacoes/${negociacaoId}/checklist`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chave, feito }),
    })
    if (!r.ok) { setErro('Não foi possível salvar o checklist.'); await carregar() }
  }

  const todos = !!checklist && CHECKLIST.every((i) => checklist[i.chave].feito)

  return (
    <>
      {mostrarChecklist && (
        <SecaoPainel titulo="Checklist de documentação">
          <div className="flex flex-col gap-2">
            {CHECKLIST.map(({ chave, rotulo }) => {
              const item = checklist?.[chave]
              return (
                <label key={chave} className="flex min-h-[32px] cursor-pointer items-center gap-3 text-[14px] text-[var(--bid-text)]">
                  <input
                    type="checkbox"
                    checked={!!item?.feito}
                    disabled={!checklist || item?.porDocumento}
                    onChange={(e) => marcar(chave, e.target.checked)}
                    className="h-4 w-4 accent-green-600"
                  />
                  <span className={item?.feito ? 'text-green-800' : undefined}>{rotulo}</span>
                  {item?.porDocumento && <span className="text-[12px] text-[var(--bid-muted)]">· documento enviado</span>}
                </label>
              )
            })}
          </div>
          <button
            type="button"
            onClick={onConcluir}
            disabled={!todos || carregando}
            className="mt-2 min-h-[40px] w-full rounded-md bg-green-700 text-[14px] font-semibold text-white disabled:opacity-40"
          >
            Concluir negociação
          </button>
        </SecaoPainel>
      )}

      <SecaoPainel titulo="Documentos">
        {docs.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {docs.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 rounded-md border border-[var(--bid-border)] px-3 py-2">
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold text-[var(--bid-primary)]">
                    {rotuloTipo(d.tipo)}{d.doParceiro ? ' · do parceiro' : ''}
                  </div>
                  {d.url ? (
                    <a href={d.url} target="_blank" rel="noopener noreferrer" className="block truncate text-[14px] text-[var(--bid-text)] underline">
                      {d.nome}
                    </a>
                  ) : <span className="block truncate text-[14px] text-[var(--bid-text)]">{d.nome}</span>}
                  <div className="text-[12px] text-[var(--bid-muted)]">
                    {tamanhoLegivel(d.tamanho)} · {new Date(d.criado_em).toLocaleDateString('pt-BR')}
                  </div>
                </div>
                {d.meu && (
                  <button type="button" onClick={() => remover(d)} className="min-h-[32px] shrink-0 rounded-md border border-[var(--bid-border)] px-2 text-[12px] text-[var(--bid-muted)]">
                    Remover
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-[var(--bid-muted)]">Nenhum documento ainda. Guarde aqui matrícula, certidões e contrato: fica tudo no negócio.</p>
        )}

        <div className="mt-3">
          <div className="mb-2 text-[13px] font-medium text-[var(--bid-text)]">Enviar documento</div>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Tipo do documento">
            {TIPOS_DOCUMENTO.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={tipoEscolhido === t.id}
                onClick={() => setTipo(t.id)}
                className={`min-h-[32px] rounded-full border px-3 text-[13px] ${tipoEscolhido === t.id
                  ? 'border-[var(--bid-primary)] bg-[var(--bid-primary)] text-white'
                  : 'border-[var(--bid-border)] text-[var(--bid-text)]'}`}
              >
                {t.rotulo}
              </button>
            ))}
          </div>
          <input
            ref={arquivoRef}
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp,image/heic"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void enviar(f) }}
          />
          <button
            type="button"
            onClick={() => arquivoRef.current?.click()}
            disabled={enviando}
            className="mt-3 min-h-[40px] w-full rounded-md border border-[var(--bid-primary)] text-[14px] font-semibold text-[var(--bid-primary)] disabled:opacity-50"
          >
            {enviando ? 'Enviando…' : `Escolher arquivo (${rotuloTipo(tipoEscolhido)})`}
          </button>
          <p className="mt-1 text-[12px] text-[var(--bid-muted)]">PDF ou foto, até 15 MB. Só quem participa do negócio vê.</p>
        </div>
        {erro && <p role="alert" className="mt-2 text-[13px] text-red-700">{erro}</p>}
        {ok && <p role="status" className="mt-2 text-[13px] text-green-800">{ok}</p>}
      </SecaoPainel>
    </>
  )
}
