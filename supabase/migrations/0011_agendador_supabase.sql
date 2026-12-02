-- 0011 — Agendador no proprio Supabase (pg_cron + pg_net)
--
-- O agendamento do GitHub Actions quase nao roda (3 execucoes em 02/12 para
-- agendas de hora em hora e de 5 em 5 min: o GitHub descarta execucoes de
-- repositorios com pouco movimento). Aqui o banco chama as mesmas rotas
-- /api/cron/* nos mesmos horarios (UTC).
--
-- O CRON_SECRET fica no Vault do Supabase (segredo "cron_secret"), cadastrado
-- pelo usuario no SQL Editor; nunca em arquivo versionado. Sem o segredo, as
-- chamadas nao saem (so um aviso no log).
-- Endereco base: o app em producao. Na virada do dominio, trocar em
-- privado.cron_base_url().
-- Respostas das chamadas: tabela net._http_response (guardada por ~6 h).
-- Reversao: supabase/reversao/0011_agendador_supabase.sql

create extension if not exists pg_net with schema extensions;  -- funcoes ficam no esquema "net"
create extension if not exists pg_cron;

create function privado.cron_base_url() returns text
language sql immutable set search_path = '' as $$
  select 'https://v0-bid-plataforma-imobiliaria.vercel.app'::text
$$;

-- Chama /api/cron/<rota> com o segredo do Vault. Devolve o id do pedido (pg_net) ou null.
create function privado.chamar_rota_cron(p_rota text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_segredo text; v_id bigint;
begin
  if p_rota !~ '^[a-z-]+$' then
    raise exception 'rota invalida: %', p_rota;
  end if;
  select decrypted_secret into v_segredo from vault.decrypted_secrets where name = 'cron_secret' limit 1;
  if v_segredo is null or btrim(v_segredo) = '' then
    raise warning 'cron %: segredo cron_secret ausente no Vault; chamada nao enviada', p_rota;
    return null;
  end if;
  select net.http_get(
    url := privado.cron_base_url() || '/api/cron/' || p_rota,
    headers := jsonb_build_object('Authorization', 'Bearer ' || btrim(v_segredo)),
    timeout_milliseconds := 60000
  ) into v_id;
  return v_id;
end $$;
revoke execute on function privado.chamar_rota_cron(text) from public, anon, authenticated;
revoke execute on function privado.cron_base_url() from public, anon, authenticated;

-- Mesmos horarios do .github/workflows/crons.yml (UTC)
select cron.schedule('bid-indices',      '0 10 * * *',  $$select privado.chamar_rota_cron('indices')$$);
select cron.schedule('bid-follow-ups',   '0 12 * * *',  $$select privado.chamar_rota_cron('follow-ups')$$);
select cron.schedule('bid-score',        '0 6 * * *',   $$select privado.chamar_rota_cron('score')$$);
select cron.schedule('bid-matching',     '20 * * * *',  $$select privado.chamar_rota_cron('matching')$$);
select cron.schedule('bid-identidades',  '25 * * * *',  $$select privado.chamar_rota_cron('identidades')$$);
select cron.schedule('bid-eventos',      '*/5 * * * *', $$select privado.chamar_rota_cron('eventos')$$);
select cron.schedule('bid-engajamento',  '0 14 * * *',  $$select privado.chamar_rota_cron('engajamento')$$);

-- Historico do pg_cron: guarda so 7 dias
select cron.schedule('bid-limpar-historico-cron', '30 3 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$);
