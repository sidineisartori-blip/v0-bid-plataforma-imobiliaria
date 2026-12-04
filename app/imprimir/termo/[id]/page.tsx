import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import { PrintButton } from '../../vistoria/[id]/PrintClient'
import { clienteAdmin } from '@/lib/supabase/rota'
import { salvarTermoParceria } from '@/lib/termo-db'

export const dynamic = 'force-dynamic'

// Termo de parceria (PRD 7.1). O RLS de parcerias so devolve a linha aos
// dois corretores participantes.
export default async function TermoParceriaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: parceria } = await supabase
    .from('parcerias')
    .select('id, termo_texto, term_hash, term_generated_at, corretor_proponente_id, corretor_receptor_id')
    .eq('id', id)
    .maybeSingle()

  if (!parceria) notFound()

  // Parcerias anteriores ao termo automatico: gera agora (o RLS acima ja
  // garantiu que o usuario e um dos dois corretores)
  if (!parceria.termo_texto) {
    const admin = clienteAdmin()
    await salvarTermoParceria(admin, parceria.id)
    const { data: atual } = await admin.from('parcerias').select('termo_texto, term_hash').eq('id', parceria.id).single()
    if (atual) Object.assign(parceria, atual)
  }

  // Aceites eletronicos do termo (0027): a RLS de aceites so mostra aos dois corretores
  const { data: aceites } = await supabase.from('aceites')
    .select('parte, nome_conferido, aceito_em, ip, hash_aceite, hash_documento')
    .eq('documento_tipo', 'termo_parceria').eq('documento_id', parceria.id).not('aceito_em', 'is', null)
    .order('aceito_em')

  return (
    <main style={{ background: '#fff', color: '#111', minHeight: '100vh', padding: '48px 16px' }}>
      <style>{`@media print { .no-print { display: none !important } main { padding: 0 !important } }`}</style>
      <article style={{ maxWidth: 760, margin: '0 auto', fontFamily: 'Georgia, serif', fontSize: 14, lineHeight: 1.65 }}>
        {parceria.termo_texto ? (
          <>
            <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', margin: 0 }}>{parceria.termo_texto}</pre>
            <p style={{ marginTop: 32, paddingTop: 12, borderTop: '1px solid #ddd', fontSize: 11, color: '#666', wordBreak: 'break-all' }}>
              Integridade do documento (SHA-256): {parceria.term_hash}
            </p>
            <section style={{ marginTop: 24 }}>
              <h2 style={{ fontSize: 14, margin: '0 0 8px' }}>Aceites eletrônicos</h2>
              {aceites?.length ? aceites.map((a) => (
                <p key={a.parte} style={{ fontSize: 12, margin: '0 0 8px', wordBreak: 'break-all' }}>
                  {a.parte === 'proponente' ? 'Corretor proponente' : 'Corretor receptor'}: {a.nome_conferido}, em{' '}
                  {new Date(a.aceito_em as string).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}{a.ip ? `, IP ${a.ip}` : ''}.
                  {a.hash_documento !== parceria.term_hash ? ' (aceite de outra versão do termo)' : ''}
                  <br /><span style={{ color: '#666' }}>Registro (SHA-256): {a.hash_aceite}</span>
                </p>
              )) : (
                <p style={{ fontSize: 12, color: '#666', margin: 0 }}>Ainda sem aceite eletrônico. No painel da negociação, cada corretor aceita pelo link (o do parceiro vai pelo WhatsApp).</p>
              )}
            </section>
          </>
        ) : (
          <p>Este termo ainda não foi gerado. Ele é criado automaticamente quando os dois corretores aceitam o match.</p>
        )}
      </article>
      <PrintButton />
    </main>
  )
}
