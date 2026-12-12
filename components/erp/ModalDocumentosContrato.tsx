'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { cliqueFora } from '@/components/ui/clique-fora'
import { Escolhas } from '@/components/ui/Escolhas'
import { TAMANHO_MAXIMO, tamanhoLegivel } from '@/modules/crm/regras/documentos'
import { TIPOS_DOCUMENTO_CONTRATO, rotuloTipoContrato, tipoSugerido } from '@/modules/financeiro/regras/documentos-contrato'

interface Documento { id: string; tipo: string; nome: string; tamanho: number; criado_em: string; meu: boolean; url: string | null }

/**
 * Documentos do contrato (0045): contrato assinado, documentos das partes, garantia, apólice,
 * vistoria. O corretor escolhe o tipo em botões e o arquivo. Mesmo envio seguro dos documentos
 * do negócio (URL de uso único, conferência pelos bytes, SHA-256).
 */
export default function ModalDocumentosContrato({ contratoId, cliente, onClose }: {
  contratoId: string
  cliente: string
  onClose: () => void
}) {
  const [docs, setDocs] = useState<Documento[] | null>(null)
  const [tipo, setTipo] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const arquivoRef = useRef<HTMLInputElement>(null)

  const carregar = useCallback(async () => {
    const r = await fetch(`/api/erp/contratos/${contratoId}/documentos`)
    if (!r.ok) { setErro('Não foi possível carregar os documentos.'); setDocs([]); return }
    const j = await r.json()
    setDocs(j.documentos || [])
  }, [contratoId])

  useEffect(() => { void carregar() }, [carregar])

  const tipoEscolhido = tipo ?? tipoSugerido((docs || []).map((d) => d.tipo))

  async function enviar(file: File) {
    setErro(null); setOk(null)
    if (file.size > TAMANHO_MAXIMO) { setErro('Arquivo maior que 15 MB.'); return }
    setEnviando(true)
    try {
      const p = await fetch(`/api/erp/contratos/${contratoId}/documentos/preparar`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mime: file.type, tamanho: file.size }),
      })
      const pj = await p.json().catch(() => ({}))
      if (!p.ok) { setErro(pj.error || 'Não foi possível enviar.'); return }
      const { error: errEnvio } = await createClient().storage.from('documentos')
        .uploadToSignedUrl(pj.caminho, pj.token, file, { contentType: file.type })
      if (errEnvio) { setErro('O envio falhou. Confira a conexão e tente de novo.'); return }
      const c = await fetch(`/api/erp/contratos/${contratoId}/documentos`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caminho: pj.caminho, tipo: tipoEscolhido, nome: file.name }),
      })
      const cj = await c.json().catch(() => ({}))
      if (!c.ok) { setErro(cj.error || 'Não foi possível guardar o documento.'); return }
      setOk(`${rotuloTipoContrato(tipoEscolhido)} guardado.`)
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" {...cliqueFora(onClose)}>
      <div role="dialog" aria-modal="true" aria-labelledby="docs-contrato-titulo" className="flex max-h-[90vh] w-full max-w-[600px] flex-col overflow-y-auto rounded-xl bg-white p-5 shadow-xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2 id="docs-contrato-titulo" className="text-[17px] font-bold text-[var(--bid-text)]">Documentos do contrato</h2>
            <p className="text-[13px] text-[var(--bid-muted)]">{cliente}</p>
          </div>
          <button type="button" aria-label="Fechar" onClick={onClose} className="h-9 w-9 rounded-md bg-slate-100 text-[22px] leading-none text-slate-700">×</button>
        </div>

        {docs === null ? (
          <p className="text-[13px] text-[var(--bid-muted)]">Carregando…</p>
        ) : docs.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {docs.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 rounded-md border border-[var(--bid-border)] px-3 py-2">
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold text-[var(--bid-primary)]">{rotuloTipoContrato(d.tipo)}</div>
                  {d.url ? (
                    <a href={d.url} target="_blank" rel="noopener noreferrer" className="block truncate text-[14px] text-[var(--bid-text)] underline">{d.nome}</a>
                  ) : <span className="block truncate text-[14px] text-[var(--bid-text)]">{d.nome}</span>}
                  <div className="text-[12px] text-[var(--bid-muted)]">{tamanhoLegivel(d.tamanho)} · {new Date(d.criado_em).toLocaleDateString('pt-BR')}</div>
                </div>
                {d.meu && (
                  <button type="button" onClick={() => remover(d)} className="min-h-[32px] shrink-0 rounded-md border border-[var(--bid-border)] px-2 text-[12px] text-[var(--bid-muted)]">Remover</button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-[var(--bid-muted)]">Nenhum documento ainda. Guarde aqui o contrato assinado, os documentos das partes, a garantia e a vistoria.</p>
        )}

        <div className="mt-4">
          <div className="mb-2 text-[13px] font-medium text-[var(--bid-text)]">Guardar documento</div>
          <Escolhas rotulo="Tipo do documento" opcoes={TIPOS_DOCUMENTO_CONTRATO.map((t) => t.rotulo)}
            marcadas={[rotuloTipoContrato(tipoEscolhido)]}
            onChange={(m) => setTipo(TIPOS_DOCUMENTO_CONTRATO.find((t) => t.rotulo === m[0])?.id ?? 'outro')} />
          <input ref={arquivoRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp,image/heic" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void enviar(f) }} />
          <button type="button" onClick={() => arquivoRef.current?.click()} disabled={enviando || docs === null}
            className="mt-3 min-h-[44px] w-full rounded-md border border-[var(--bid-primary)] text-[14px] font-semibold text-[var(--bid-primary)] disabled:opacity-50">
            {enviando ? 'Enviando…' : `Escolher arquivo (${rotuloTipoContrato(tipoEscolhido)})`}
          </button>
          <p className="mt-1 text-[12px] text-[var(--bid-muted)]">PDF ou foto, até 15 MB. Só a equipe que vê o contrato tem acesso.</p>
        </div>
        {erro && <p role="alert" className="mt-2 text-[13px] text-red-700">{erro}</p>}
        {ok && <p role="status" className="mt-2 text-[13px] text-green-800">{ok}</p>}
      </div>
    </div>
  )
}
