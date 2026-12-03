'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Badge, Botao, Card, EstadoVazio } from '@/components/bid/ui'
import { ToastContainer, useToastSimples } from '@/components/ui/ToastSimples'
import {
  MOTIVOS_REVISAO, MOTIVO_DADOS_DIVERGENTES, lerDadosNovos, lerRegistro, type Decisao, type DadosContato,
} from '@/modules/core/pessoas/regras/revisao'

export interface ItemRevisao {
  id: string
  motivo: string
  created_at: string
  candidatos: { id: string; nome?: string | null; telefone?: string | null }[]
  dados_novos?: unknown
  registro?: unknown
  pessoa: { id: string; nome: string; telefone: string | null; email: string | null; documento?: string | null } | null
}

const MENSAGEM_SUCESSO: Record<Decisao, string> = {
  mesma_pessoa: 'Contatos unidos',
  pessoas_diferentes: 'Mantidos como pessoas diferentes',
  atualizado: 'Contato atualizado com os dados novos',
  mantido: 'Contato mantido como estava',
  separado: 'Criado um contato próprio para o registro',
}

const CAMPOS_CONTATO: { chave: keyof DadosContato; rotulo: string }[] = [
  { chave: 'nome', rotulo: 'Nome' },
  { chave: 'telefone', rotulo: 'Telefone' },
  { chave: 'email', rotulo: 'E-mail' },
  { chave: 'documento', rotulo: 'CPF/CNPJ' },
]

export default function RevisaoContatos({ itens }: { itens: ItemRevisao[] }) {
  const router = useRouter()
  const [toasts, addToast, removerToast] = useToastSimples()
  const [ocupado, setOcupado] = useState<string | null>(null)

  async function resolver(item: ItemRevisao, decisao: Decisao, pessoaId?: string) {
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
    addToast('sucesso', MENSAGEM_SUCESSO[decisao])
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6 lg:p-8">
      <ToastContainer toasts={toasts} onRemover={removerToast} />
      <p className="text-[14px] text-[var(--bid-muted)]">
        O BID encontrou contatos parecidos, ou dados de contato que mudaram num pedido ou imóvel de um cliente que aparece em outros registros, e não quis decidir sozinho.
      </p>
      {itens.length === 0 && (
        <EstadoVazio titulo="Nada para revisar" descricao="Quando houver contatos parecidos ou dados divergentes, eles aparecem aqui." />
      )}
      {itens.map((item) => item.motivo === MOTIVO_DADOS_DIVERGENTES ? (
        <CardDivergente key={item.id} item={item} ocupado={ocupado === item.id} onResolver={resolver} />
      ) : (
        <Card key={item.id} className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tom="aviso">{MOTIVOS_REVISAO[item.motivo] ?? item.motivo}</Badge>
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

/** Item "dados divergentes": compara o contato atual com o que foi digitado no pedido/imovel. */
function CardDivergente({ item, ocupado, onResolver }: {
  item: ItemRevisao
  ocupado: boolean
  onResolver: (item: ItemRevisao, decisao: Decisao) => void
}) {
  const novos = lerDadosNovos(item.dados_novos)
  const registro = lerRegistro(item.registro)
  const origem = registro?.tabela === 'imoveis' ? 'imóvel' : 'pedido'
  const atual: DadosContato = {
    nome: item.pessoa?.nome ?? undefined,
    telefone: item.pessoa?.telefone ?? undefined,
    email: item.pessoa?.email ?? undefined,
    documento: item.pessoa?.documento ?? undefined,
  }
  const linhas = CAMPOS_CONTATO.filter((c) => novos[c.chave] && novos[c.chave] !== atual[c.chave])

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tom="aviso">{MOTIVOS_REVISAO[item.motivo]}</Badge>
        <span className="text-[12px] text-[var(--bid-muted)]">
          {new Date(item.created_at).toLocaleDateString('pt-BR')}
        </span>
      </div>
      <p className="mt-3 text-[14px] text-[var(--bid-text)]">
        Os dados do cliente mudaram num <strong>{origem}</strong>, mas o contato <strong>{item.pessoa?.nome ?? '—'}</strong> também
        está em outros registros. O contato não foi alterado.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-left text-[12px] uppercase tracking-wide text-[var(--bid-muted)]">
              <th className="py-1 pr-3 font-semibold">Campo</th>
              <th className="py-1 pr-3 font-semibold">No contato</th>
              <th className="py-1 font-semibold">No {origem}</th>
            </tr>
          </thead>
          <tbody>
            {(linhas.length ? linhas : CAMPOS_CONTATO.filter((c) => novos[c.chave])).map((c) => (
              <tr key={c.chave} className="border-t border-[var(--bid-border)]">
                <td className="py-1.5 pr-3 text-[var(--bid-muted)]">{c.rotulo}</td>
                <td className="py-1.5 pr-3 text-[var(--bid-text)]">{atual[c.chave] || '—'}</td>
                <td className="py-1.5 font-medium text-[var(--bid-text)]">{novos[c.chave]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Botao tamanho="sm" disabled={ocupado || !item.pessoa} onClick={() => onResolver(item, 'atualizado')}>
          Atualizar o contato
        </Botao>
        <Botao tamanho="sm" variante="secundario" disabled={ocupado || !item.pessoa || !registro}
          onClick={() => onResolver(item, 'separado')}>
          É outra pessoa
        </Botao>
        <Botao tamanho="sm" variante="fantasma" disabled={ocupado} onClick={() => onResolver(item, 'mantido')}>
          Manter como está
        </Botao>
      </div>
    </Card>
  )
}
