'use client'

import { useCallback, useEffect, useState } from 'react'
import { cliqueFora } from '@/components/ui/clique-fora'
import { Escolhas } from '@/components/ui/Escolhas'
import {
  NOTAS_RAPIDAS, TAMANHO_MAXIMO_NOTA, montarNota, rotuloOrigem, validarNota, type RegistroHistorico,
} from '@/modules/financeiro/regras/historico-contrato'

/**
 * Histórico do contrato (0046): o que aconteceu, quando e quem registrou. Inclui o histórico
 * importado da Superlógica. Só acrescenta: nada é editado nem apagado.
 */
export default function ModalHistoricoContrato({ contratoId, cliente, onClose }: {
  contratoId: string
  cliente: string
  onClose: () => void
}) {
  const [linhas, setLinhas] = useState<RegistroHistorico[] | null>(null)
  const [rapida, setRapida] = useState<string | null>(null)
  const [complemento, setComplemento] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    const r = await fetch(`/api/erp/contratos/${contratoId}/historico`)
    if (!r.ok) { setErro('Não foi possível carregar o histórico.'); setLinhas([]); return }
    const j = await r.json()
    setLinhas(j.historico || [])
  }, [contratoId])

  useEffect(() => { void carregar() }, [carregar])

  async function salvar() {
    const texto = montarNota(rapida, complemento)
    const e = validarNota(texto)
    if (e) { setErro(e); return }
    setSalvando(true); setErro(null)
    const r = await fetch(`/api/erp/contratos/${contratoId}/historico`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texto }),
    })
    setSalvando(false)
    if (!r.ok) { const j = await r.json().catch(() => ({})); setErro(j.error || 'Não foi possível gravar a nota.'); return }
    setRapida(null); setComplemento('')
    await carregar()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" {...cliqueFora(onClose)}>
      <div role="dialog" aria-modal="true" aria-labelledby="hist-contrato-titulo" className="flex max-h-[90vh] w-full max-w-[600px] flex-col overflow-y-auto rounded-xl bg-white p-5 shadow-xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2 id="hist-contrato-titulo" className="text-[17px] font-bold text-[var(--bid-text)]">Histórico do contrato</h2>
            <p className="text-[13px] text-[var(--bid-muted)]">{cliente}</p>
          </div>
          <button type="button" aria-label="Fechar" onClick={onClose} className="h-9 w-9 rounded-md bg-slate-100 text-[22px] leading-none text-slate-700">×</button>
        </div>

        <div className="mb-4 rounded-lg border border-[var(--bid-border)] p-3">
          <div className="mb-2 text-[13px] font-semibold text-[var(--bid-text)]">Registrar o que aconteceu</div>
          <Escolhas
            opcoes={NOTAS_RAPIDAS}
            marcadas={rapida ? [rapida] : []}
            onChange={(m) => { const v = m[0] ?? null; setRapida(v === rapida ? null : v) }}
            rotulo="Nota rápida"
          />
          <textarea
            value={complemento}
            onChange={(e) => setComplemento(e.target.value)}
            maxLength={TAMANHO_MAXIMO_NOTA}
            rows={2}
            placeholder={rapida ? 'Detalhe (opcional)' : 'Ou escreva o que aconteceu'}
            aria-label="Detalhe da nota"
            className="mt-2 w-full rounded-md border border-[var(--bid-border)] px-3 py-2 text-[14px]"
          />
          {erro && <p role="alert" className="mt-1 text-[13px] text-red-700">{erro}</p>}
          <button type="button" onClick={salvar} disabled={salvando}
            className="mt-2 min-h-[40px] rounded-md bg-[var(--bid-primary)] px-4 text-[14px] font-semibold text-white disabled:opacity-60">
            {salvando ? 'Gravando…' : 'Registrar'}
          </button>
        </div>

        {linhas === null ? (
          <p className="text-[13px] text-[var(--bid-muted)]">Carregando…</p>
        ) : linhas.length === 0 ? (
          <p className="text-[13px] text-[var(--bid-muted)]">Nada registrado ainda.</p>
        ) : (
          <ol className="flex flex-col gap-2">
            {linhas.map((l) => (
              <li key={l.id} className="rounded-md border border-[var(--bid-border)] px-3 py-2">
                <div className="text-[12px] text-[var(--bid-muted)]">
                  {new Date(l.ocorrido_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                  {l.autor ? ` · ${l.autor}` : ''}
                  {l.origem === 'superlogica' && <span className="ml-1 rounded bg-slate-100 px-1">{rotuloOrigem(l.origem)}</span>}
                </div>
                <div className="whitespace-pre-wrap text-[14px] text-[var(--bid-text)]">{l.texto}</div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}
