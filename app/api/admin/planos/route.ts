import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { verifyAdminToken } from '@/lib/admin-session'
import { clienteAdmin } from '@/shared/supabase/admin'
import { CAMPOS_LIMITE, lerLimite } from '@/modules/core/planos/regras/limite-plano'

export const dynamic = 'force-dynamic'

function adminSupabase() {
  return clienteAdmin()
}

async function autenticar() {
  const cookieStore = await cookies()
  const token = cookieStore.get('admin_token')?.value
  if (!token) return null
  try { return await verifyAdminToken(token) } catch { return null }
}

// GET — listar planos
export async function GET() {
  const session = await autenticar()
  if (!session) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const supabase = adminSupabase()
  const { data, error } = await supabase.from('planos').select('*').order('ordem')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ planos: data })
}

// POST — criar plano
export async function POST(req: NextRequest) {
  const session = await autenticar()
  if (!session) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const body = await req.json()
  const { id, nome, valor, cor, ordem } = body

  if (!id || !nome) {
    return NextResponse.json({ error: 'ID e nome são obrigatórios.' }, { status: 400 })
  }
  if (!/^[a-z0-9_-]+$/.test(id)) {
    return NextResponse.json({ error: 'ID deve conter apenas letras minúsculas, números, - ou _.' }, { status: 400 })
  }

  // Limites do plano (0017/0018): inteiro >= -1; -1 = sem limite
  const limites: Record<string, number> = {}
  for (const c of CAMPOS_LIMITE) {
    if (body[c] === undefined) continue
    const n = lerLimite(body[c])
    if (n === null) return NextResponse.json({ error: `Limite inválido em ${c}: use um número inteiro (-1 = ilimitado).` }, { status: 400 })
    limites[c] = n
  }

  const supabase = adminSupabase()
  const { data, error } = await supabase
    .from('planos')
    .insert({
      id,
      nome,
      valor: Number(valor) || 0,
      cor: cor || '#9B9690',
      limite_imoveis: limites.limite_imoveis ?? 5,
      limite_solicitacoes: limites.limite_solicitacoes ?? 10,
      limite_leads_por_imovel: limites.limite_leads_por_imovel ?? -1,
      limite_parcerias_por_lead: limites.limite_parcerias_por_lead ?? -1,
      ordem: Number(ordem ?? 0),
    })
    .select()
    .single()

  if (error) {
    if (error.code === '23505') return NextResponse.json({ error: 'Já existe um plano com esse ID.' }, { status: 409 })
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  await supabase.from('audit_log').insert({ action: 'plano_criado', entity_type: 'plano', entity_id: id, performed_by: session.id, details: body })

  return NextResponse.json({ plano: data }, { status: 201 })
}
