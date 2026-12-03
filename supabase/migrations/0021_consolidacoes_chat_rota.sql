-- 0021 — Fase 2, Etapa 7: consolidacoes pequenas (FASE-2-PLANO 1.7)
--
-- Notificacoes:
--   * as 104 notificacoes antigas com metadata.redirect e rota vazia recebem
--     rota = metadata.redirect (metadata nao muda);
--   * as 4 funcoes do banco que ainda gravavam metadata.redirect passam a
--     gravar rota (o resto do metadata continua igual).
-- Chat (mensagens, 0 linhas hoje): parceria_id passa a ser a chave oficial.
--   * gatilho preenche parceria_id a partir da negociacao e recusa vinculo
--     incoerente; o conteudo, o remetente e os vinculos nao mudam depois de
--     gravados (o app so marca lida e fixada);
--   * politicas RESTRICTIVE (somam-se as antigas, que ficam): gravar so como
--     o proprio remetente, numa parceria de que participa ou na propria
--     negociacao sem parceria; ninguem apaga mensagem pelo app.
-- So aditiva. Reversao: supabase/reversao/0021_consolidacoes_chat_rota.sql

-- 1. Notificacoes antigas
update public.notificacoes
set rota = metadata ->> 'redirect'
where (rota is null or rota = '')
  and metadata ->> 'redirect' like '/%';

-- 2. Funcoes que gravavam redirect
create or replace function public.notificar_creci_status() returns trigger
language plpgsql security definer set search_path = '' as $function$
    BEGIN
      IF OLD.creci_status IS DISTINCT FROM NEW.creci_status THEN
        IF NEW.creci_status = 'ativo' THEN
          INSERT INTO public.notificacoes (corretor_id, tipo, titulo, mensagem, lida, rota)
          VALUES (NEW.id, 'sistema', 'CRECI aprovado!',
            'Seu credenciamento foi aprovado pela equipe BID. Bem-vindo à plataforma!',
            false, '/credenciamento');
        ELSIF NEW.creci_status = 'suspenso' THEN
          INSERT INTO public.notificacoes (corretor_id, tipo, titulo, mensagem, lida, rota)
          VALUES (NEW.id, 'sistema', 'Credenciamento suspenso',
            'Seu credenciamento foi suspenso. Entre em contato com o suporte.',
            false, '/credenciamento');
        END IF;
      END IF;
      RETURN NEW;
    END;
$function$;

create or replace function public.notificar_nova_parceria() returns trigger
language plpgsql security definer set search_path = '' as $function$
    DECLARE v_nome_proponente text;
    BEGIN
      SELECT full_name INTO v_nome_proponente FROM public.corretores WHERE id = NEW.corretor_proponente_id;
      INSERT INTO public.notificacoes (corretor_id, tipo, titulo, mensagem, lida, metadata, rota)
      VALUES (NEW.corretor_receptor_id, 'parceria', 'Proposta de parceria recebida!',
        COALESCE(v_nome_proponente,'Um corretor') || ' propôs uma parceria com você. Acesse Matches para aceitar.',
        false, jsonb_build_object('parceria_id', NEW.id), '/matches');
      RETURN NEW;
    END;
$function$;

create or replace function public.notificar_nova_solicitacao_publica() returns trigger
language plpgsql security definer set search_path = '' as $function$
    BEGIN
      IF NEW.corretor_id IS NOT NULL AND NEW.cliente_nome IS NOT NULL AND NEW.cliente_phone IS NOT NULL THEN
        INSERT INTO public.notificacoes (corretor_id, tipo, titulo, mensagem, lida, metadata, rota)
        VALUES (NEW.corretor_id, 'lead', 'Novo lead recebido!',
          COALESCE(NEW.cliente_nome,'Cliente') || ' entrou em contato pela sua página pública.',
          false, jsonb_build_object('solicitacao_id', NEW.id), '/solicitacoes');
      END IF;
      RETURN NEW;
    END;
$function$;

