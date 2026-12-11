import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import { PrintButton } from '../../vistoria/[id]/PrintClient'

export const dynamic = 'force-dynamic'

type Doc = 'entrega' | 'devolucao' | 'etiqueta'
const ehDoc = (v: unknown): v is Doc => v === 'entrega' || v === 'devolucao' || v === 'etiqueta'

type Imovel = {
  titulo: string | null; codigo: string | null; logradouro: string | null; numero: string | null
  complemento: string | null; bairro: string | null; cidade: string | null; endereco: string | null
}

function enderecoDe(i: Imovel | null): string {
  if (!i) return '—'
  const rua = [i.logradouro, i.numero].filter(Boolean).join(', ')
  const linha = [rua || i.endereco, i.complemento, i.bairro, i.cidade].filter(Boolean).join(' · ')
  return linha || i.titulo || '—'
}

const linha = (largura = '100%') => <span style={{ display: 'inline-block', width: largura, borderBottom: '1px solid #111', height: 18 }} />

/**
 * Impressões rápidas do contrato (benchmark P3 item 11): termo de entrega de chaves,
 * termo de devolução e etiqueta do chaveiro. A RLS de contratos decide quem abre.
 * Os campos a preencher à mão (quantidade de chaves, leituras) saem em branco.
 */
export default async function ImprimirContratoPage({ params, searchParams }: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ doc?: string }>
}) {
  const { id } = await params
  const { doc: pedido } = await searchParams
  const doc: Doc = ehDoc(pedido) ? pedido : 'entrega'

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: c } = await supabase.from('contratos')
    .select('id, tipo, cliente_nome, cliente_cpf_cnpj, proprietario_nome, data_inicio, data_fim, org_id, imovel:imoveis(titulo, codigo, logradouro, numero, complemento, bairro, cidade, endereco), organizacao:organizacoes(nome)')
    .eq('id', id).maybeSingle()
  if (!c) notFound()

  const imovel = (c.imovel as unknown as Imovel | null) ?? null
  const imobiliaria = (c.organizacao as unknown as { nome?: string } | null)?.nome || 'Imobiliária'
  const endereco = enderecoDe(imovel)
  const codigo = imovel?.codigo || id.slice(0, 8).toUpperCase()
  const hoje = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })

  if (doc === 'etiqueta') {
    // 10 etiquetas por folha A4 (2 x 5) para recortar e prender no chaveiro
    return (
      <main style={{ background: '#fff', color: '#111', minHeight: '100vh', padding: 24 }}>
        <style>{`@media print { .no-print { display: none !important } main { padding: 0 !important } @page { margin: 10mm } }`}</style>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, maxWidth: 760, margin: '0 auto', fontFamily: 'Arial, sans-serif' }}>
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} style={{ border: '1px dashed #999', borderRadius: 6, padding: '10px 12px', minHeight: 92 }}>
              <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: 1 }}>{codigo}</div>
              <div style={{ fontSize: 12, marginTop: 4 }}>{endereco}</div>
              <div style={{ fontSize: 11, color: '#444', marginTop: 4 }}>{imobiliaria}{c.tipo === 'locacao' && c.cliente_nome ? ` · Inquilino: ${c.cliente_nome}` : ''}</div>
            </div>
          ))}
        </div>
        <PrintButton />
      </main>
    )
  }

  const devolucao = doc === 'devolucao'
  const titulo = devolucao ? 'Termo de devolução de chaves' : 'Termo de entrega de chaves'
  const quemEntrega = devolucao ? (c.cliente_nome || 'Locatário') : imobiliaria
  const quemRecebe = devolucao ? imobiliaria : (c.cliente_nome || 'Locatário')

  return (
    <main style={{ background: '#fff', color: '#111', minHeight: '100vh', padding: '48px 16px' }}>
      <style>{`@media print { .no-print { display: none !important } main { padding: 0 !important } }`}</style>
      <article style={{ maxWidth: 720, margin: '0 auto', fontFamily: 'Georgia, serif', fontSize: 14, lineHeight: 1.7 }}>
        <h1 style={{ fontSize: 20, textAlign: 'center', margin: '0 0 24px' }}>{titulo}</h1>
        <p><strong>Imóvel:</strong> {endereco} (código {codigo})</p>
        <p><strong>Locatário:</strong> {c.cliente_nome || '—'}{c.cliente_cpf_cnpj ? ` · CPF/CNPJ ${c.cliente_cpf_cnpj}` : ''}</p>
        {c.proprietario_nome && <p><strong>Proprietário:</strong> {c.proprietario_nome}</p>}
        <p><strong>Administradora:</strong> {imobiliaria}</p>
        <p style={{ marginTop: 20 }}>
          Nesta data, <strong>{quemEntrega}</strong> entrega a <strong>{quemRecebe}</strong> as chaves do imóvel acima,
          {devolucao
            ? ' encerrando a posse do locatário. A devolução das chaves não quita débitos nem dispensa os reparos apontados na vistoria de saída.'
            : ' dando início à posse do locatário, conforme o contrato de locação e a vistoria de entrada.'}
        </p>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 16, fontSize: 13 }}>
          <tbody>
            {['Chaves (quantidade)', 'Controles do portão', 'Tags / cartões de acesso', 'Leitura do medidor de água', 'Leitura do medidor de luz', 'Leitura do medidor de gás'].map((r) => (
              <tr key={r}><td style={{ padding: '8px 0', width: '45%' }}>{r}</td><td>{linha()}</td></tr>
            ))}
          </tbody>
        </table>
        <p style={{ marginTop: 16 }}>Observações: {linha('80%')}</p>
        <p>{linha()}</p>
        <p style={{ marginTop: 24 }}>Local e data: {linha('45%')} ({hoje})</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 32, marginTop: 56, textAlign: 'center', fontSize: 13 }}>
          <div><div style={{ borderTop: '1px solid #111', paddingTop: 6 }}>{quemEntrega}<br />entregou</div></div>
          <div><div style={{ borderTop: '1px solid #111', paddingTop: 6 }}>{quemRecebe}<br />recebeu</div></div>
        </div>
      </article>
      <PrintButton />
    </main>
  )
}
