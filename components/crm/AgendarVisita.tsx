'use client'

import { useEffect, useState } from 'react'

interface OpcaoImovel {
  id: string
  titulo: string | null
  tipo_imovel: string | null
  bairro: string | null
  cidade: string | null
  origem?: 'match' | 'carteira'
}

interface Props {
  /** Lead (solicitacao) ou negociacao a que a visita pertence */
  solicitacaoId?: string
  negociacaoId?: string
  /** Negociacao: o imovel ja e o do match */
  imovelFixo?: { id: string; titulo?: string | null } | null
  onAgendada?: () => void
}

function nomeImovel(i: OpcaoImovel) {
  return i.titulo || [i.tipo_imovel, i.bairro || i.cidade].filter(Boolean).join(' · ') || 'Imóvel'
}

/** Amanha as 10h, no formato do campo datetime-local */
function sugestaoHorario() {
  const d = new Date(Date.now() + 86400000)
  d.setHours(10, 0, 0, 0)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

const campo = 'w-full rounded-md border border-[var(--bid-border)] bg-[var(--bid-surface)] px-3 py-2 text-[14px] text-[var(--bid-text)] outline-none focus:border-[var(--bid-primary)]'
const rotulo = 'mb-1 block text-[12px] font-medium text-[var(--bid-muted)]'

export default function AgendarVisita({ solicitacaoId, negociacaoId, imovelFixo, onAgendada }: Props) {
  const [aberto, setAberto] = useState(false)
  const [opcoes, setOpcoes] = useState<OpcaoImovel[] | null>(null)
  const [imovelId, setImovelId] = useState(imovelFixo?.id || '')
  const [quando, setQuando] = useState(sugestaoHorario)
  const [duracao, setDuracao] = useState(60)
  const [local, setLocal] = useState('')
  const [obs, setObs] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [ok, setOk] = useState(false)

  useEffect(() => {
    if (!aberto || imovelFixo || opcoes) return
    const q = solicitacaoId ? `?solicitacao_id=${encodeURIComponent(solicitacaoId)}` : ''
    fetch(`/api/visitas/imoveis${q}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((lista: OpcaoImovel[]) => {
        setOpcoes(lista)
        if (lista.length && !imovelId) setImovelId(lista[0].id)
      })
      .catch(() => setOpcoes([]))
  }, [aberto, imovelFixo, opcoes, solicitacaoId, imovelId])

  async function agendar() {
    setErro(null)
    if (!imovelId) { setErro('Escolha o imóvel da visita.'); return }
    const data = new Date(quando)
    if (Number.isNaN(data.getTime())) { setErro('Informe a data e a hora.'); return }
    setSalvando(true)
    try {
      const r = await fetch('/api/visitas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imovel_id: imovelId,
          agendada_para: data.toISOString(),
          duracao_min: duracao,
          local_encontro: local,
          observacoes: obs,
          solicitacao_id: solicitacaoId,
          negociacao_id: negociacaoId,
        }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.error || 'Não foi possível agendar.'); return }
      setOk(true)
      setAberto(false)
      onAgendada?.()
    } catch {
      setErro('Sem conexão. Tente de novo.')
    } finally {
      setSalvando(false)
    }
  }

  if (!aberto) {
    return (
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => { setAberto(true); setOk(false) }}
          className="min-h-[40px] rounded-md border border-[var(--bid-primary)] px-4 text-[13px] font-semibold text-[var(--bid-primary)] hover:bg-[var(--bid-primary-soft)]"
        >
          Agendar visita
        </button>
        {ok && <span className="text-[12px] text-green-700" role="status">Visita agendada. Veja na aba Agenda.</span>}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3 rounded-md border border-[var(--bid-border)] bg-[var(--bid-surface-2,#F8FAFC)] p-3">
      <p className="text-[13px] font-semibold text-[var(--bid-text)]">Agendar visita</p>

      <div>
        <label className={rotulo} htmlFor="visita-imovel">Imóvel</label>
        {imovelFixo ? (
          <p className="text-[14px] text-[var(--bid-text)]">{imovelFixo.titulo || 'Imóvel do match'}</p>
        ) : opcoes === null ? (
          <p className="text-[13px] text-[var(--bid-muted)]">Carregando imóveis…</p>
        ) : opcoes.length === 0 ? (
          <p className="text-[13px] text-[var(--bid-muted)]">Nenhum imóvel disponível: cadastre um imóvel ou aguarde um match para este lead.</p>
        ) : (
          <select id="visita-imovel" className={campo} value={imovelId} onChange={(e) => setImovelId(e.target.value)}>
            {opcoes.map((o) => (
              <option key={o.id} value={o.id}>{nomeImovel(o)}{o.origem === 'match' ? ' (match)' : ''}</option>
            ))}
          </select>
        )}
      </div>

      <div className="grid grid-cols-[1fr_110px] gap-2">
        <div>
          <label className={rotulo} htmlFor="visita-quando">Data e hora</label>
          <input id="visita-quando" type="datetime-local" className={campo} value={quando} onChange={(e) => setQuando(e.target.value)} />
        </div>
        <div>
          <label className={rotulo} htmlFor="visita-duracao">Duração</label>
          <select id="visita-duracao" className={campo} value={duracao} onChange={(e) => setDuracao(Number(e.target.value))}>
            {[30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} min</option>)}
          </select>
        </div>
      </div>

      <div>
        <label className={rotulo} htmlFor="visita-local">Ponto de encontro (opcional)</label>
        <input id="visita-local" className={campo} value={local} maxLength={300} onChange={(e) => setLocal(e.target.value)} placeholder="Ex.: portaria do prédio" />
      </div>
      <div>
        <label className={rotulo} htmlFor="visita-obs">Observações (opcional)</label>
        <textarea id="visita-obs" className={campo} rows={2} value={obs} maxLength={2000} onChange={(e) => setObs(e.target.value)} />
      </div>

      {erro && <p className="text-[13px] text-red-700" role="alert">{erro}</p>}

      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => setAberto(false)} className="min-h-[40px] rounded-md px-4 text-[13px] text-[var(--bid-muted)] hover:text-[var(--bid-text)]">
          Cancelar
        </button>
        <button
          type="button"
          onClick={agendar}
          disabled={salvando || !imovelId}
          className="min-h-[40px] rounded-md bg-[var(--bid-primary)] px-4 text-[13px] font-semibold text-white disabled:opacity-50"
        >
          {salvando ? 'Agendando…' : 'Agendar'}
        </button>
      </div>
    </div>
  )
}
