'use client'

import { useEffect, useState } from 'react'
import {
  CANAIS_CONTATO, descreverInteracao, resumoImoveis, type CanalContato, type TipoManual,
} from '@/modules/crm/regras/linha-do-tempo'
import { MOTIVOS_RECUSA, type MotivoRecusa } from '@/modules/crm/regras/leads'
import { SecaoPainel } from './PainelDetalhe'

interface ItemHistorico {
  id: string
  tipo: string
  canal: string | null
  resultado: string | null
  detalhe: string | null
  ocorreu_em: string
  created_by: string | null
  imovel_id: string | null
  imovel: { id: string; titulo: string | null; tipo_imovel: string | null; bairro: string | null; cidade: string | null } | null
}

interface Props {
  solicitacaoId?: string
  negociacaoId?: string
  parceriaId?: string | null
  /** Muda quando outra parte do painel grava algo (visita, proposta): recarrega */
  versao?: number
}

const campo = 'w-full rounded-md border border-[var(--bid-border)] bg-[var(--bid-surface)] px-3 py-2 text-[14px] text-[var(--bid-text)] outline-none focus:border-[var(--bid-primary)]'
const botao = 'min-h-[36px] rounded-md border border-[var(--bid-border)] px-3 text-[13px] font-medium text-[var(--bid-text)] hover:border-[var(--bid-primary)] hover:text-[var(--bid-primary)] disabled:opacity-50'

