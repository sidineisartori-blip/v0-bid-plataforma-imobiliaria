-- 0025 — Fase 3, Etapa 1: equipe, convites e organizacao ativa (FASE-3-PLANO 1.1, D3, D5)
--
-- * D3 (uma organizacao ativa por vez): garantido por indice unico parcial em
--   membros (usuario_id) where status = 'ativo'. Ajuste ao plano: no lugar de
--   corretores.org_ativa_id, a membresia ativa e a organizacao ativa. Assim
--   privado.org_do_corretor continua igual e nunca encontra duas.
-- * convites: link com token (so o hash SHA-256 fica no banco), preso ao e-mail
--   convidado, vale 7 dias. So dono e gestor convidam; ninguem convida "dono".
-- * aceitar_convite: suspende a membresia atual (a pessoal), ativa a da
--   imobiliaria, marca a organizacao como 'imobiliaria' e publica membro.entrou.
--   Registros antigos ficam onde estao (o corretor continua vendo e editando).
-- * equipe_alterar_membro / equipe_sair: guardas — sempre 1 dono ativo, ninguem
--   altera a propria membresia, gestor nao mexe em dono. Quem sai ou e suspenso
--   volta para a organizacao pessoal.
-- * D5: politicas RESTRICTIVE novas impedem que o ex-membro continue lendo ou
--   alterando os registros da imobiliaria pelas politicas antigas por
--   corretor_id (nenhuma politica antiga foi removida ou enfraquecida). Em
--   imoveis e solicitacoes so a escrita e travada (a leitura alimenta o
--   matching, que nao muda); o gestor reatribui a carteira (Etapa 2).
-- * tg_org_responsavel: no UPDATE que nao troca responsavel nem org, nao exige
--   mais membresia ativa (senao o corretor nao editaria os proprios registros
--   antigos depois de entrar numa imobiliaria).
-- So aditiva. Reversao: supabase/reversao/0025_equipe_convites.sql

-- 1. Uma organizacao ativa por usuario (D3) -----------------------------------
create unique index if not exists membros_um_ativo_por_usuario
  on public.membros (usuario_id) where status = 'ativo';

-- 2. Convites -------------------------------------------------------------------
create table public.convites (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organizacoes(id) on delete cascade,
  papel         text not null check (papel in ('gestor', 'corretor', 'financeiro', 'assistente')),
  email         text not null check (email = lower(btrim(email)) and email like '%_@_%'),
  token_hash    text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  criado_por    uuid not null references public.corretores(id) on delete cascade,
  created_at    timestamptz not null default now(),
  expira_em     timestamptz not null default now() + interval '7 days',
  aceito_em     timestamptz,
  aceito_por    uuid references public.corretores(id) on delete set null,
  cancelado_em  timestamptz
);
create index convites_org_idx on public.convites (org_id, created_at desc);

alter table public.convites enable row level security;

create policy convites_ler on public.convites for select to authenticated
  using (privado.tenho_papel(org_id, '{dono,gestor}'));
create policy convites_criar on public.convites for insert to authenticated
  with check (privado.tenho_papel(org_id, '{dono,gestor}') and criado_por = (select auth.uid())
              and aceito_em is null and aceito_por is null and cancelado_em is null);
create policy convites_cancelar on public.convites for update to authenticated
  using (privado.tenho_papel(org_id, '{dono,gestor}') and aceito_em is null)
  with check (privado.tenho_papel(org_id, '{dono,gestor}') and aceito_em is null);

-- Pelo cliente, so da para cancelar (nada mais muda depois de criado).
create function privado.tg_convite_so_cancelar() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') and (
       new.org_id is distinct from old.org_id or new.papel is distinct from old.papel
    or new.email is distinct from old.email or new.token_hash is distinct from old.token_hash
    or new.criado_por is distinct from old.criado_por or new.expira_em is distinct from old.expira_em
    or new.aceito_em is distinct from old.aceito_em or new.aceito_por is distinct from old.aceito_por
    or new.cancelado_em is null) then
    raise exception 'Convite so pode ser cancelado.' using errcode = '42501';
  end if;
  return new;
end $$;
revoke execute on function privado.tg_convite_so_cancelar() from public, anon, authenticated;
create trigger trg_convites_so_cancelar before update on public.convites
  for each row execute function privado.tg_convite_so_cancelar();

