import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { iaAtiva, usoDoMes } from '@/modules/intelligence/servicos/gateway'

// Fase 5 (0036): se a IA esta ligada e quanto da cota do mes ja foi usada. So leitura, sem chamar a IA.
export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 })

  const uso = await usoDoMes(supabase)
  if (!uso) return NextResponse.json({ error: 'Sem imobiliária' }, { status: 403 })
  return NextResponse.json({ ativa: iaAtiva(), ...uso })
}
