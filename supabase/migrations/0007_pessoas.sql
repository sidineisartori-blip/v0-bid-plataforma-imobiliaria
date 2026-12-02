-- 0007 — Pessoas por organizacao (Fase 1, Etapa 6). So aditiva.
--
-- * pessoas: cliente/proprietario/locatario de UMA organizacao (D1). Colunas
--   normalizadas (nome, telefone, documento) sao geradas pelo banco.
-- * pessoas_revisao: fila de casos ambiguos ("Contatos para revisar").
-- * identidades + pessoas_identidades (13.2): so service role; a chave e
--   HMAC-SHA256 calculada no servidor Node com IDENTIDADE_HMAC_KEY (nunca no banco).
-- * Ligacao: solicitacoes.pessoa_id, imoveis.proprietario_pessoa_id,
--   contratos.pessoa_id, fichas_cadastrais.pessoa_id. As colunas antigas
--   (cliente_*, prop_*) ficam e continuam sendo a fonte das telas na Fase 1.
-- * privado.pessoa_vincular: algoritmo do plano (secao 4), sempre DENTRO da org:
--     1 mesmo documento -> mesma pessoa
--     2 mesmo telefone + mesmo nome completo normalizado -> mesma pessoa
--     3 ambiguo (mesmo telefone com outro nome; nome de uma palavra que bate)
--       -> pessoa nova + item em pessoas_revisao
--     4 resto -> pessoa nova
-- * Gatilho trg_<tabela>_pessoa: liga registros novos (e os que mudam de org
--   na redistribuicao da plataforma) sem mudar o codigo atual.
-- Reversao: supabase/reversao/0007_pessoas.sql