-- 3. Apoio ----------------------------------------------------------------------
-- Volta a ativar a organizacao pessoal (criada pelo usuario), ou cria uma.
create function privado.reativar_org_pessoal(p_usuario uuid, p_exceto uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_membro uuid; v_org uuid; v_nome text;
begin
  select m.org_id into v_org from public.membros m where m.usuario_id = p_usuario and m.status = 'ativo';
  if v_org is not null then return v_org; end if;

  select m.id, m.org_id into v_membro, v_org
  from public.membros m join public.organizacoes o on o.id = m.org_id
  where m.usuario_id = p_usuario and o.criada_por = p_usuario
    and (p_exceto is null or m.org_id <> p_exceto)
  order by m.created_at limit 1;

  if v_membro is not null then
    update public.membros set status = 'ativo' where id = v_membro;
    return v_org;
  end if;

  select coalesce(nullif(btrim(c.full_name), ''), 'Minha organizacao') into v_nome
  from public.corretores c where c.id = p_usuario;
  insert into public.organizacoes (tipo, nome, criada_por)
  values ('autonomo', coalesce(v_nome, 'Minha organizacao'), p_usuario) returning id into v_org;
  insert into public.membros (org_id, usuario_id, papel, status) values (v_org, p_usuario, 'dono', 'ativo');
  return v_org;
end $$;
revoke execute on function privado.reativar_org_pessoal(uuid, uuid) from public, anon, authenticated;

-- Organizacoes que o usuario deixou (membresia suspensa e nao foi ele quem criou).
create function privado.orgs_que_deixei() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.org_id from public.membros m join public.organizacoes o on o.id = m.org_id
  where m.usuario_id = (select auth.uid()) and m.status = 'suspenso'
    and o.criada_por is distinct from (select auth.uid())
$$;
revoke execute on function privado.orgs_que_deixei() from public, anon;
grant execute on function privado.orgs_que_deixei() to authenticated, service_role;

-- 4. Aceitar convite ------------------------------------------------------------
create function public.aceitar_convite(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_conv public.convites%rowtype;
  v_email text;
  v_atual uuid;
  v_org_nome text;
begin
  if v_uid is null then
    raise exception 'Entre na sua conta para aceitar o convite.' using errcode = '42501';
  end if;
  if p_token is null or length(p_token) < 20 then
    raise exception 'Convite invalido.' using errcode = 'P0001';
  end if;

  select * into v_conv from public.convites
  where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') for update;
  if not found then raise exception 'Convite invalido.' using errcode = 'P0001'; end if;
  if v_conv.aceito_em is not null then raise exception 'Este convite ja foi usado.' using errcode = 'P0001'; end if;
  if v_conv.cancelado_em is not null then raise exception 'Este convite foi cancelado.' using errcode = 'P0001'; end if;
  if v_conv.expira_em < now() then raise exception 'Este convite venceu. Peca um novo.' using errcode = 'P0001'; end if;

  select lower(u.email) into v_email from auth.users u where u.id = v_uid;
  if v_email is distinct from v_conv.email then
    raise exception 'Este convite foi enviado para outro e-mail. Entre com a conta de %.', v_conv.email
      using errcode = 'P0001';
  end if;

  select m.org_id into v_atual from public.membros m where m.usuario_id = v_uid and m.status = 'ativo';
  if v_atual = v_conv.org_id then
    raise exception 'Voce ja faz parte desta equipe.' using errcode = 'P0001';
  end if;

  if v_atual is not null then
    -- Ultimo dono de uma equipe com outras pessoas nao pode sair sem passar a posse.
    if exists (select 1 from public.membros m where m.org_id = v_atual and m.usuario_id = v_uid and m.papel = 'dono')
       and not exists (select 1 from public.membros m where m.org_id = v_atual and m.status = 'ativo'
                       and m.papel = 'dono' and m.usuario_id <> v_uid)
       and exists (select 1 from public.membros m where m.org_id = v_atual and m.status = 'ativo'
                   and m.usuario_id <> v_uid) then
      raise exception 'Voce e o unico dono da sua equipe atual. Passe a posse para outra pessoa antes de entrar em outra.'
        using errcode = 'P0001';
    end if;
    update public.membros set status = 'suspenso' where org_id = v_atual and usuario_id = v_uid;
  end if;

  insert into public.membros (org_id, usuario_id, papel, status)
  values (v_conv.org_id, v_uid, v_conv.papel, 'ativo')
  on conflict (org_id, usuario_id) do update set papel = excluded.papel, status = 'ativo';

  update public.convites set aceito_em = now(), aceito_por = v_uid where id = v_conv.id;
  update public.organizacoes set tipo = 'imobiliaria', updated_at = now()
  where id = v_conv.org_id and tipo <> 'imobiliaria'
  returning nome into v_org_nome;
  if v_org_nome is null then select nome into v_org_nome from public.organizacoes where id = v_conv.org_id; end if;

  perform privado.publicar_evento('membro.entrou', 'membro.entrou:' || v_conv.id::text, v_conv.org_id,
    'membros', v_uid, jsonb_build_object('usuario_id', v_uid, 'papel', v_conv.papel,
      'convite_id', v_conv.id, 'convidado_por', v_conv.criado_por, 'org_anterior', v_atual));

  return jsonb_build_object('org_id', v_conv.org_id, 'org_nome', v_org_nome, 'papel', v_conv.papel);
end $$;
revoke execute on function public.aceitar_convite(text) from public, anon;
grant execute on function public.aceitar_convite(text) to authenticated;

-- 5. Alterar papel ou suspender/reativar um membro ------------------------------
create function public.equipe_alterar_membro(p_membro uuid, p_papel text default null, p_status text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_m public.membros%rowtype;
  v_meu text;
  v_papel text;
  v_status text;
begin
  select * into v_m from public.membros where id = p_membro for update;
  if not found then raise exception 'Membro nao encontrado.' using errcode = 'P0001'; end if;
  v_meu := privado.meu_papel(v_m.org_id);
  if v_meu is null or v_meu not in ('dono', 'gestor') then
    raise exception 'Somente dono ou gestor altera a equipe.' using errcode = '42501';
  end if;
  if v_m.usuario_id = v_uid then
    raise exception 'Voce nao pode alterar a sua propria participacao.' using errcode = 'P0001';
  end if;

  v_papel := coalesce(p_papel, v_m.papel);
  v_status := coalesce(p_status, v_m.status);
  if v_papel not in ('dono', 'gestor', 'corretor', 'financeiro', 'assistente') or v_status not in ('ativo', 'suspenso') then
    raise exception 'Papel ou situacao invalida.' using errcode = 'P0001';
  end if;
  if v_meu = 'gestor' and (v_m.papel = 'dono' or v_papel = 'dono') then
    raise exception 'Somente o dono altera outro dono.' using errcode = '42501';
  end if;

  if v_m.status = 'suspenso' and v_status = 'ativo' then
    if exists (select 1 from public.membros m where m.usuario_id = v_m.usuario_id and m.status = 'ativo') then
      raise exception 'Esta pessoa esta em outra equipe agora. Envie um novo convite.' using errcode = 'P0001';
    end if;
  end if;

  -- Sempre pelo menos 1 dono ativo.
  if v_m.papel = 'dono' and v_m.status = 'ativo' and (v_papel <> 'dono' or v_status <> 'ativo')
     and not exists (select 1 from public.membros m where m.org_id = v_m.org_id and m.status = 'ativo'
                     and m.papel = 'dono' and m.id <> v_m.id) then
    raise exception 'A equipe precisa de pelo menos um dono.' using errcode = 'P0001';
  end if;

  update public.membros set papel = v_papel, status = v_status where id = v_m.id;

  if v_m.status = 'ativo' and v_status = 'suspenso' then
    perform privado.reativar_org_pessoal(v_m.usuario_id, v_m.org_id);
    perform privado.publicar_evento('membro.saiu', 'membro.saiu:' || v_m.id::text || ':' || extract(epoch from now())::text,
      v_m.org_id, 'membros', v_m.usuario_id, jsonb_build_object('usuario_id', v_m.usuario_id, 'por', v_uid));
  end if;
end $$;
revoke execute on function public.equipe_alterar_membro(uuid, text, text) from public, anon;
grant execute on function public.equipe_alterar_membro(uuid, text, text) to authenticated;

-- 6. Sair da equipe ---------------------------------------------------------------
create function public.equipe_sair() returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_m public.membros%rowtype; v_criador uuid;
begin
  select * into v_m from public.membros where usuario_id = v_uid and status = 'ativo' for update;
  if not found then raise exception 'Voce nao esta em nenhuma equipe.' using errcode = 'P0001'; end if;
  select criada_por into v_criador from public.organizacoes where id = v_m.org_id;
  if v_criador = v_uid then
    raise exception 'Esta e a sua propria organizacao.' using errcode = 'P0001';
  end if;
  if v_m.papel = 'dono' and not exists (select 1 from public.membros m where m.org_id = v_m.org_id
       and m.status = 'ativo' and m.papel = 'dono' and m.id <> v_m.id) then
    raise exception 'A equipe precisa de pelo menos um dono.' using errcode = 'P0001';
  end if;
  update public.membros set status = 'suspenso' where id = v_m.id;
  perform privado.publicar_evento('membro.saiu', 'membro.saiu:' || v_m.id::text || ':' || extract(epoch from now())::text,
    v_m.org_id, 'membros', v_uid, jsonb_build_object('usuario_id', v_uid, 'por', v_uid));
  return privado.reativar_org_pessoal(v_uid, v_m.org_id);
end $$;
revoke execute on function public.equipe_sair() from public, anon;
grant execute on function public.equipe_sair() to authenticated;

-- 7. Listar a equipe da organizacao ativa (e-mail so para dono e gestor) ----------
create function public.equipe_listar()
returns table (membro_id uuid, usuario_id uuid, nome text, email text, papel text, status text, desde timestamptz, eu boolean)
language sql stable security definer set search_path = '' as $$
  with minha as (
    select m.org_id, m.papel from public.membros m where m.usuario_id = (select auth.uid()) and m.status = 'ativo'
  )
  select m.id, m.usuario_id, coalesce(c.full_name, 'Sem nome'),
         case when (select papel from minha) in ('dono', 'gestor') then c.email end,
         m.papel, m.status, m.created_at, m.usuario_id = (select auth.uid())
  from public.membros m
  join minha on minha.org_id = m.org_id
  left join public.corretores c on c.id = m.usuario_id
  order by (m.status = 'ativo') desc, array_position(array['dono','gestor','corretor','financeiro','assistente'], m.papel), c.full_name
$$;
revoke execute on function public.equipe_listar() from public, anon;
grant execute on function public.equipe_listar() to authenticated;

-- 8. Renomear a organizacao (so dono) --------------------------------------------
create function public.equipe_renomear(p_nome text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select m.org_id into v_org from public.membros m
  where m.usuario_id = auth.uid() and m.status = 'ativo' and m.papel = 'dono';
  if v_org is null then raise exception 'Somente o dono renomeia a equipe.' using errcode = '42501'; end if;
  if p_nome is null or length(btrim(p_nome)) < 2 or length(btrim(p_nome)) > 120 then
    raise exception 'Nome invalido.' using errcode = 'P0001';
  end if;
  update public.organizacoes set nome = btrim(p_nome), updated_at = now() where id = v_org;
end $$;
revoke execute on function public.equipe_renomear(text) from public, anon;
grant execute on function public.equipe_renomear(text) to authenticated;

-- 9. tg_org_responsavel: registros antigos continuam editaveis --------------------
create or replace function privado.tg_org_responsavel() returns trigger
language plpgsql set search_path = '' as $$
declare v_plataforma boolean := current_user not in ('authenticated', 'anon');
begin
  if tg_op = 'INSERT' then
    if new.org_id is null then
      new.org_id := privado.org_do_corretor(new.corretor_id);
    end if;
  elsif v_plataforma then
    if new.corretor_id is distinct from old.corretor_id then
      new.org_id := privado.org_do_corretor(new.corretor_id);
    elsif old.org_id is not null and new.org_id is distinct from old.org_id then
      raise exception 'org_id e imutavel (registro %).', old.id using errcode = 'P0001';
    elsif new.org_id is null then
      new.org_id := privado.org_do_corretor(new.corretor_id);
    end if;
  else
    if old.org_id is not null and new.org_id is distinct from old.org_id then
      raise exception 'org_id e imutavel.' using errcode = '42501';
    end if;
    if new.org_id is null then
      new.org_id := privado.org_do_corretor(new.corretor_id);
    end if;
    if new.corretor_id is distinct from old.corretor_id and new.org_id is not null
       and coalesce(privado.meu_papel(new.org_id), '') not in ('dono', 'gestor') then
      raise exception 'Somente dono ou gestor pode trocar o responsavel.' using errcode = '42501';
    end if;
  end if;

  -- 0025: no UPDATE que mantem responsavel e org, o registro antigo continua editavel
  -- mesmo que a membresia daquela org esteja suspensa (quem pode editar e a RLS).
  if tg_op = 'UPDATE' and new.corretor_id is not distinct from old.corretor_id
     and new.org_id is not distinct from old.org_id then
    return new;
  end if;

  if new.org_id is not null and new.corretor_id is not null
     and not privado.eh_membro_ativo(new.org_id, new.corretor_id) then
    raise exception 'Responsavel % nao e membro ativo da organizacao %.', new.corretor_id, new.org_id
      using errcode = '42501';
  end if;
  return new;
end $$;

-- 10. D5: ex-membro nao le nem altera os registros da imobiliaria ------------------
do $$
declare t text;
begin
  foreach t in array array['negociacoes','visitas','propostas','interacoes','follow_ups','contratos','pessoas','fichas_cadastrais']
  loop
    execute format($p$create policy d5_ex_membro on public.%I as restrictive for all to authenticated
      using (org_id is null or not (org_id = any (array(select privado.orgs_que_deixei()))))
      with check (org_id is null or not (org_id = any (array(select privado.orgs_que_deixei()))))$p$, t);
  end loop;
  foreach t in array array['imoveis','solicitacoes']
  loop
    execute format($p$create policy d5_ex_membro_alterar on public.%I as restrictive for update to authenticated
      using (org_id is null or not (org_id = any (array(select privado.orgs_que_deixei()))))
      with check (org_id is null or not (org_id = any (array(select privado.orgs_que_deixei()))))$p$, t);
    execute format($p$create policy d5_ex_membro_apagar on public.%I as restrictive for delete to authenticated
      using (org_id is null or not (org_id = any (array(select privado.orgs_que_deixei()))))$p$, t);
  end loop;
end $$;
