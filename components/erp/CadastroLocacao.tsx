'use client'

/**
 * Campos de cadastro do contrato de locação (0044). Só cadastro: não mexe em cobrança nem repasse.
 * Escolhas prontas sempre que possível; texto livre só onde não há como padronizar (nomes, códigos).
 */
import { Escolhas } from '@/components/ui/Escolhas'
import {
  FINALIDADES, ISENCOES_MULTA, MAX_PESSOAS_EXTRA, PIX_TIPOS, SEGURO_RESPONSAVEIS,
  garantiaComFiador, garantiaComSeguradora, pessoaVazia, rotuloDe, valorDe,
  type CadastroLocacao, type PessoaExtra,
} from '@/modules/financeiro/regras/contrato-cadastro'

const INPUT: React.CSSProperties = {
  background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: 8, minHeight: 44, padding: '10px 12px',
  fontSize: 15, color: '#0F172A', width: '100%', outline: 'none',
}
const LABEL: React.CSSProperties = { display: 'block', fontSize: 13, fontWeight: 500, color: '#334155', marginBottom: 6 }
const LINK: React.CSSProperties = { background: 'none', border: 'none', color: '#1D4ED8', fontSize: 13, fontWeight: 600, cursor: 'pointer', padding: 0 }
const GRADE = (n: number): React.CSSProperties => ({ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${n}px, 1fr))`, gap: 12 })

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><label style={LABEL}>{label}</label>{children}</div>
}

type Props = { valor: CadastroLocacao; onChange: (v: CadastroLocacao) => void }

export function EscolhaFinalidade({ valor, onChange }: Props) {
  return (
    <Campo label="Finalidade">
      <Escolhas rotulo="Finalidade" opcoes={FINALIDADES.map((o) => o.rotulo)}
        marcadas={[rotuloDe(FINALIDADES, valor.finalidade) ?? '']}
        onChange={(m) => onChange({ ...valor, finalidade: valorDe(FINALIDADES, m[0]) })} />
    </Campo>
  )
}

function ListaPessoas({ titulo, singular, lista, onChange }: {
  titulo: string; singular: string; lista: PessoaExtra[]; onChange: (l: PessoaExtra[]) => void
}) {
  const alterar = (i: number, campo: keyof PessoaExtra, v: string) => onChange(lista.map((p, j) => (j === i ? { ...p, [campo]: v } : p)))
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <span style={LABEL}>{titulo}</span>
      {lista.map((p, i) => (
        <div key={i} style={{ ...GRADE(150), alignItems: 'end' }}>
          <input value={p.nome} onChange={(e) => alterar(i, 'nome', e.target.value)} style={INPUT} placeholder={`Nome do ${singular}`} aria-label={`Nome do ${singular} ${i + 1}`} maxLength={120} />
          <input value={p.documento} onChange={(e) => alterar(i, 'documento', e.target.value)} style={INPUT} placeholder="CPF" aria-label={`CPF do ${singular} ${i + 1}`} maxLength={20} />
          <div style={{ display: 'flex', gap: 8 }}>
            <input value={p.whatsapp} onChange={(e) => alterar(i, 'whatsapp', e.target.value)} style={INPUT} placeholder="WhatsApp" aria-label={`WhatsApp do ${singular} ${i + 1}`} maxLength={20} />
            <button type="button" onClick={() => onChange(lista.filter((_, j) => j !== i))} style={{ ...LINK, color: '#B91C1C' }} aria-label={`Remover ${singular} ${i + 1}`}>Remover</button>
          </div>
        </div>
      ))}
      {lista.length < MAX_PESSOAS_EXTRA && (
        <button type="button" onClick={() => onChange([...lista, pessoaVazia()])} style={{ ...LINK, alignSelf: 'flex-start' }}>
          + Adicionar {singular}
        </button>
      )}
    </div>
  )
}

/** Detalhe da garantia, fiadores, co-locatários, seguro incêndio e multa por saída antecipada. */
export function BlocoGarantiaSeguro({ valor, onChange, garantia }: Props & { garantia: string }) {
  const comFiador = garantiaComFiador(garantia)
  const comSeguro = valor.seguro_responsavel != null && valor.seguro_responsavel !== 'sem_seguro'
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {garantia && comFiador && (
        <ListaPessoas titulo="Fiadores" singular="fiador" lista={valor.fiadores} onChange={(l) => onChange({ ...valor, fiadores: l })} />
      )}
      {garantia && !comFiador && (
        <div style={GRADE(150)}>
          <Campo label="Valor da garantia (R$)">
            <input inputMode="decimal" value={valor.garantia_valor} onChange={(e) => onChange({ ...valor, garantia_valor: e.target.value })} style={INPUT} placeholder="0,00" />
          </Campo>
          <Campo label="Garantia vale até">
            <input type="date" value={valor.garantia_fim} onChange={(e) => onChange({ ...valor, garantia_fim: e.target.value })} style={INPUT} />
          </Campo>
          {garantiaComSeguradora(garantia) && (
            <Campo label="Seguradora">
              <input value={valor.garantia_seguradora} onChange={(e) => onChange({ ...valor, garantia_seguradora: e.target.value })} style={INPUT} maxLength={120} />
            </Campo>
          )}
        </div>
      )}
      <ListaPessoas titulo="Outros inquilinos no contrato (opcional)" singular="co-locatário" lista={valor.colocatarios} onChange={(l) => onChange({ ...valor, colocatarios: l })} />
      <Campo label="Seguro incêndio">
        <Escolhas rotulo="Seguro incêndio" opcoes={SEGURO_RESPONSAVEIS.map((o) => o.rotulo)}
          marcadas={[rotuloDe(SEGURO_RESPONSAVEIS, valor.seguro_responsavel) ?? '']}
          onChange={(m) => onChange({ ...valor, seguro_responsavel: valorDe(SEGURO_RESPONSAVEIS, m[0]) })} />
        {comSeguro && (
          <div style={{ ...GRADE(150), marginTop: 8 }}>
            <input value={valor.seguro_seguradora} onChange={(e) => onChange({ ...valor, seguro_seguradora: e.target.value })} style={INPUT} placeholder="Seguradora" aria-label="Seguradora do seguro incêndio" maxLength={120} />
            <input value={valor.seguro_apolice} onChange={(e) => onChange({ ...valor, seguro_apolice: e.target.value })} style={INPUT} placeholder="Nº da apólice" aria-label="Número da apólice" maxLength={60} />
            <label style={{ fontSize: 13, color: '#334155' }}>Vale até
              <input type="date" value={valor.seguro_fim} onChange={(e) => onChange({ ...valor, seguro_fim: e.target.value })} style={{ ...INPUT, marginTop: 4 }} />
            </label>
          </div>
        )}
      </Campo>
      <Campo label="Multa se o inquilino sair antes do fim">
        <Escolhas rotulo="Isenção de multa rescisória" opcoes={ISENCOES_MULTA.map((o) => o.rotulo)}
          marcadas={[rotuloDe(ISENCOES_MULTA, valor.isencao_multa) ?? '']}
          onChange={(m) => onChange({ ...valor, isencao_multa: valorDe(ISENCOES_MULTA, m[0]) })} />
      </Campo>
    </div>
  )
}

/** Para onde pagar o repasse do proprietário (PIX ou conta). */
export function BlocoRepasse({ valor, onChange }: Props) {
  const forma = valor.repasse_forma === 'pix' ? 'PIX' : valor.repasse_forma === 'conta' ? 'Conta bancária' : ''
  return (
    <Campo label="Como pagar o repasse ao proprietário">
      <Escolhas rotulo="Forma de pagamento do repasse" opcoes={['PIX', 'Conta bancária']} marcadas={[forma]}
        onChange={(m) => onChange({ ...valor, repasse_forma: m[0] === 'PIX' ? 'pix' : 'conta' })} />
      {valor.repasse_forma === 'pix' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
          <Escolhas rotulo="Tipo da chave PIX" opcoes={PIX_TIPOS.map((o) => o.rotulo)}
            marcadas={[rotuloDe(PIX_TIPOS, valor.repasse_pix_tipo) ?? '']}
            onChange={(m) => onChange({ ...valor, repasse_pix_tipo: valorDe(PIX_TIPOS, m[0]) })} />
          <input value={valor.repasse_pix_chave} onChange={(e) => onChange({ ...valor, repasse_pix_chave: e.target.value })} style={INPUT} placeholder="Chave PIX" aria-label="Chave PIX do proprietário" maxLength={120} />
        </div>
      )}
      {valor.repasse_forma === 'conta' && (
        <div style={{ ...GRADE(130), marginTop: 8 }}>
          <input value={valor.repasse_banco} onChange={(e) => onChange({ ...valor, repasse_banco: e.target.value })} style={INPUT} placeholder="Banco" aria-label="Banco" maxLength={80} />
          <input value={valor.repasse_agencia} onChange={(e) => onChange({ ...valor, repasse_agencia: e.target.value })} style={INPUT} placeholder="Agência" aria-label="Agência" maxLength={20} />
          <input value={valor.repasse_conta} onChange={(e) => onChange({ ...valor, repasse_conta: e.target.value })} style={INPUT} placeholder="Conta com dígito" aria-label="Conta" maxLength={30} />
          <input value={valor.repasse_titular} onChange={(e) => onChange({ ...valor, repasse_titular: e.target.value })} style={INPUT} placeholder="Titular (se não for o proprietário)" aria-label="Titular da conta" maxLength={120} />
        </div>
      )}
    </Campo>
  )
}

/** Códigos das contas do imóvel (para a troca de titularidade do checklist). */
export function BlocoConsumo({ valor, onChange }: Props) {
  const preenchidos = [valor.agua_codigo, valor.energia_codigo, valor.gas_codigo].filter((x) => x.trim()).length
  return (
    <details open={preenchidos > 0}>
      <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 600, color: '#1D4ED8' }}>
        Códigos das contas de água, luz e gás {preenchidos > 0 ? `(${preenchidos} preenchido${preenchidos > 1 ? 's' : ''})` : '(opcional)'}
      </summary>
      <div style={{ ...GRADE(130), marginTop: 8 }}>
        <input value={valor.agua_codigo} onChange={(e) => onChange({ ...valor, agua_codigo: e.target.value })} style={INPUT} placeholder="Água" aria-label="Código da conta de água" maxLength={40} />
        <input value={valor.energia_codigo} onChange={(e) => onChange({ ...valor, energia_codigo: e.target.value })} style={INPUT} placeholder="Energia" aria-label="Código da conta de energia" maxLength={40} />
        <input value={valor.gas_codigo} onChange={(e) => onChange({ ...valor, gas_codigo: e.target.value })} style={INPUT} placeholder="Gás" aria-label="Código da conta de gás" maxLength={40} />
      </div>
    </details>
  )
}
