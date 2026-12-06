'use client'

import { useState } from 'react'
import PropostasNegocio from '@/components/crm/PropostasNegocio'
import PerdaReativacao from '@/components/crm/PerdaReativacao'
import PainelDetalhe, { DadosPainel, SecaoPainel } from './PainelDetalhe'
import LinhaDoTempo from './LinhaDoTempo'
import VisitasDoNegocio from './VisitasDoNegocio'
import AssistenteLead from '@/modules/intelligence/componentes/AssistenteLead'
import { COLUNAS_LEAD, formatarMoeda, type ColunaLead, type Lead } from './tipos'

interface Props {
  lead: Lead
  onClose: () => void
  onMover: (col: ColunaLead) => void
  /** Depois de marcar como perdido ou reativar */
  onAlterado: (mensagem: string) => void
}

/** Painel de detalhe do lead: dados, imoveis, historico, visitas, propostas e acoes. */
export default function DetalheLead({ lead, onClose, onMover, onAlterado }: Props) {
  const [versao, setVersao] = useState(0)
  const perdido = lead.status === 'perdida'
  const colunaAtual = (lead.kanban_coluna || 'novo') as ColunaLead
  const col = COLUNAS_LEAD.find((c) => c.key === colunaAtual)
  const faixa = [formatarMoeda(lead.valor_min), formatarMoeda(lead.valor_max)].filter(Boolean).join(' – ')
  const telefone = lead.cliente_phone?.replace(/\D/g, '')

  return (
    <PainelDetalhe
      sobretitulo={perdido ? <span className="text-amber-800">Perdido</span> : <span style={{ color: col?.cor }}>{col?.label}</span>}
      titulo={lead.cliente_nome}
      subtitulo={[lead.tipo_negocio, lead.tipo_imovel, lead.cidade].filter(Boolean).join(' · ')}
      onClose={onClose}
    >
      <DadosPainel itens={[
        ['Bairro', lead.bairro_desejado || 'Indiferente'],
        ['Valor', faixa || '—'],
        ['WhatsApp', lead.cliente_phone || '—'],
        ['E-mail', lead.cliente_email || '—'],
      ]} />

      {/* Acoes rapidas */}
      {telefone && (
          <a
            href={`https://wa.me/55${telefone}?text=${encodeURIComponent(`Olá ${lead.cliente_nome.split(' ')[0]}! Vi seu interesse e gostaria de te ajudar.`)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[40px] items-center self-start rounded-md border border-green-300 bg-green-50 px-4 text-[13px] font-semibold text-green-800"
          >
            Abrir WhatsApp
          </a>
      )}
      <AssistenteLead key={lead.id} solicitacaoId={lead.id} telefone={lead.cliente_phone} />
      <PerdaReativacao lead={lead} onAlterado={onAlterado} />

      {!perdido && (
        <SecaoPainel titulo="Mover para">
          <div className="flex flex-wrap gap-2">
            {COLUNAS_LEAD.filter((c) => c.key !== colunaAtual).map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => onMover(c.key)}
                className="min-h-[36px] rounded-md border px-3 text-[13px]"
                style={{ borderColor: `${c.cor}55`, color: c.cor }}
              >
                {c.label}
              </button>
            ))}
          </div>
        </SecaoPainel>
      )}

      <VisitasDoNegocio solicitacaoId={lead.id} podeAgendar={!perdido} onAlterado={() => setVersao((n) => n + 1)} />
      <PropostasNegocio solicitacaoId={lead.id} />
      <LinhaDoTempo solicitacaoId={lead.id} versao={versao} />
    </PainelDetalhe>
  )
}
