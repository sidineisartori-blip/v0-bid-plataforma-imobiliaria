import { redirect } from 'next/navigation'
import { sessaoAdmin } from '@/lib/admin-auth'
import EventosAdminClient from './EventosAdminClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Eventos — Admin BID' }

export default async function EventosAdminPage() {
  if (!(await sessaoAdmin())) redirect('/admin/login')
  return <EventosAdminClient />
}
