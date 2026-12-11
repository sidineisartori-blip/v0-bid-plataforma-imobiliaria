import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { createAdminToken } from '@/lib/admin-session'
import { clienteAdmin } from '@/shared/supabase/admin'
import {
  ACAO_FALHA_LOGIN,
  ADMIN_LOGIN_JANELA_MIN,
  inicioDaJanela,
  ipDaRequisicao,
  loginBloqueado,
} from '@/lib/admin-tentativas'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const { email, senha } = await request.json()

    if (!email || !senha) {
      return NextResponse.json({ error: 'Email e senha sao obrigatorios.' }, { status: 400 })
    }

    // Usa service_role para ignorar RLS
    const supabase = clienteAdmin()
    const emailNorm = String(email).toLowerCase().trim()
    const ip = ipDaRequisicao(request.headers.get('x-forwarded-for'))

    // Limite de tentativas: 5 falhas em 15 min pelo mesmo e-mail ou IP
    const desde = inicioDaJanela()
    const contar = (campo: 'email' | 'ip', valor: string) =>
      supabase
        .from('audit_log')
        .select('id', { count: 'exact', head: true })
        .eq('action', ACAO_FALHA_LOGIN)
        .gte('created_at', desde)
        .eq(`details->>${campo}`, valor)
    const [porEmail, porIp] = await Promise.all([contar('email', emailNorm), ip ? contar('ip', ip) : Promise.resolve({ count: 0 })])
    if (loginBloqueado(porEmail.count ?? 0, porIp.count ?? 0)) {
      return NextResponse.json(
        { error: `Muitas tentativas. Aguarde ${ADMIN_LOGIN_JANELA_MIN} minutos e tente de novo.` },
        { status: 429 },
      )
    }
    const falhou = async () => {
      await supabase.from('audit_log').insert({
        action: ACAO_FALHA_LOGIN,
        entity_type: 'admin_users',
        details: { email: emailNorm, ip },
      })
      return NextResponse.json({ error: 'Credenciais invalidas.' }, { status: 401 })
    }

    const { data: adminUser, error } = await supabase
      .from('admin_users')
      .select('id, email, password_hash, role, is_active, full_name')
      .eq('email', emailNorm)
      .single()

    if (error || !adminUser) return falhou()

    // Compara a senha com o hash armazenado usando bcrypt
    const senhaValida = await bcrypt.compare(senha, adminUser.password_hash)
    if (!senhaValida) return falhou()

    // Só depois da senha certa, para não revelar quais e-mails existem
    if (!adminUser.is_active) {
      return NextResponse.json({ error: 'Esta conta foi desativada.' }, { status: 401 })
    }

    // Atualiza ultimo login
    await supabase
      .from('admin_users')
      .update({ last_login: new Date().toISOString() })
      .eq('id', adminUser.id)

    // Gera token JWT e retorna como cookie httpOnly
    const token = await createAdminToken({
      id: adminUser.id,
      email: adminUser.email,
      role: adminUser.role,
      full_name: adminUser.full_name,
    })

    const response = NextResponse.json({ ok: true })
    response.cookies.set('admin_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 8, // 8 horas
      path: '/',
    })

    return response
  } catch {
    return NextResponse.json({ error: 'Erro interno. Tente novamente.' }, { status: 500 })
  }
}
