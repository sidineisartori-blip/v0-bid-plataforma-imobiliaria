'use client'

import { useState } from 'react'
import { Escolhas } from '@/components/ui/Escolhas'
import { linkWhatsApp } from '@/modules/crm/regras/agenda'
import { OBJETIVOS, type Objetivo } from '../prompts/atendimento'

/**
 * Painel do lead (Fase 5, Etapa 4): "Rascunhar mensagem" (objetivo em botoes) e "Resumir atendimento".
 * Nada e enviado sozinho: a mensagem so sai pelo "Abrir no WhatsApp" (wa.me), com o clique do corretor.
 * Sem IA (sem chave, limite ou erro): motivo + "Copiar prompt".
 */
type Uso = { usados: number; limite: number }
type Falha = { situacao: 'desligada' | 'limite' | 'recusado' | 'erro'; mensagem: string; prompt?: string }
type RespMensagem = { situacao: 'ok'; dados: { mensagem: string }; uso: Uso | null } | Falha
type RespResumo = { situacao: 'ok'; dados: { resumo: string; proximo_passo: string }; uso: Uso | null } | Falha

async function pedir<T>(corpo: Record<string, unknown>): Promise<T | Falha> {
  try {
    const r = await fetch('/api/ia/atendimento', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
    const d = await r.json().catch(() => null)
    if (!r.ok || !d?.situacao) return { situacao: 'erro', mensagem: d?.error || 'Não foi possível agora.' }
    return d as T
  } catch {
    return { situacao: 'erro', mensagem: 'Sem conexão. Tente de novo.' }
  }
}

const botao = 'min-h-[36px] rounded-md px-3 text-[12px] font-semibold disabled:opacity-60'

export default function AssistenteLead({ solicitacaoId, telefone }: { solicitacaoId: string; telefone: string | null }) {
  const [objetivo, setObjetivo] = useState<Objetivo>('Retomar contato')
  const [msg, setMsg] = useState<RespMensagem | null>(null)
  const [res, setRes] = useState<RespResumo | null>(null)
  const [carregando, setCarregando] = useState<'mensagem' | 'resumo' | null>(null)
  const [uso, setUso] = useState<Uso | null>(null)
  const [copiado, setCopiado] = useState<string | null>(null)

  async function rascunhar() {
    setCarregando('mensagem')
    const d = await pedir<RespMensagem>({ tipo: 'mensagem', solicitacaoId, objetivo })
    setMsg(d); if ('uso' in d && d.uso) setUso(d.uso)
    setCarregando(null)
  }
  async function resumir() {
    setCarregando('resumo')
    const d = await pedir<RespResumo>({ tipo: 'resumo', solicitacaoId })
    setRes(d); if ('uso' in d && d.uso) setUso(d.uso)
    setCarregando(null)
  }
  async function copiar(chave: string, texto: string) {
    try { await navigator.clipboard.writeText(texto); setCopiado(chave); setTimeout(() => setCopiado(null), 2000) } catch { /* texto segue na tela */ }
  }

  const falha = (f: Falha, chave: string) => (
    <div className="flex flex-col gap-2 rounded-md border border-[var(--bid-border)] bg-[var(--bid-bg)] p-3">
      <p className="text-[13px]">{f.mensagem}</p>
      {f.prompt && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => copiar(chave, f.prompt!)} className={`${botao} bg-[var(--bid-primary)] text-white`}>
            {copiado === chave ? 'Copiado!' : 'Copiar prompt'}
          </button>
          <a href="https://claude.ai" target="_blank" rel="noopener noreferrer"
            className="inline-flex min-h-[36px] items-center rounded-md border border-[var(--bid-border)] px-3 text-[12px] font-medium text-[var(--bid-primary)]">
            Abrir Claude.ai
          </a>
        </div>
      )}
    </div>
  )

  const wa = msg?.situacao === 'ok' ? linkWhatsApp(telefone, msg.dados.mensagem) : null

  return (
    <section className="flex flex-col gap-3" aria-label="Assistente do atendimento">
      <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[var(--bid-muted)]">Assistente (IA)</h3>

      <div className="flex flex-col gap-2">
        <span className="text-[12px] text-[var(--bid-muted)]">Objetivo da mensagem</span>
        <Escolhas rotulo="Objetivo da mensagem" opcoes={OBJETIVOS} marcadas={[objetivo]} onChange={(m) => m[0] && setObjetivo(m[0] as Objetivo)} />
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={rascunhar} disabled={!!carregando} className={`${botao} bg-[var(--bid-primary)] text-white`}>
            {carregando === 'mensagem' ? 'Escrevendo…' : msg?.situacao === 'ok' ? 'Rascunhar de novo' : 'Rascunhar mensagem'}
          </button>
          <button type="button" onClick={resumir} disabled={!!carregando}
            className={`${botao} border border-[var(--bid-border)] text-[var(--bid-primary)]`}>
            {carregando === 'resumo' ? 'Resumindo…' : 'Resumir atendimento'}
          </button>
        </div>
      </div>

      {msg && msg.situacao !== 'ok' && falha(msg, 'p-msg')}
      {msg?.situacao === 'ok' && (
        <div className="flex flex-col gap-2 rounded-md border border-[var(--bid-border)] bg-[var(--bid-bg)] p-3">
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed">{msg.dados.mensagem}</p>
          <div className="flex flex-wrap gap-2">
            {wa ? (
              <a href={wa} target="_blank" rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center rounded-md border border-green-300 bg-green-50 px-3 text-[12px] font-semibold text-green-800">
                Abrir no WhatsApp
              </a>
            ) : (
              <span className="self-center text-[12px] text-[var(--bid-muted)]">Lead sem WhatsApp cadastrado.</span>
            )}
            <button type="button" onClick={() => copiar('msg', msg.dados.mensagem)}
              className={`${botao} border border-[var(--bid-border)] text-[var(--bid-primary)]`}>
              {copiado === 'msg' ? 'Copiado!' : 'Copiar'}
            </button>
          </div>
          <p className="text-[11px] text-[var(--bid-muted)]">Rascunho da IA: leia antes de enviar. O WhatsApp abre com o texto, e você decide se manda.</p>
        </div>
      )}

      {res && res.situacao !== 'ok' && falha(res, 'p-res')}
      {res?.situacao === 'ok' && (
        <div className="flex flex-col gap-2 rounded-md border border-[var(--bid-border)] bg-[var(--bid-bg)] p-3">
          <p className="text-[13px] leading-relaxed">{res.dados.resumo}</p>
          <p className="text-[13px]"><span className="font-semibold">Próximo passo:</span> {res.dados.proximo_passo}</p>
          <p className="text-[11px] text-[var(--bid-muted)]">Resumo da IA a partir do histórico; não fica guardado.</p>
        </div>
      )}

      {uso && <p className="text-[11px] text-[var(--bid-muted)]">{uso.usados} de {uso.limite} usos de IA neste mês</p>}
    </section>
  )
}
