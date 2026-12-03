-- 0013 — Propostas e contrapropostas do cliente (Fase 2, Etapa 3)
--
-- * propostas: valor oferecido pelo cliente (ou contraproposta do proprietario)
--   por um imovel. Contraproposta = nova linha com proposta_anterior_id; a
--   anterior passa a 'contraproposta'. Lados alternam (cliente <-> proprietario).
-- * Status: enviada -> aceita | recusada | expirada | retirada | contraproposta.
--   Depois disso a proposta e historico: nada muda. Valor, autor, imovel e
--   cadeia nunca mudam depois de gravados (gatilho).
-- * Parceria: os dois corretores (com dados_liberados) leem a cadeia, registram
--   contraproposta e respondem (aceitar/recusar) — o comprador fica de um lado
--   e o proprietario do outro.
-- * Mesma transacao: linha em interacoes e evento proposta.criada (aviso ao
--   parceiro). Job diario marca como expirada a proposta com validade vencida.
-- Aditiva. Reversao: supabase/reversao/0013_propostas.sql

create table public.propostas (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid references public.organizacoes(id),
  corretor_id           uuid references public.corretores(id) on delete set null,
  created_by            uuid references public.corretores(id) on delete set null,
  pessoa_id             uuid references public.pessoas(id) on delete set null,
  solicitacao_id        uuid references public.solicitacoes(id) on delete set null,
  negociacao_id         uuid references public.negociacoes(id) on delete set null,
  parceria_id           uuid references public.parcerias(id) on delete set null,
  imovel_id             uuid not null references public.imoveis(id) on delete cascade,
  proposta_anterior_id  uuid references public.propostas(id) on delete set null,
  autor                 text not null default 'cliente' check (autor in ('cliente', 'proprietario')),
  valor                 numeric(14, 2) not null check (valor > 0),
  forma_pagamento       text check (forma_pagamento in ('a_vista', 'financiamento', 'fgts', 'permuta', 'consorcio', 'misto', 'outro')),
  condicoes             text,
  validade              date,
  status                text not null default 'enviada'
                          check (status in ('enviada', 'contraproposta', 'aceita', 'recusada', 'expirada', 'retirada')),
  motivo_resposta       text,
  respondida_em         timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  -- Vinculo com lead ou negocio e exigido pela API (aqui nao: apagar o negocio zera o vinculo)
  constraint propostas_org_id_com_responsavel check (corretor_id is null or org_id is not null)
);
create index propostas_org_id_idx on public.propostas (org_id);
create index propostas_corretor_idx on public.propostas (corretor_id, created_at desc);
create index propostas_parceria_idx on public.propostas (parceria_id);
create index propostas_solicitacao_idx on public.propostas (solicitacao_id);
create index propostas_negociacao_idx on public.propostas (negociacao_id);
create index propostas_imovel_idx on public.propostas (imovel_id);
create index propostas_pessoa_idx on public.propostas (pessoa_id);
create index propostas_abertas_validade_idx on public.propostas (validade) where status = 'enviada';
-- Uma proposta recebe no maximo uma contraproposta
create unique index propostas_uma_contraproposta on public.propostas (proposta_anterior_id) where proposta_anterior_id is not null;

create trigger trg_propostas_org before insert or update of org_id, corretor_id on public.propostas
  for each row execute function privado.tg_org_responsavel();
create trigger trg_propostas_updated_at before update on public.propostas
  for each row execute function public.update_updated_at();

