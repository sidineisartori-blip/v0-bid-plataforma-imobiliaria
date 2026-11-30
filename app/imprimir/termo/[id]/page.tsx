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
          </>
        ) : (
          <p>Este termo ainda não foi gerado. Ele é criado automaticamente quando os dois corretores aceitam o match.</p>
        )}
      </article>
      <PrintButton />
    </main>
  )
}
