-- PRD 3.2: Autorizacao de Venda aprovada pelo proprietario. Executado em 2026-12-01. Re-executavel.

alter table public.imoveis add column if not exists autorizacao_token uuid unique;
alter table public.imoveis add column if not exists autorizacao_texto text;
alter table public.imoveis add column if not exists autorizacao_hash text;
alter table public.imoveis add column if not exists autorizacao_enviada_em timestamptz;
alter table public.imoveis add column if not exists autorizada_em timestamptz;
alter table public.imoveis add column if not exists autorizacao_nome text;
alter table public.imoveis add column if not exists autorizacao_ip text;
alter table public.imoveis add column if not exists autorizacao_user_agent text;

-- Trava: imovel aguardando assinatura so fica ativo depois do aceite do
-- proprietario. O servidor (service_role) e quem grava o aceite.
create or replace function public.imoveis_exige_autorizacao() returns trigger
language plpgsql as $$
begin
  if old.status = 'aguardando_assinatura'
     and new.status in ('ativo', 'disponivel')
     and coalesce(new.authorization_status, '') <> 'autorizada'
     and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Imóvel só pode ser ativado após a autorização do proprietário (PRD 3.2)';
  end if;
  return new;
end $$;

drop trigger if exists trg_imoveis_exige_autorizacao on public.imoveis;
create trigger trg_imoveis_exige_autorizacao
  before update of status on public.imoveis
  for each row execute function public.imoveis_exige_autorizacao();

select count(*) filter (where status = 'aguardando_assinatura') as aguardando from public.imoveis;