-- Regras da cadeia e do status (vale para todos, inclusive service role)
create function privado.tg_proposta_validar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a public.propostas;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'enviada' then
      raise exception 'proposta nova entra como enviada' using errcode = 'check_violation';
    end if;
    if new.proposta_anterior_id is not null then
      select * into a from public.propostas where id = new.proposta_anterior_id for update;
      if not found then raise exception 'proposta anterior nao existe' using errcode = 'foreign_key_violation'; end if;
      -- So responde a proposta que enxerga (mesma regra da leitura)
      if (select auth.uid()) is not null
         and not (a.corretor_id = (select auth.uid())
                  or privado.tenho_papel(a.org_id, '{dono,gestor,assistente}')
                  or privado.sou_parte_da_parceria(a.parceria_id)) then
        raise exception 'proposta anterior nao existe' using errcode = 'foreign_key_violation';
      end if;
      if a.status <> 'enviada' then
        raise exception 'so cabe contraproposta a proposta em aberto' using errcode = 'check_violation';
      end if;
      if a.autor = new.autor then
        raise exception 'contraproposta vem do outro lado' using errcode = 'check_violation';
      end if;
      -- A contraproposta herda o negocio da anterior
      new.imovel_id      := a.imovel_id;
      new.solicitacao_id := coalesce(new.solicitacao_id, a.solicitacao_id);
      new.negociacao_id  := coalesce(new.negociacao_id, a.negociacao_id);
      new.parceria_id    := coalesce(new.parceria_id, a.parceria_id);
      new.pessoa_id      := coalesce(new.pessoa_id, a.pessoa_id);
    end if;
    return new;
  end if;

  -- UPDATE
  if new.valor is distinct from old.valor or new.autor is distinct from old.autor
     or new.imovel_id is distinct from old.imovel_id
     or new.proposta_anterior_id is distinct from old.proposta_anterior_id
     or new.forma_pagamento is distinct from old.forma_pagamento
     or new.condicoes is distinct from old.condicoes
     or new.created_by is distinct from old.created_by then
    raise exception 'proposta registrada nao muda: faca uma contraproposta' using errcode = 'check_violation';
  end if;
  -- Responsavel e vinculos: so a plataforma (redistribuicao, fusao de contatos) troca.
  -- Zerar e permitido: e o "on delete set null" quando o registro ligado e apagado.
  if (select auth.uid()) is not null and (
       (new.corretor_id is not null and new.corretor_id is distinct from old.corretor_id)
       or (new.solicitacao_id is not null and new.solicitacao_id is distinct from old.solicitacao_id)
       or (new.negociacao_id is not null and new.negociacao_id is distinct from old.negociacao_id)
       or (new.parceria_id is not null and new.parceria_id is distinct from old.parceria_id)
       or (new.pessoa_id is not null and new.pessoa_id is distinct from old.pessoa_id)
       or new.validade is distinct from old.validade) then
    raise exception 'responsavel e vinculos da proposta nao mudam' using errcode = 'check_violation';
  end if;
  if new.status is distinct from old.status then
    if old.status <> 'enviada' then
      raise exception 'proposta ja respondida' using errcode = 'check_violation';
    end if;
    new.respondida_em := coalesce(new.respondida_em, now());
  end if;
  return new;
end $$;
revoke execute on function privado.tg_proposta_validar() from public, anon, authenticated;

create trigger trg_propostas_validar before insert or update on public.propostas
  for each row execute function privado.tg_proposta_validar();

alter table public.propostas enable row level security;

create policy propostas_ler on public.propostas for select to authenticated
  using (corretor_id = (select auth.uid())
         or privado.tenho_papel(org_id, '{dono,gestor,assistente}')
         or privado.sou_parte_da_parceria(parceria_id));
create policy propostas_inserir on public.propostas for insert to authenticated
  with check (((corretor_id = (select auth.uid()) and privado.eh_membro_ativo(org_id, (select auth.uid())))
               or privado.tenho_papel(org_id, '{dono,gestor}'))
              and (parceria_id is null or privado.sou_parte_da_parceria(parceria_id)));
-- O outro lado da parceria responde (aceita/recusa); o gatilho impede mudar o conteudo
create policy propostas_alterar on public.propostas for update to authenticated
  using (corretor_id = (select auth.uid())
         or privado.tenho_papel(org_id, '{dono,gestor}')
         or privado.sou_parte_da_parceria(parceria_id))
  with check (parceria_id is null or privado.sou_parte_da_parceria(parceria_id)
              or privado.tenho_papel(org_id, '{dono,gestor}'));
