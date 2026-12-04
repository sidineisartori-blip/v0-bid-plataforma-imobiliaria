-- Reversao da 0025. Antes de reverter: se alguem entrou numa equipe por convite,
-- decida com o usuario o que fazer com as membresias (a reversao NAO mexe em membros,
-- so tira as estruturas novas). O indice unico so sai; nada e apagado de membros.
do $$
declare t text;
begin
  foreach t in array array['negociacoes','visitas','propostas','interacoes','follow_ups','contratos','pessoas','fichas_cadastrais']
  loop execute format('drop policy if exists d5_ex_membro on public.%I', t); end loop;
  foreach t in array array['imoveis','solicitacoes']
  loop
    execute format('drop policy if exists d5_ex_membro_alterar on public.%I', t);
    execute format('drop policy if exists d5_ex_membro_apagar on public.%I', t);
  end loop;
end $$;

-- tg_org_responsavel volta a exigir membresia ativa em todo UPDATE (versao da 0005).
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

  if new.org_id is not null and new.corretor_id is not null
     and not privado.eh_membro_ativo(new.org_id, new.corretor_id) then
    raise exception 'Responsavel % nao e membro ativo da organizacao %.', new.corretor_id, new.org_id
      using errcode = '42501';
  end if;
  return new;
end $$;

drop function if exists public.equipe_renomear(text);
drop function if exists public.equipe_listar();
drop function if exists public.equipe_sair();
drop function if exists public.equipe_alterar_membro(uuid, text, text);
drop function if exists public.aceitar_convite(text);
drop function if exists privado.orgs_que_deixei();
drop function if exists privado.reativar_org_pessoal(uuid, uuid);
drop table if exists public.convites;
drop function if exists privado.tg_convite_so_cancelar();
drop index if exists public.membros_um_ativo_por_usuario;
