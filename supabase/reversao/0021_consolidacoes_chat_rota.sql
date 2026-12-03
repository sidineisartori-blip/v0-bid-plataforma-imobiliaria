-- Reversao da 0021. Notificacoes: so as linhas que ainda tem metadata.redirect
-- (as antigas) voltam a rota NULL — as gravadas depois da 0021 nao tem
-- redirect e ficam com rota. Mensagens gravadas depois ficam.
drop policy if exists mensagens_restr_apagar on public.mensagens;
drop policy if exists mensagens_restr_inserir on public.mensagens;
drop trigger if exists trg_mensagens_validar on public.mensagens;
drop function if exists privado.tg_mensagem_validar();
drop function if exists privado.participo_da_parceria(uuid);
drop index if exists public.mensagens_parceria_created_idx;

update public.notificacoes set rota = null
where metadata ? 'redirect' and rota = metadata ->> 'redirect';

create or replace function public.notificar_creci_status() returns trigger
language plpgsql security definer set search_path = '' as $function$
    BEGIN
      IF OLD.creci_status IS DISTINCT FROM NEW.creci_status THEN
        IF NEW.creci_status = 'ativo' THEN
          INSERT INTO public.notificacoes (corretor_id, tipo, titulo, mensagem, lida, metadata)
          VALUES (NEW.id, 'sistema', 'CRECI aprovado!',
            'Seu credenciamento foi aprovado pela equipe BID. Bem-vindo à plataforma!',
            false, jsonb_build_object('redirect', '/credenciamento'));
        ELSIF NEW.creci_status = 'suspenso' THEN
          INSERT INTO public.notificacoes (corretor_id, tipo, titulo, mensagem, lida, metadata)
          VALUES (NEW.id, 'sistema', 'Credenciamento suspenso',
            'Seu credenciamento foi suspenso. Entre em contato com o suporte.',
            false, jsonb_build_object('redirect', '/credenciamento'));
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
      INSERT INTO public.notificacoes (corretor_id, tipo, titulo, mensagem, lida, metadata)
      VALUES (NEW.corretor_receptor_id, 'parceria', 'Proposta de parceria recebida!',
        COALESCE(v_nome_proponente,'Um corretor') || ' propôs uma parceria com você. Acesse Matches para aceitar.',
        false, jsonb_build_object('parceria_id', NEW.id, 'redirect', '/matches'));
      RETURN NEW;
    END;
$function$;

create or replace function public.notificar_nova_solicitacao_publica() returns trigger
language plpgsql security definer set search_path = '' as $function$
    BEGIN
      IF NEW.corretor_id IS NOT NULL AND NEW.cliente_nome IS NOT NULL AND NEW.cliente_phone IS NOT NULL THEN
        INSERT INTO public.notificacoes (corretor_id, tipo, titulo, mensagem, lida, metadata)
        VALUES (NEW.corretor_id, 'lead', 'Novo lead recebido!',
          COALESCE(NEW.cliente_nome,'Cliente') || ' entrou em contato pela sua página pública.',
          false, jsonb_build_object('solicitacao_id', NEW.id, 'redirect', '/solicitacoes'));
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
        INSERT INTO public.notificacoes (corretor_id, tipo, titulo, mensagem, lida, metadata)
        VALUES (v_corretor_imovel, 'match', 'Novo match externo!',
          'Seu imóvel "' || COALESCE(v_titulo_imovel,'') || '" gerou um match com score ' || NEW.score || '%.',
          false, jsonb_build_object('match_id', NEW.id, 'score', NEW.score, 'redirect', '/matches'));
      END IF;

      IF v_corretor_sol IS NOT NULL AND v_corretor_sol != v_corretor_imovel THEN
        INSERT INTO public.notificacoes (corretor_id, tipo, titulo, mensagem, lida, metadata)
        VALUES (v_corretor_sol, 'match', 'Novo match para seu cliente!',
          'A solicitação de ' || COALESCE(v_nome_cliente,'cliente') || ' gerou um match com score ' || NEW.score || '%.',
          false, jsonb_build_object('match_id', NEW.id, 'score', NEW.score, 'redirect', '/matches'));
      END IF;
      RETURN NEW;
    END;
$function$;