create policy propostas_apagar on public.propostas for delete to authenticated
  using (privado.tenho_papel(org_id, '{dono}'));

-- Historico + evento + marca a anterior como contraproposta
create function privado.tg_proposta_registrar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_valor text; v_detalhe text; v_lado text;
begin
  v_valor := 'R$ ' || translate(to_char(new.valor, 'FM999,999,999,990.00'), ',.', '.,');
  v_lado := case new.autor when 'cliente' then 'do cliente' else 'do proprietário' end;

  if tg_op = 'INSERT' and new.proposta_anterior_id is not null then
    -- Fora do bloco de protecao: se falhar, a contraproposta tambem nao entra
    update public.propostas set status = 'contraproposta', respondida_em = now()
     where id = new.proposta_anterior_id and status = 'enviada';
  end if;

  begin
    if tg_op = 'INSERT' then
      v_detalhe := case when new.proposta_anterior_id is null then 'Proposta ' else 'Contraproposta ' end
                   || v_lado || ': ' || v_valor
                   || coalesce(' — válida até ' || to_char(new.validade, 'DD/MM/YYYY'), '');
    elsif new.status is distinct from old.status and new.status <> 'contraproposta' then
      v_detalhe := 'Proposta ' || v_lado || ' de ' || v_valor || ' ' || case new.status
        when 'aceita' then 'aceita'
        when 'recusada' then 'recusada'
        when 'expirada' then 'expirou'
        when 'retirada' then 'retirada'
        else new.status end
        || coalesce(' — ' || nullif(btrim(new.motivo_resposta), ''), '');
    else
      return null;
    end if;

    insert into public.interacoes (corretor_id, created_by, pessoa_id, solicitacao_id, negociacao_id, parceria_id,
                                   imovel_id, tipo, canal, resultado, detalhe, metadata, ocorreu_em)
    values (new.corretor_id, coalesce((select auth.uid()), new.created_by), new.pessoa_id, new.solicitacao_id,
            new.negociacao_id, new.parceria_id, new.imovel_id, 'proposta', 'sistema', new.status, v_detalhe,
            jsonb_build_object('proposta_id', new.id, 'valor', new.valor, 'autor', new.autor,
                               'proposta_anterior_id', new.proposta_anterior_id),
            now());

    if tg_op = 'INSERT' then
      perform privado.publicar_evento('proposta.criada', 'proposta.criada:' || new.id, new.org_id, 'propostas', new.id,
        jsonb_build_object('proposta_id', new.id, 'corretor_id', new.corretor_id, 'created_by', new.created_by,
                           'parceria_id', new.parceria_id, 'imovel_id', new.imovel_id, 'valor', new.valor,
                           'autor', new.autor, 'proposta_anterior_id', new.proposta_anterior_id));
    end if;
  exception when others then
    begin
      insert into public.eventos_erros_publicacao (tipo, agregado, agregado_id, erro)
      values ('proposta.' || lower(tg_op), 'propostas', new.id, sqlerrm);
    exception when others then
      raise warning 'propostas: registro de % falhou: %', new.id, sqlerrm;
    end;
  end;
  return null;
end $$;
revoke execute on function privado.tg_proposta_registrar() from public, anon, authenticated;

create trigger trg_propostas_registrar after insert or update of status on public.propostas
  for each row execute function privado.tg_proposta_registrar();

-- Validade vencida: marca como expirada todo dia (00:10 em Sao Paulo)
select cron.schedule('bid-propostas-expirar', '10 3 * * *',
  $$update public.propostas set status = 'expirada'
     where status = 'enviada' and validade < (now() at time zone 'America/Sao_Paulo')::date$$);
