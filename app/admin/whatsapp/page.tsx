import { redirect } from 'next/navigation'
import { sessaoAdmin } from '@/lib/admin-auth'
import WhatsAppAdminClient from './WhatsAppAdminClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'WhatsApp — Admin BID' }

export default async function WhatsAppAdminPage() {
  if (!(await sessaoAdmin())) redirect('/admin/login')
  return <WhatsAppAdminClient />
}
