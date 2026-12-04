'use client'

import PainelAceites from '@/components/aceites/PainelAceites'
import { cliqueFora } from '@/components/ui/clique-fora'

/**
 * Aceite eletronico do contrato (0027): cliente e proprietario recebem o link
 * pelo WhatsApp e aceitam conferindo o nome. Mudou o contrato depois? O link
 * antigo deixa de valer e a tela pede para enviar de novo.
 */
export default function ModalAceiteContrato({ contratoId, cliente, onClose }: { contratoId: string; cliente: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" {...cliqueFora(onClose)}>
      <div role="dialog" aria-modal="true" aria-labelledby="aceite-contrato-titulo" className="w-full max-w-[520px] rounded-xl bg-white p-5 shadow-xl">
        <div className="mb-1 flex items-start justify-between gap-3">
          <h2 id="aceite-contrato-titulo" className="text-[17px] font-bold text-[var(--bid-text)]">Aceite do contrato</h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="min-h-[32px] px-2 text-[18px] text-[var(--bid-muted)]">×</button>
        </div>
        <p className="mb-4 text-[13px] text-[var(--bid-muted)]">
          {cliente}: envie o link pelo WhatsApp. A pessoa lê o resumo do contrato, digita o nome e aceita. Ficam registrados data, hora, IP e a impressão digital do texto.
        </p>
        <PainelAceites documentoTipo="contrato" documentoId={contratoId} />
      </div>
    </div>
  )
}