function quando(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function nomeImovel(i: ItemHistorico['imovel']) {
  return i?.titulo || [i?.tipo_imovel, i?.bairro || i?.cidade].filter(Boolean).join(' · ') || 'Imóvel'
}

/**
 * Historico do cliente (interacoes) + registrar contato ou nota.
 * A RLS mostra so o que e do usuario ou da equipe dele: numa parceria, o
 * historico do outro corretor nao aparece (sigilo da parceria).
 */
export default function LinhaDoTempo({ solicitacaoId, negociacaoId, parceriaId, versao = 0 }: Props) {
  const [itens, setItens] = useState<ItemHistorico[] | null>(null)
  const [erroCarga, setErroCarga] = useState<string | null>(null)
  const [recarga, setRecarga] = useState(0)
  const [form, setForm] = useState<TipoManual | null>(null)
  const [canal, setCanal] = useState<CanalContato>('whatsapp')
  const [texto, setTexto] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const qs = new URLSearchParams()
  if (solicitacaoId) qs.set('solicitacao_id', solicitacaoId)
  if (negociacaoId) qs.set('negociacao_id', negociacaoId)
  if (parceriaId) qs.set('parceria_id', parceriaId)
  const url = `/api/interacoes?${qs}`

  useEffect(() => {
    let vivo = true
    fetch(url)
      .then(async (r) => {
        const j = await r.json().catch(() => null)
        if (!vivo) return
        if (!r.ok) { setErroCarga(j?.error || 'Não foi possível carregar o histórico.'); return }
        setErroCarga(null)
        setItens(j as ItemHistorico[])
      })
      .catch(() => { if (vivo) setErroCarga('Sem conexão.') })
    return () => { vivo = false }
  }, [url, versao, recarga])

  async function registrar() {
    if (!form) return
    setErro(null)
    setSalvando(true)
    try {
      // Contato de lead usa a rota antiga (tambem marca ultimo_contato_em)
      const r = form === 'contato' && solicitacaoId
        ? await fetch(`/api/solicitacoes/${solicitacaoId}/contato`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ canal, detalhe: texto.trim() || null }),
          })
        : await fetch('/api/interacoes', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              tipo: form, canal: form === 'contato' ? canal : null, detalhe: texto,
              negociacao_id: negociacaoId ?? null, solicitacao_id: negociacaoId ? null : solicitacaoId ?? null,
            }),
          })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.error || 'Não foi possível registrar.'); return }
      setForm(null)
      setTexto('')
      setRecarga((n) => n + 1)
    } catch {
      setErro('Sem conexão. Tente de novo.')
    } finally {
      setSalvando(false)
    }
  }

  const imoveis = itens && solicitacaoId ? resumoImoveis(itens) : null
  const recusados = itens && imoveis
    ? itens.filter((i) => i.tipo === 'imovel_recusado' && i.imovel_id && imoveis.mapa.get(i.imovel_id)?.recusado)
        .filter((i, idx, arr) => arr.findIndex((x) => x.imovel_id === i.imovel_id) === idx)
    : []

  return (
    <>
      {imoveis && (imoveis.enviados > 0 || imoveis.recusados > 0) && (
        <SecaoPainel titulo="Imóveis">
          <p className="text-[14px] text-[var(--bid-text)]">
            {imoveis.enviados} enviado(s) · {imoveis.recusados} recusado(s)
          </p>
          {recusados.length > 0 && (
            <ul className="flex flex-col gap-1">
              {recusados.map((i) => (
                <li key={i.id} className="text-[13px] text-[var(--bid-muted)]">
                  {nomeImovel(i.imovel)} — {MOTIVOS_RECUSA[i.resultado as MotivoRecusa] || i.resultado}
                </li>
              ))}
            </ul>
          )}
        </SecaoPainel>
      )}

      <SecaoPainel
        titulo="Histórico"
        acao={!form && (
          <div className="flex gap-2">
            <button type="button" className={botao} onClick={() => setForm('contato')}>+ Contato</button>
            <button type="button" className={botao} onClick={() => setForm('nota')}>+ Nota</button>
          </div>
        )}
      >
        {form && (
          <div className="flex flex-col gap-2 rounded-md border border-[var(--bid-border)] p-3">
            {form === 'contato' && (
              <select aria-label="Canal do contato" className={campo} value={canal} onChange={(e) => setCanal(e.target.value as CanalContato)}>
                {Object.entries(CANAIS_CONTATO).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            )}
            <textarea
              rows={2}
              maxLength={1000}
              className={campo}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder={form === 'nota' ? 'Escreva a nota' : 'O que foi conversado (opcional)'}
              aria-label={form === 'nota' ? 'Nota' : 'Resumo do contato'}
            />
            {erro && <p role="alert" className="text-[13px] text-red-700">{erro}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className="min-h-[36px] px-3 text-[13px] text-[var(--bid-muted)]" onClick={() => { setForm(null); setErro(null) }}>Cancelar</button>
              <button
                type="button"
                onClick={registrar}
                disabled={salvando || (form === 'nota' && !texto.trim())}
                className="min-h-[36px] rounded-md bg-[var(--bid-primary)] px-3 text-[13px] font-semibold text-white disabled:opacity-50"
              >
                {salvando ? 'Salvando…' : 'Registrar'}
              </button>
            </div>
          </div>
        )}

        {erroCarga ? (
          <p role="alert" className="text-[13px] text-red-700">{erroCarga}</p>
        ) : itens === null ? (
          <p className="text-[13px] text-[var(--bid-muted)]">Carregando…</p>
        ) : itens.length === 0 ? (
          <p className="text-[13px] text-[var(--bid-muted)]">Nenhum registro ainda.</p>
        ) : (
          <ol className="flex flex-col gap-3 border-l-2 border-[var(--bid-border)] pl-4">
            {itens.map((i) => (
              <li key={i.id} className="flex flex-col gap-0.5">
                <span className="text-[12px] text-[var(--bid-muted)]">{quando(i.ocorreu_em)}{!i.created_by ? ' · automático' : ''}</span>
                <span className="text-[14px] font-medium text-[var(--bid-text)]">{descreverInteracao(i)}</span>
                {i.imovel && <span className="text-[13px] text-[var(--bid-muted)]">{nomeImovel(i.imovel)}</span>}
                {i.detalhe && <span className="whitespace-pre-line text-[13px] text-[var(--bid-text)]">{i.detalhe}</span>}
              </li>
            ))}
          </ol>
        )}
      </SecaoPainel>
    </>
  )
}
