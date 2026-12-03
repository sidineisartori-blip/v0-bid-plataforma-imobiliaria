'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { cliqueFora } from '@/components/ui/clique-fora'
import { COMBINADOS_PARCERIA, DIVISOES, MAX_OBSERVACOES, PRAZOS, rotuloRodada, type Termos } from '@/modules/core/parcerias/regras/contraproposta'
import { juntarEscolhas, separarEscolhas } from '@/modules/crm/regras/opcoes'
import { DetalheOpcional, Escolhas } from '@/components/ui/Escolhas'

interface MatchItem {
  id: string
  score: number
  tipo: 'externo' | 'interno'
  imovel?: { titulo?: string; bairro?: string; cidade?: string; corretor_id?: string }
  solicitacao?: { cliente_nome?: string; cidade?: string; corretor_id?: string }
}

interface Corretor {
  id: string
  full_name: string
  creci: string | null
  nota_media: number
  total_avaliacoes: number
  deals_closed: number
  plano: string
}

interface ModalParceiraProps {
  match: MatchItem
  parceiro: Corretor
  corretorId: string
  onClose: () => void
  /** contrapropor: responde aos termos em mesa com outros (0022) */
  modo?: 'propor' | 'contrapropor'
  termosAtuais?: Termos
  /** rodada que esta contraproposta vai abrir (1 ou 2) */
  rodadaNova?: number
  nomeProponente?: string
  nomeReceptor?: string
}

const SELOS: Record<string, string> = {
  platinum: 'Platinum',
  premium: 'Gold',
  pro: 'Silver',
  basico: 'Standard',
}