create or replace function public.notificar_novo_match() returns trigger
language plpgsql security definer set search_path = '' as $function$
    DECLARE
      v_corretor_imovel uuid;
      v_corretor_sol uuid;
      v_titulo_imovel text;
      v_nome_cliente text;
    BEGIN
      SELECT corretor_id, titulo INTO v_corretor_imovel, v_titulo_imovel
        FROM public.imoveis WHERE id = NEW.imovel_id;
      SELECT corretor_id, cliente_nome INTO v_corretor_sol, v_nome_cliente
        FROM public.solicitacoes WHERE id = NEW.solicitacao_id;

      IF v_corretor_imovel IS NOT NULL THEN
        INSERT INTO public.notificacoes (corretor_id, tipo, titulo, mensagem, lida, metadata, rota)
        VALUES (v_corretor_imovel, 'match', 'Novo match externo!',
          'Seu imóvel "' || COALESCE(v_titulo_imovel,'') || '" gerou um match com score ' || NEW.score || '%.',
          false, jsonb_build_object('match_id', NEW.id, 'score', NEW.score), '/matches');
      END IF;

      IF v_corretor_sol IS NOT NULL AND v_corretor_sol != v_corretor_imovel THEN
        INSERT INTO public.notificacoes (corretor_id, tipo, titulo, mensagem, lida, metadata, rota)
        VALUES (v_corretor_sol, 'match', 'Novo match para seu cliente!',
          'A solicitação de ' || COALESCE(v_nome_cliente,'cliente') || ' gerou um match com score ' || NEW.score || '%.',
          false, jsonb_build_object('match_id', NEW.id, 'score', NEW.score), '/matches');
      END IF;
      RETURN NEW;
    END;
$function$;

-- 3. Chat por parceria
create function privado.participo_da_parceria(p_parceria uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_parceria is not null and exists (
    select 1 from public.parcerias p
    where p.id = p_parceria
      and (select auth.uid()) in (p.corretor_proponente_id, p.corretor_receptor_id))
$$;
revoke execute on function privado.participo_da_parceria(uuid) from public, anon;
grant execute on function privado.participo_da_parceria(uuid) to authenticated, service_role;

-- Invoker (como tg_pessoa_org): current_user precisa ser o papel de quem grava;
-- a negociacao e lida pela RLS de quem grava (a propria).
create function privado.tg_mensagem_validar() returns trigger
language plpgsql set search_path = '' as $
declare
  v_parceria_neg uuid;
  v_plataforma boolean := current_user not in ('authenticated', 'anon');
begin
  if tg_op = 'INSERT' then
    if new.negociacao_id is not null then
      select parceria_id into v_parceria_neg from public.negociacoes where id = new.negociacao_id;
      if new.parceria_id is null then
        new.parceria_id := v_parceria_neg;
      elsif v_parceria_neg is not null and v_parceria_neg <> new.parceria_id then
        raise exception 'A mensagem aponta para uma parceria diferente da negociacao.' using errcode = '42501';
      end if;
    end if;
    if new.parceria_id is null and new.negociacao_id is null then
      raise exception 'Mensagem sem parceria nem negociacao.' using errcode = '23514';
    end if;
    return new;
  end if;

  if not v_plataforma and (
       new.conteudo is distinct from old.conteudo
       or new.remetente_id is distinct from old.remetente_id
       or new.parceria_id is distinct from old.parceria_id
       or new.negociacao_id is distinct from old.negociacao_id
       or new.tipo is distinct from old.tipo
       or new.arquivo_url is distinct from old.arquivo_url
       or new.created_at is distinct from old.created_at
       or new.corretor_id is distinct from old.corretor_id) then
    raise exception 'Mensagem gravada nao pode ser alterada (so lida e fixada).' using errcode = '42501';
  end if;
  return new;
end $$;
revoke execute on function privado.tg_mensagem_validar() from public, anon, authenticated;

create trigger trg_mensagens_validar before insert or update on public.mensagens
  for each row execute function privado.tg_mensagem_validar();

create policy mensagens_restr_inserir on public.mensagens as restrictive
  for insert to authenticated
  with check (
    remetente_id = (select auth.uid())
    and (privado.participo_da_parceria(parceria_id)
         or (parceria_id is null and exists (
               select 1 from public.negociacoes n
               where n.id = negociacao_id and n.corretor_id = (select auth.uid()))))
  );

create policy mensagens_restr_apagar on public.mensagens as restrictive
  for delete to authenticated
  using (false);

create index if not exists mensagens_parceria_created_idx on public.mensagens (parceria_id, created_at);
