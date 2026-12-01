// Score BID do proprio corretor (PRD 6): Score = A*0,50 + V*0,25 + Q*0,25
interface DadosScore {
  score?: number | null
  score_a?: number | null
  score_v?: number | null
  score_q?: number | null
  strikes?: number | null
  leads_bloqueados_ate?: string | null
  score_calculado_em?: string | null
}

const COMPONENTES = [
  { k: 'score_a', nome: 'Aproveitamento', peso: '50%', dica: 'Negócios fechados ÷ matches aceitos (conta a partir de 5 matches).' },
  { k: 'score_v', nome: 'Volume', peso: '25%', dica: 'Imóveis e pedidos ativos + leads da sua página, comparado ao maior da cidade.' },
  { k: 'score_q', nome: 'Qualidade', peso: '25%', dica: 'Nota de 1 a 5 dos seus clientes após o fechamento.' },
] as const

export default function ScoreBID({ dados }: { dados: DadosScore }) {
  const score = Math.round(Number(dados.score ?? 50))
  const bloqueado = !!dados.leads_bloqueados_ate && new Date(dados.leads_bloqueados_ate) > new Date()
  const strikes = dados.strikes || 0

  return (
    <section aria-label="Score BID" style={{ backgroundColor: '#181819', border: '1px solid rgba(201,168,76,0.1)', borderRadius: 2, padding: '20px 24px', display: 'grid', gridTemplateColumns: 'minmax(140px, auto) 1fr', gap: 24, alignItems: 'center' }}>
      <div>
        <p style={{ fontSize: 11, letterSpacing: '0.08em', color: '#9B9690', textTransform: 'uppercase', margin: 0 }}>Seu Score BID</p>
        <p style={{ fontFamily: 'var(--font-serif, serif)', fontSize: 44, fontWeight: 700, color: bloqueado ? '#E05C5C' : '#C9A84C', margin: '4px 0 0', lineHeight: 1 }}>{score}</p>
        <p style={{ fontSize: 11, color: '#9B9690', margin: '6px 0 0' }}>
          {dados.score_calculado_em ? `atualizado em ${new Date(dados.score_calculado_em).toLocaleDateString('pt-BR')}` : 'calculado diariamente'}
        </p>
      </div>
      <div style={{ display: 'grid', gap: 10 }}>
        {COMPONENTES.map((c) => {
          const v = Math.round(Number(dados[c.k] ?? 50))
          return (
            <div key={c.k} title={c.dica}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#F0EDE6' }}>
                <span>{c.nome} <span style={{ color: '#9B9690' }}>· peso {c.peso}</span></span>
                <span>{v}</span>
              </div>
              <div aria-hidden style={{ height: 6, background: '#232324', borderRadius: 2, marginTop: 4 }}>
                <div style={{ width: `${v}%`, height: '100%', background: '#C9A84C', borderRadius: 2 }} />
              </div>
            </div>
          )
        })}
        {(strikes > 0 || bloqueado) && (
          <p role="alert" style={{ fontSize: 12, color: '#E05C5C', margin: 0 }}>
            {bloqueado
              ? `Leads orgânicos suspensos até ${new Date(dados.leads_bloqueados_ate!).toLocaleDateString('pt-BR')} (2ª falha).`
              : '1 falha registrada: score reduzido em 30%. Mantenha o inventário atualizado — uma nova falha suspende os leads por 30 dias.'}
          </p>
        )}
      </div>
    </section>
  )
}