export default function ModalParceria({
  match, parceiro, corretorId, onClose, modo = 'propor', termosAtuais, rodadaNova = 1,
  nomeProponente = 'você', nomeReceptor,
}: ModalParceiraProps) {
  const router = useRouter()
  const contra = modo === 'contrapropor'
  const receptorNome = nomeReceptor || parceiro.full_name

  const [comissao, setComissao] = useState(termosAtuais?.comissao_split || '50/50')
  const [responsavel, setResponsavel] = useState(termosAtuais?.responsavel_atendimento || 'Proponente')
  const [prazo, setPrazo] = useState(String(termosAtuais?.prazo_dias || 30))
  const inicial = separarEscolhas(COMBINADOS_PARCERIA, termosAtuais?.observacoes)
  const [combinados, setCombinados] = useState<string[]>(inicial.marcadas)
  const [obs, setObs] = useState(inicial.detalhe)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const parceiroId =
    match.imovel?.corretor_id === corretorId
      ? match.solicitacao?.corretor_id
      : match.imovel?.corretor_id

  const titulo =
    match.imovel?.titulo ||
    `Solicitação de ${match.solicitacao?.cliente_nome || '—'}`

  const selo = SELOS[parceiro.plano] || 'Standard'

  async function handleEnviar() {
    setLoading(true)
    setError(null)
    try {
      // Aceite do meu lado com os termos propostos; os dados do cliente so
      // sao liberados quando o parceiro tambem aceitar (PRD 4.2)
      const res = await fetch(`/api/matches/${match.id}/${contra ? 'contrapropor' : 'aceitar'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          comissao_split: comissao,
          responsavel_atendimento: responsavel,
          prazo_dias: Number(prazo),
          observacoes: juntarEscolhas(COMBINADOS_PARCERIA, combinados, obs, MAX_OBSERVACOES) || '',
        }),
      })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(j.error || 'Erro ao enviar proposta.')

      router.refresh()
      onClose()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar proposta.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ backgroundColor: 'rgba(0,0,0,0.75)' }}
      {...cliqueFora(onClose)}
    >
      <div
        className="w-full max-w-[480px] rounded-sm border p-8 flex flex-col gap-6"
        style={{
          backgroundColor: 'var(--color-dark-2)',
          borderColor: 'rgba(29,78,216,0.2)',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-bold" style={{ color: 'var(--color-text)' }}>
            {contra ? 'Contrapropor termos' : 'Propor Parceria'}
          </h2>
          <button
            onClick={onClose}
            className="text-lg leading-none transition-colors"
            style={{ color: 'var(--color-muted)' }}
          >
            ×
          </button>
        </div>

        {/* Card do Parceiro */}
        <div
          className="rounded-sm border p-4"
          style={{
            backgroundColor: 'var(--color-dark-3)',
            borderColor: 'rgba(29,78,216,0.15)',
          }}
        >
          <div className="flex items-start justify-between mb-1">
            <span className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>
              {parceiro.full_name}
            </span>
            <span
              className="text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-sm font-semibold"
              style={{
                backgroundColor: 'rgba(29,78,216,0.12)',
                color: 'var(--color-gold)',
              }}
            >
              {selo}
            </span>
          </div>
          <p className="text-[11px] mb-2" style={{ color: 'var(--color-muted)' }}>
            CRECI {parceiro.creci || '—'} · {parceiro.deals_closed} negociações concluídas
          </p>
          <p className="text-[11px]" style={{ color: 'var(--color-muted)' }}>
            Score de compatibilidade:{' '}
            <span style={{ color: 'var(--color-gold)' }}>{match.score}%</span>
            {' · '}
            {titulo}
          </p>
        </div>

        {contra && (
          <p className="text-[12px]" style={{ color: 'var(--color-muted)' }}>
            {rotuloRodada(rodadaNova)}.{' '}
            {rodadaNova >= 2
              ? 'É a última: depois dela o parceiro só pode aceitar ou recusar.'
              : 'O parceiro poderá aceitar, recusar ou fazer uma última contraproposta.'}
          </p>
        )}

        {/* Formulário */}
        <div className="flex flex-col gap-4">
          <div>
            <label className="block text-[11px] font-medium mb-1.5" style={{ color: 'var(--color-muted)' }}>
              Divisão de Comissão (Proponente: {nomeProponente} / Receptor: {receptorNome})
            </label>
            <select
              value={comissao}
              onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setComissao(e.target.value)}
              className="w-full rounded-sm border px-3 py-2 text-sm outline-none transition-colors"
              style={{
                backgroundColor: 'var(--color-dark-3)',
                borderColor: 'var(--color-dark-4)',
                color: 'var(--color-text)',
              }}
            >
              {DIVISOES.map((v) => {
                const [p, r] = v.split('/')
                return <option key={v} value={v}>{v} — {p}% {nomeProponente} · {r}% {receptorNome}</option>
              })}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium mb-1.5" style={{ color: 'var(--color-muted)' }}>
              Responsável pelo Atendimento
            </label>
            <select
              value={responsavel}
              onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setResponsavel(e.target.value)}
              className="w-full rounded-sm border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: 'var(--color-dark-3)',
                borderColor: 'var(--color-dark-4)',
                color: 'var(--color-text)',
              }}
            >
              <option value="Proponente">Proponente ({nomeProponente})</option>
              <option value="Receptor">Receptor ({receptorNome})</option>
              <option value="Ambos">Ambos</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium mb-1.5" style={{ color: 'var(--color-muted)' }}>
              Prazo de Validade
            </label>
            <select
              value={prazo}
              onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setPrazo(e.target.value)}
              className="w-full rounded-sm border px-3 py-2 text-sm outline-none"
              style={{
                backgroundColor: 'var(--color-dark-3)',
                borderColor: 'var(--color-dark-4)',
                color: 'var(--color-text)',
              }}
            >
              {PRAZOS.map((d) => <option key={d} value={String(d)}>{d} dias</option>)}
            </select>
          </div>

          <div>
            <p className="block text-[11px] font-medium mb-1.5" style={{ color: 'var(--color-muted)' }}>
              Combinados (opcional)
            </p>
            <div className="flex flex-col gap-2">
              <Escolhas rotulo="Combinados da parceria" multipla opcoes={COMBINADOS_PARCERIA} marcadas={combinados} onChange={setCombinados} />
              <DetalheOpcional valor={obs} onChange={setObs} rotulo="Outro combinado (opcional)" max={200} />
            </div>
          </div>
        </div>

        {/* Nota Certisign */}
        <p
          className="text-[11px] rounded-sm border px-3 py-2.5 leading-relaxed"
          style={{
            color: 'var(--color-gold)',
            backgroundColor: 'rgba(29,78,216,0.06)',
            borderColor: 'rgba(29,78,216,0.15)',
          }}
        >
          Após aceite mútuo: A Certisign enviará o contrato para assinatura digital de ambos. Os dados completos do imóvel e do cliente só serão liberados após as duas assinaturas.
        </p>

        {error && (
          <p className="text-xs" style={{ color: 'var(--color-red)' }}>{error}</p>
        )}

        {/* Footer */}
        <div className="flex items-center gap-3 justify-end pt-2">
          <button
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-sm rounded-sm border transition-colors"
            style={{
              borderColor: 'var(--color-dark-4)',
              color: 'var(--color-muted)',
            }}
          >
            Cancelar
          </button>
          <button
            onClick={handleEnviar}
            disabled={loading}
            className="px-5 py-2 text-sm rounded-sm font-medium transition-colors"
            style={{
              backgroundColor: loading ? 'rgba(29,78,216,0.5)' : 'var(--color-gold)',
              color: 'var(--color-dark)',
            }}
          >
            {loading ? 'Enviando...' : contra ? 'Enviar contraproposta' : 'Enviar Proposta'}
          </button>
        </div>
      </div>
    </div>
  )
}
