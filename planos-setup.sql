-- ─────────────────────────────────────────────────────────────────────────────
-- Tabela planos — CRUD de planos no painel admin (Gerenciar Planos / Financeiro)
-- Executado no Supabase em 2026-12-02 (a tabela nao existia: /api/admin/planos
-- dava 500). Re-executavel.
--
-- Valores = os cobrados no checkout do Mercado Pago (app/api/plano/assinar) e
-- exibidos em /plano: Free 0, Pro 97, Premium 197, Imobiliaria 497.
-- Limites = os divulgados em /plano (-1 = ilimitado).
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.planos (
  id                   text PRIMARY KEY,
  nome                 text NOT NULL,
  valor                numeric NOT NULL DEFAULT 0,
  cor                  text NOT NULL DEFAULT '#64748B',
  limite_imoveis       integer NOT NULL DEFAULT 5,
  limite_solicitacoes  integer NOT NULL DEFAULT 10,
  ordem                integer NOT NULL DEFAULT 0,
  ativo                boolean NOT NULL DEFAULT true,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.planos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "planos_select_all" ON public.planos;
CREATE POLICY "planos_select_all" ON public.planos FOR SELECT USING (true);
DROP POLICY IF EXISTS "planos_service_all" ON public.planos;
CREATE POLICY "planos_service_all" ON public.planos FOR ALL USING (auth.role() = 'service_role');

INSERT INTO public.planos (id, nome, valor, cor, limite_imoveis, limite_solicitacoes, ordem) VALUES
  ('free',        'Free',        0,   '#64748B', 2,  1,  1),
  ('pro',         'Pro',         97,  '#0369A1', 20, 5,  2),
  ('premium',     'Premium',     197, '#1D4ED8', -1, -1, 3),
  ('imobiliaria', 'Imobiliária', 497, '#15803D', -1, -1, 4)
ON CONFLICT (id) DO NOTHING;
