'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Badge, Botao, Card, EstadoVazio } from '@/components/bid/ui'
import { ToastContainer, useToastSimples } from '@/components/ui/ToastSimples'

export interface ItemRevisao {
  id: string
  motivo: string
  created_at: string
  candidatos: { id: string; nome?: string | null; telefone?: string | null }[]
  pessoa: { id: string; nome: string; telefone: string | null; email: string | null } | null
}

const MOTIVOS: Record<string, string> = {
  mesmo_telefone_outro_nome: 'Mesmo telefone, nome diferente',
  nome_curto_parecido: 'Nome curto parecido',
}

export default function RevisaoContatos({ itens }: { itens: ItemRevisao[] }) {
  const router = useRouter()
  const [toasts, addToast, removerToast] = useToastSimples()
  const [ocupado, setOcupado] = useState<string | null>(null)

  async function resolver(item: ItemRevisao, decisao: 'mesma_pessoa' | 'pessoas_diferentes', pessoaId?: string) {
    setOcupado(item.id)
    const res = await fetch(`/api/pessoas/revisao/${item.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decisao, pessoa_id: pessoaId }),
    })
    setOcupado(null)
    if (!res.ok) {
      const j = await res.json().catch(() => ({}))
      addToast('erro', 'Não foi possível salvar', j.error)
      return
    }
    addToast('sucesso', decisao === 'mesma_pessoa' ? 'Contatos unidos' : 'Mantidos como pessoas diferentes')
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6 lg:p-8">
      <ToastContainer toasts={toasts} onRemover={removerToast} />
      <p className="text-[14px] text-[var(--bid-muted)]">
        O BID encontrou contatos parecidos e não quis juntar sozinho. Diga se é a mesma pessoa.
      </p>
      {itens.length === 0 && (
        <EstadoVazio titulo="Nada para revisar" descricao="Quando houver contatos parecidos, eles aparecem aqui." />
      )}
      {itens.map((item) => (
        <Card key={item.id} className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tom="aviso">{MOTIVOS[item.motivo] ?? item.motivo}</Badge>
            <span className="text-[12px] text-[var(--bid-muted)]">
              {new Date(item.created_at).toLocaleDateString('pt-BR')}
            </span>
          </div>
          <div className="mt-3">
            <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--bid-muted)]">Contato novo</p>
            <p className="text-[15px] font-semibold text-[var(--bid-text)]">{item.pessoa?.nome ?? '—'}</p>
            <p className="text-[13px] text-[var(--bid-muted)]">
              {[item.pessoa?.telefone, item.pessoa?.email].filter(Boolean).join(' · ') || 'Sem telefone ou e-mail'}
            </p>
          </div>
          <p className="mt-4 text-[12px] font-semibold uppercase tracking-wide text-[var(--bid-muted)]">É a mesma pessoa que…</p>
          <ul className="mt-2 flex flex-col gap-2">
            {item.candidatos.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--bid-border)] px-3 py-2">
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-[var(--bid-text)]">{c.nome || 'Sem nome'}</p>
                  {c.telefone && <p className="text-[13px] text-[var(--bid-muted)]">{c.telefone}</p>}
                </div>
                <Botao tamanho="sm" variante="secundario" disabled={ocupado === item.id || !item.pessoa}
                  onClick={() => resolver(item, 'mesma_pessoa', c.id)}>
                  Sim, é a mesma
                </Botao>
              </li>
            ))}
          </ul>
          <div className="mt-3">
            <Botao tamanho="sm" variante="fantasma" disabled={ocupado === item.id}
              onClick={() => resolver(item, 'pessoas_diferentes')}>
              Não, são pessoas diferentes
            </Botao>
          </div>
        </Card>
      ))}
    </div>
  )
}
