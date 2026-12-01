import { redirect } from 'next/navigation'
import { sessaoAdmin } from '@/lib/admin-auth'
import DistribuicaoClient from './DistribuicaoClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Distribuição e Score — Admin BID' }

export default async function DistribuicaoPage() {
  if (!(await sessaoAdmin())) redirect('/admin/login')
  return <DistribuicaoClient />
}
