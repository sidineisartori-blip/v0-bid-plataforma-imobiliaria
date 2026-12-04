-- 0027 — Fase 3, Etapa 4: aceite eletronico proprio (D1) do termo de parceria e do
--        contrato do ERP, por link enviado pelo WhatsApp (igual a Autorizacao de Venda)
--
-- * `aceites`: um link por parte do documento (proponente/receptor no termo;
--   cliente/proprietario no contrato). O texto e congelado no link com o SHA-256;
--   so o hash do token fica no banco. Quem abre o link confere o nome e aceita
--   (ou recusa); ficam data, IP, navegador e o hash do aceite.
-- * Gerar um link novo para a mesma parte cancela o anterior (indice unico de
--   link aberto). Depois de aceito ou recusado, nada muda (gatilho).
-- * Escrita so pelo servidor (service role), depois de conferir quem pede e o
--   token. Leitura: os dois corretores da parceria (termo) ou quem le o contrato.
-- * Aceite/recusa publicam `aceite.registrado` / `aceite.recusado` no outbox.
-- * Aceite eletronico simples (MP 2.200-2/2001, art. 10 §2º). Servico com
--   certificado pode ser plugado depois na mesma tabela (D1).
-- So aditiva. Reversao: supabase/reversao/0027_aceites.sql

create table public.aceites (
  id              uuid primary key default gen_random_uuid(),
  documento_tipo  text not null check (documento_tipo in ('termo_parceria', 'contrato')),
  documento_id    uuid not null,
  parte           text not null check (parte in ('proponente', 'receptor', 'cliente', 'proprietario')),
  org_id          uuid references public.organizacoes(id) on delete set null,
  texto           text not null check (length(texto) between 50 and 60000),
  hash_documento  text not null check (hash_documento ~ '^[0-9a-f]{64}$'),
  nome_esperado   text not null check (length(nome_esperado) between 2 and 200),
  token_hash      text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  criado_por      uuid references public.corretores(id) on delete set null,
  created_at      timestamptz not null default now(),
  expira_em       timestamptz not null default now() + interval '30 days',
  cancelado_em    timestamptz,
  aceito_em       timestamptz,
  recusado_em     timestamptz,
  nome_conferido  text check (nome_conferido is null or length(nome_conferido) between 2 and 200),
  usuario_id      uuid,
  ip              text,
  user_agent      text,
  hash_aceite     text check (hash_aceite is null or hash_aceite ~ '^[0-9a-f]{64}$'),
  check ((documento_tipo = 'termo_parceria' and parte in ('proponente', 'receptor'))
      or (documento_tipo = 'contrato' and parte in ('cliente', 'proprietario'))),
  check (aceito_em is null or (nome_conferido is not null and hash_aceite is not null)),
  check (num_nonnulls(aceito_em, recusado_em, cancelado_em) <= 1)
);
create unique index aceites_um_link_aberto on public.aceites (documento_tipo, documento_id, parte)
  where aceito_em is null and recusado_em is null and cancelado_em is null;
create index aceites_documento_idx on public.aceites (documento_tipo, documento_id);
create index aceites_org_idx on public.aceites (org_id);

-- Depois de criado, so muda o desfecho (uma vez). Texto, hash e token nunca mudam.
create function privado.tg_aceite_imutavel() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.documento_tipo is distinct from old.documento_tipo or new.documento_id is distinct from old.documento_id
     or new.parte is distinct from old.parte or new.org_id is distinct from old.org_id
     or new.texto is distinct from old.texto or new.hash_documento is distinct from old.hash_documento
     or new.nome_esperado is distinct from old.nome_esperado or new.token_hash is distinct from old.token_hash
     or new.criado_por is distinct from old.criado_por or new.created_at is distinct from old.created_at
     or new.expira_em is distinct from old.expira_em then
    raise exception 'Link de aceite nao muda depois de criado.' using errcode = '42501';
  end if;
  if old.aceito_em is not null or old.recusado_em is not null or old.cancelado_em is not null then
    raise exception 'Este link ja foi respondido ou substituido.' using errcode = 'P0001';
  end if;

  if new.aceito_em is not null then
    perform privado.publicar_evento('aceite.registrado', 'aceite.registrado:' || new.id::text, new.org_id, 'aceites', new.id,
      jsonb_build_object('documento_tipo', new.documento_tipo, 'documento_id', new.documento_id,
                         'parte', new.parte, 'nome', new.nome_conferido, 'criado_por', new.criado_por));
  elsif new.recusado_em is not null then
    perform privado.publicar_evento('aceite.recusado', 'aceite.recusado:' || new.id::text, new.org_id, 'aceites', new.id,
      jsonb_build_object('documento_tipo', new.documento_tipo, 'documento_id', new.documento_id,
                         'parte', new.parte, 'criado_por', new.criado_por));
  end if;
  return new;
end $$;
revoke execute on function privado.tg_aceite_imutavel() from public, anon, authenticated;
create trigger trg_aceites_imutavel before update on public.aceites
  for each row execute function privado.tg_aceite_imutavel();

alter table public.aceites enable row level security;
grant select on public.aceites to authenticated;

-- Le quem le o documento (as politicas de parcerias/contratos decidem).
create policy aceites_ler on public.aceites for select to authenticated
  using (
    (documento_tipo = 'termo_parceria' and exists (select 1 from public.parcerias p where p.id = aceites.documento_id))
    or (documento_tipo = 'contrato' and exists (select 1 from public.contratos c where c.id = aceites.documento_id))
  );

-- D5: ex-membro nao le os aceites dos contratos da imobiliaria que deixou
create policy d5_ex_membro on public.aceites as restrictive for all to authenticated
  using (org_id is null or not (org_id = any (array(select privado.orgs_que_deixei()))))
  with check (org_id is null or not (org_id = any (array(select privado.orgs_que_deixei()))));