-- Normalizacao (imutavel, usada nas colunas geradas)
create function privado.normalizar_nome(p text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select nullif(btrim(regexp_replace(lower(translate(coalesce(p, ''),
    'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇçÑñ',
    'AAAAAaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCcNn')), '\s+', ' ', 'g')), '')
$$;

create function privado.normalizar_telefone(p text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select case when d ~ '^55[0-9]{10,11}$' then substring(d from 3) else d end
  from (select nullif(regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g'), '') as d) x
$$;

create function privado.normalizar_documento(p text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select nullif(regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g'), '')
$$;

grant execute on function privado.normalizar_nome(text), privado.normalizar_telefone(text),
  privado.normalizar_documento(text) to anon, authenticated, service_role;

create table public.pessoas (
  id                      uuid primary key default gen_random_uuid(),
  org_id                  uuid not null references public.organizacoes(id),
  responsavel_id          uuid references public.corretores(id) on delete set null,
  tipo                    text not null default 'PF' check (tipo in ('PF', 'PJ')),
  nome                    text not null,
  nome_norm               text generated always as (privado.normalizar_nome(nome)) stored,
  documento               text,
  documento_norm          text generated always as (privado.normalizar_documento(documento)) stored,
  telefone                text,
  telefone_norm           text generated always as (privado.normalizar_telefone(telefone)) stored,
  email                   text,
  observacoes             text,
  origem                  text not null default 'manual',
  consentimento_whatsapp  boolean not null default false,
  legado                  jsonb,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

create index pessoas_org_telefone_idx on public.pessoas (org_id, telefone_norm);
create index pessoas_org_documento_idx on public.pessoas (org_id, documento_norm);
create index pessoas_org_nome_idx on public.pessoas (org_id, nome_norm);
create index pessoas_responsavel_idx on public.pessoas (responsavel_id);

create trigger set_pessoas_updated_at before update on public.pessoas
  for each row execute function public.set_updated_at();

create table public.pessoas_revisao (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references public.organizacoes(id) on delete cascade,
  responsavel_id  uuid references public.corretores(id) on delete set null,
  pessoa_id       uuid references public.pessoas(id) on delete cascade,
  motivo          text not null,
  candidatos      jsonb not null default '[]'::jsonb,
  status          text not null default 'pendente'
                  check (status in ('pendente', 'mesma_pessoa', 'pessoas_diferentes')),
  resolvido_por   uuid references public.corretores(id) on delete set null,
  resolvido_em    timestamptz,
  created_at      timestamptz not null default now()
);
create index pessoas_revisao_org_status_idx on public.pessoas_revisao (org_id, status);
create index pessoas_revisao_responsavel_idx on public.pessoas_revisao (responsavel_id);
create index pessoas_revisao_pessoa_idx on public.pessoas_revisao (pessoa_id);

create table public.identidades (
  id            uuid primary key default gen_random_uuid(),
  chave_hash    text not null unique,
  tipo_chave    text not null check (tipo_chave in ('documento', 'telefone')),
  versao_chave  int not null default 1,
  created_at    timestamptz not null default now()
);

create table public.pessoas_identidades (
  pessoa_id      uuid not null references public.pessoas(id) on delete cascade,
  identidade_id  uuid not null references public.identidades(id) on delete cascade,
  created_at     timestamptz not null default now(),
  primary key (pessoa_id, identidade_id)
);
create index pessoas_identidades_identidade_idx on public.pessoas_identidades (identidade_id);

-- Ligacao com os registros de negocio
alter table public.solicitacoes add column pessoa_id uuid references public.pessoas(id) on delete set null;
alter table public.imoveis add column proprietario_pessoa_id uuid references public.pessoas(id) on delete set null;
alter table public.contratos add column pessoa_id uuid references public.pessoas(id) on delete set null;
alter table public.fichas_cadastrais add column pessoa_id uuid references public.pessoas(id) on delete set null;
create index solicitacoes_pessoa_idx on public.solicitacoes (pessoa_id);
create index imoveis_proprietario_pessoa_idx on public.imoveis (proprietario_pessoa_id);
create index contratos_pessoa_idx on public.contratos (pessoa_id);
create index fichas_cadastrais_pessoa_idx on public.fichas_cadastrais (pessoa_id);

-- Gatilho de org/responsavel da pessoa (mesmas regras do grupo A, coluna responsavel_id)
create function privado.tg_pessoa_org() returns trigger
language plpgsql set search_path = '' as $$
declare v_plataforma boolean := current_user not in ('authenticated', 'anon');
begin
  if tg_op = 'INSERT' then
    if new.org_id is null then
      new.org_id := privado.org_do_corretor(new.responsavel_id);
    end if;
  else
    if new.org_id is distinct from old.org_id then
      raise exception 'org_id da pessoa e imutavel.' using errcode = '42501';
    end if;
    if not v_plataforma and new.responsavel_id is distinct from old.responsavel_id
       and coalesce(privado.meu_papel(new.org_id), '') not in ('dono', 'gestor') then
      raise exception 'Somente dono ou gestor pode trocar o responsavel.' using errcode = '42501';
    end if;
  end if;
  if new.responsavel_id is not null and not privado.eh_membro_ativo(new.org_id, new.responsavel_id) then
    raise exception 'Responsavel % nao e membro ativo da organizacao %.', new.responsavel_id, new.org_id
      using errcode = '42501';
  end if;
  return new;
end $$;

create trigger trg_pessoas_org before insert or update of org_id, responsavel_id
  on public.pessoas for each row execute function privado.tg_pessoa_org();

-- Algoritmo de associacao (secao 4 do plano). Devolve o id da pessoa ou null.
create function privado.pessoa_vincular(
  p_org uuid, p_responsavel uuid, p_nome text, p_telefone text, p_email text,
  p_documento text, p_origem text, p_legado jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_nome text := privado.normalizar_nome(p_nome);
  v_tel text := privado.normalizar_telefone(p_telefone);
  v_doc text := privado.normalizar_documento(p_documento);
  v_id uuid;
  v_candidatos jsonb;
  v_motivo text;
begin
  if p_org is null or (v_nome is null and v_tel is null and v_doc is null) then
    return null;
  end if;

  -- 1. mesmo documento
  if v_doc is not null then
    select id into v_id from public.pessoas
    where org_id = p_org and documento_norm = v_doc order by created_at limit 1;
    if v_id is not null then return v_id; end if;
  end if;

  -- 2. mesmo telefone + mesmo nome completo (2 palavras ou mais)
  if v_tel is not null and v_nome is not null and v_nome like '% %' then
    select id into v_id from public.pessoas
    where org_id = p_org and telefone_norm = v_tel and nome_norm = v_nome
    order by created_at limit 1;
    if v_id is not null then return v_id; end if;
  end if;

  -- 3. ambiguo
  select jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'telefone', p.telefone) order by p.created_at),
         min(case when p.telefone_norm = v_tel then 'mesmo_telefone_outro_nome' else 'nome_curto_parecido' end)
    into v_candidatos, v_motivo
  from public.pessoas p
  where p.org_id = p_org
    and ((v_tel is not null and p.telefone_norm = v_tel)
         or (v_nome is not null and v_nome not like '% %'
             and (p.nome_norm = v_nome or p.nome_norm like v_nome || ' %')));

  insert into public.pessoas (org_id, responsavel_id, tipo, nome, documento, telefone, email, origem, legado)
  values (p_org, p_responsavel,
          case when length(v_doc) = 14 then 'PJ' else 'PF' end,
          coalesce(nullif(btrim(p_nome), ''), 'Sem nome'),
          nullif(btrim(p_documento), ''), nullif(btrim(p_telefone), ''), nullif(btrim(p_email), ''),
          p_origem, p_legado)
  returning id into v_id;

  if v_candidatos is not null then
    insert into public.pessoas_revisao (org_id, responsavel_id, pessoa_id, motivo, candidatos)
    values (p_org, p_responsavel, v_id, v_motivo, v_candidatos);
  end if;
  return v_id;
end $$;

revoke execute on function privado.pessoa_vincular(uuid, uuid, text, text, text, text, text, jsonb) from public, anon, authenticated;

-- Liga registros de negocio a pessoas (novos e os que mudam de organizacao)
create function privado.tg_vincular_pessoa() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  j jsonb := to_jsonb(new);
  v_link text := case tg_table_name when 'imoveis' then 'proprietario_pessoa_id' else 'pessoa_id' end;
  v_atual uuid := (j ->> v_link)::uuid;
  v_novo uuid;
  v_org_pessoa uuid;
  v_recalcular boolean;
begin
  v_recalcular := (tg_op = 'UPDATE' and new.org_id is distinct from old.org_id)
                  or (v_atual is null and new.org_id is not null);
  if not v_recalcular then
    if v_atual is not null then
      select org_id into v_org_pessoa from public.pessoas where id = v_atual;
      if v_org_pessoa is distinct from new.org_id then
        raise exception 'A pessoa vinculada pertence a outra organizacao.' using errcode = '42501';
      end if;
    end if;
    return new;
  end if;

  v_novo := case tg_table_name
    when 'solicitacoes' then privado.pessoa_vincular(new.org_id, new.corretor_id, j->>'cliente_nome', j->>'cliente_phone', j->>'cliente_email', null, 'solicitacao', jsonb_build_object('tabela', 'solicitacoes', 'id', new.id))
    when 'imoveis' then privado.pessoa_vincular(new.org_id, new.corretor_id, j->>'prop_nome', j->>'prop_whatsapp', j->>'prop_email', j->>'prop_cpf_cnpj', 'imovel', jsonb_build_object('tabela', 'imoveis', 'id', new.id))
    when 'contratos' then privado.pessoa_vincular(new.org_id, new.corretor_id, j->>'cliente_nome', j->>'cliente_whatsapp', j->>'cliente_email', j->>'cliente_cpf_cnpj', 'contrato', jsonb_build_object('tabela', 'contratos', 'id', new.id))
    when 'fichas_cadastrais' then privado.pessoa_vincular(new.org_id, new.corretor_id, coalesce(j->>'nome', j->>'nome_pre'), j->>'telefone', coalesce(j->>'email', j->>'email_pre'), j->>'cpf', 'ficha', jsonb_build_object('tabela', 'fichas_cadastrais', 'id', new.id))
  end;

  if tg_table_name = 'imoveis' then
    new.proprietario_pessoa_id := v_novo;
  elsif tg_table_name = 'solicitacoes' then
    new.pessoa_id := v_novo;
  elsif tg_table_name = 'contratos' then
    new.pessoa_id := v_novo;
  else
    new.pessoa_id := v_novo;
  end if;
  return new;
exception when sqlstate '42501' then
  raise;
when others then
  -- nunca derruba a gravacao do negocio por causa da ligacao com pessoas
  raise warning 'tg_vincular_pessoa (% %): %', tg_table_name, new.id, sqlerrm;
  return new;
end $$;

revoke execute on function privado.tg_vincular_pessoa(), privado.tg_pessoa_org() from public, anon, authenticated;

create trigger trg_solicitacoes_pessoa before insert or update on public.solicitacoes
  for each row execute function privado.tg_vincular_pessoa();
create trigger trg_imoveis_pessoa before insert or update on public.imoveis
  for each row execute function privado.tg_vincular_pessoa();
create trigger trg_contratos_pessoa before insert or update on public.contratos
  for each row execute function privado.tg_vincular_pessoa();
create trigger trg_fichas_cadastrais_pessoa before insert or update on public.fichas_cadastrais
  for each row execute function privado.tg_vincular_pessoa();

-- Papeis derivados dos vinculos (respeita a RLS de quem consulta)
create view public.pessoas_papeis with (security_invoker = on) as
  select pessoa_id, 'cliente'::text as papel, 'solicitacoes'::text as origem, id as registro_id, org_id
    from public.solicitacoes where pessoa_id is not null
  union all
  select proprietario_pessoa_id, 'proprietario', 'imoveis', id, org_id
    from public.imoveis where proprietario_pessoa_id is not null
  union all
  select pessoa_id, 'contrato', 'contratos', id, org_id
    from public.contratos where pessoa_id is not null
  union all
  select pessoa_id, 'ficha', 'fichas_cadastrais', id, org_id
    from public.fichas_cadastrais where pessoa_id is not null;

-- RLS
alter table public.pessoas enable row level security;
alter table public.pessoas_revisao enable row level security;
alter table public.identidades enable row level security;
alter table public.pessoas_identidades enable row level security;

create policy pessoas_ler on public.pessoas for select to authenticated
  using (responsavel_id = (select auth.uid())
         or privado.tenho_papel(org_id, '{dono,gestor,assistente}'));
create policy pessoas_inserir on public.pessoas for insert to authenticated
  with check ((responsavel_id = (select auth.uid()) and privado.eh_membro_ativo(org_id, (select auth.uid())))
              or privado.tenho_papel(org_id, '{dono,gestor}'));
create policy pessoas_alterar on public.pessoas for update to authenticated
  using (responsavel_id = (select auth.uid()) or privado.tenho_papel(org_id, '{dono,gestor}'))
  with check (responsavel_id = (select auth.uid()) or privado.tenho_papel(org_id, '{dono,gestor}'));
create policy pessoas_apagar on public.pessoas for delete to authenticated
  using (responsavel_id = (select auth.uid())
         or privado.tenho_papel(org_id, '{dono}')
         or (privado.tenho_papel(org_id, '{gestor}')
             and coalesce(privado.papel_de(org_id, responsavel_id), '') <> 'dono'));

-- Fila de revisao: leitura pelo responsavel ou dono/gestor; decisao via rota do servidor
create policy pessoas_revisao_ler on public.pessoas_revisao for select to authenticated
  using (responsavel_id = (select auth.uid()) or privado.tenho_papel(org_id, '{dono,gestor}'));
-- identidades / pessoas_identidades: sem politica (so service role), de proposito.
