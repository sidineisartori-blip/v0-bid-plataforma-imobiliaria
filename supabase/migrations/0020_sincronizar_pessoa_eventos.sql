-- 0020 — Fase 2, Etapa 6: sincronizacao pessoa <-> registros + eventos
-- negocio.fechado e demanda.criada (FASE-2-PLANO 1.6 e 2).
--
-- Sincronizacao (gatilho BEFORE UPDATE nos campos de contato de solicitacoes
-- e imoveis; roda depois de trg_*_pessoa, que liga registros sem pessoa):
--   * o telefone ou o documento novo coincide com OUTRA pessoa da org
--     (niveis 1 e 2 da associacao da Fase 1) -> o registro e religado a ela;
--   * a pessoa so esta ligada a este registro -> a pessoa recebe os dados novos
--     (nome, telefone, e-mail e, no imovel, documento). Campo esvaziado no
--     registro nao apaga o dado da pessoa;
--   * a pessoa esta ligada a outros registros -> a pessoa NAO muda; entra (ou
--     e atualizado) um item "dados_divergentes" em pessoas_revisao, com os
--     dados novos e o registro de origem, e o usuario decide.
-- As colunas antigas continuam sendo a fonte das telas: a pessoa nunca
-- sobrescreve o pedido/imovel. Falha na sincronizacao nunca derruba a gravacao.
--
-- Eventos (outbox da Fase 1, sem consumidor por enquanto):
--   * demanda.criada  -> AFTER INSERT em solicitacoes;
--   * negocio.fechado -> negociacao movida para Fechamento (um por parceria:
--     as duas negociacoes espelhadas dividem a chave de idempotencia).
--
-- So aditiva: 2 colunas opcionais em pessoas_revisao, check de status alargado
-- (3 valores novos), funcoes e gatilhos novos. Nenhum dado muda aqui.
-- Reversao: supabase/reversao/0020_sincronizar_pessoa_eventos.sql

alter table public.pessoas_revisao
  add column if not exists dados_novos jsonb,
  add column if not exists registro jsonb;

alter table public.pessoas_revisao drop constraint pessoas_revisao_status_check;
alter table public.pessoas_revisao add constraint pessoas_revisao_status_check
  check (status in ('pendente', 'mesma_pessoa', 'pessoas_diferentes', 'atualizado', 'mantido', 'separado'));

create index if not exists pessoas_revisao_pendente_pessoa_idx
  on public.pessoas_revisao (pessoa_id) where status = 'pendente';

-- Quantos registros de negocio apontam para a pessoa
create function privado.pessoa_contar_vinculos(p_pessoa uuid) returns int
language sql stable security definer set search_path = '' as $$
  select ((select count(*) from public.solicitacoes where pessoa_id = p_pessoa)
        + (select count(*) from public.imoveis where proprietario_pessoa_id = p_pessoa)
        + (select count(*) from public.contratos where pessoa_id = p_pessoa)
        + (select count(*) from public.fichas_cadastrais where pessoa_id = p_pessoa))::int
$$;
revoke execute on function privado.pessoa_contar_vinculos(uuid) from public, anon, authenticated;

create function privado.tg_sincronizar_pessoa() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  j jsonb := to_jsonb(new);
  o jsonb := to_jsonb(old);
  eh_imovel boolean := tg_table_name = 'imoveis';
  v_link text := case when eh_imovel then 'proprietario_pessoa_id' else 'pessoa_id' end;
  c_nome text := case when eh_imovel then 'prop_nome' else 'cliente_nome' end;
  c_tel text := case when eh_imovel then 'prop_whatsapp' else 'cliente_phone' end;
  c_email text := case when eh_imovel then 'prop_email' else 'cliente_email' end;
  v_pessoa uuid := (j ->> v_link)::uuid;
  v_nome text := nullif(btrim(j ->> c_nome), '');
  v_tel text := nullif(btrim(j ->> c_tel), '');
  v_email text := nullif(btrim(j ->> c_email), '');
  v_doc text := case when eh_imovel then nullif(btrim(j ->> 'prop_cpf_cnpj'), '') end;
  n_nome text := privado.normalizar_nome(v_nome);
  n_tel text := privado.normalizar_telefone(v_tel);
  n_doc text := privado.normalizar_documento(v_doc);
  p public.pessoas;
  v_outra uuid;
  v_registro jsonb := jsonb_build_object('tabela', tg_table_name, 'id', new.id);
  v_dados jsonb;
begin
  -- so quando os campos de contato mudaram, na mesma org e com a mesma pessoa
  if new.org_id is distinct from old.org_id or v_pessoa is null
     or v_pessoa is distinct from (o ->> v_link)::uuid then
    return new;
  end if;
  if (j ->> c_nome) is not distinct from (o ->> c_nome)
     and (j ->> c_tel) is not distinct from (o ->> c_tel)
     and (j ->> c_email) is not distinct from (o ->> c_email)
     and (not eh_imovel or (j ->> 'prop_cpf_cnpj') is not distinct from (o ->> 'prop_cpf_cnpj')) then
    return new;
  end if;

  select * into p from public.pessoas where id = v_pessoa;
  if not found or p.org_id is distinct from new.org_id then
    return new;
  end if;

  -- 1. mesmo documento de outra pessoa da org
  if n_doc is not null and n_doc is distinct from p.documento_norm then
    select id into v_outra from public.pessoas
    where org_id = new.org_id and documento_norm = n_doc and id <> v_pessoa
    order by created_at limit 1;
  end if;
  -- 2. mesmo telefone + mesmo nome completo de outra pessoa da org
  if v_outra is null and n_tel is not null and n_nome like '% %'
     and (n_tel is distinct from p.telefone_norm or n_nome is distinct from p.nome_norm) then
    select id into v_outra from public.pessoas
    where org_id = new.org_id and telefone_norm = n_tel and nome_norm = n_nome and id <> v_pessoa
    order by created_at limit 1;
  end if;
  if v_outra is not null then
    if eh_imovel then new.proprietario_pessoa_id := v_outra; else new.pessoa_id := v_outra; end if;
    return new;
  end if;

  -- nada diferente do que a pessoa ja tem
  if (n_nome is null or n_nome is not distinct from p.nome_norm)
     and (n_tel is null or n_tel is not distinct from p.telefone_norm)
     and (v_email is null or lower(v_email) is not distinct from lower(p.email))
     and (n_doc is null or n_doc is not distinct from p.documento_norm) then
    return new;
  end if;

  if privado.pessoa_contar_vinculos(v_pessoa) <= 1 then
    update public.pessoas set
      nome = coalesce(v_nome, nome),
      telefone = coalesce(v_tel, telefone),
      email = coalesce(v_email, email),
      documento = coalesce(v_doc, documento),
      tipo = case when length(n_doc) = 14 then 'PJ' when length(n_doc) = 11 then 'PF' else tipo end
    where id = v_pessoa;
    return new;
  end if;

  v_dados := jsonb_strip_nulls(jsonb_build_object('nome', v_nome, 'telefone', v_tel, 'email', v_email, 'documento', v_doc));
  update public.pessoas_revisao set dados_novos = v_dados, created_at = now()
  where pessoa_id = v_pessoa and status = 'pendente' and motivo = 'dados_divergentes' and registro = v_registro;
  if not found then
    insert into public.pessoas_revisao (org_id, responsavel_id, pessoa_id, motivo, candidatos, dados_novos, registro)
    values (new.org_id, new.corretor_id, v_pessoa, 'dados_divergentes', '[]'::jsonb, v_dados, v_registro);
  end if;
  return new;
exception when others then
  raise warning 'tg_sincronizar_pessoa (% %): %', tg_table_name, new.id, sqlerrm;
  return new;
end $$;
revoke execute on function privado.tg_sincronizar_pessoa() from public, anon, authenticated;

-- O nome com sufixo faz o gatilho rodar depois de trg_<tabela>_pessoa (ordem alfabetica)
create trigger trg_solicitacoes_pessoa_sincronizar
  before update of cliente_nome, cliente_phone, cliente_email on public.solicitacoes
  for each row execute function privado.tg_sincronizar_pessoa();
create trigger trg_imoveis_pessoa_sincronizar
  before update of prop_nome, prop_whatsapp, prop_email, prop_cpf_cnpj on public.imoveis
  for each row execute function privado.tg_sincronizar_pessoa();

-- demanda.criada
create function privado.tg_evento_demanda_criada() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin
    perform privado.publicar_evento('demanda.criada', 'demanda.criada:' || new.id, new.org_id, 'solicitacoes', new.id,
      jsonb_build_object('solicitacao_id', new.id, 'corretor_id', new.corretor_id, 'source', new.source,
                         'tipo_negocio', new.tipo_negocio, 'tipo_imovel', new.tipo_imovel, 'cidade', new.cidade,
                         'status', new.status, 'criada_por', (select auth.uid())));
  exception when others then
    begin
      insert into public.eventos_erros_publicacao (tipo, agregado, agregado_id, erro)
      values ('demanda.criada', 'solicitacoes', new.id, sqlerrm);
    exception when others then
      raise warning 'demanda.criada nao publicado (%): %', new.id, sqlerrm;
    end;
  end;
  return null;
end $$;
revoke execute on function privado.tg_evento_demanda_criada() from public, anon, authenticated;

create trigger trg_solicitacoes_evento_criada after insert on public.solicitacoes
  for each row execute function privado.tg_evento_demanda_criada();

-- negocio.fechado
create function privado.tg_evento_negocio_fechado() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_par public.parcerias;
begin
  if new.corretor_id is null
     or lower(btrim(coalesce(new.coluna, ''))) not in ('fechamento', 'concluido', 'concluído')
     or lower(btrim(coalesce(old.coluna, ''))) in ('fechamento', 'concluido', 'concluído') then
    return null;
  end if;
  begin
    if new.parceria_id is not null then
      select * into v_par from public.parcerias where id = new.parceria_id;
    end if;
    perform privado.publicar_evento('negocio.fechado',
      'negocio.fechado:' || coalesce(new.parceria_id, new.id),
      new.org_id,
      case when new.parceria_id is not null then 'parcerias' else 'negociacoes' end,
      coalesce(new.parceria_id, new.id),
      jsonb_build_object('negociacao_id', new.id, 'parceria_id', new.parceria_id, 'match_id', v_par.match_id,
                         'corretor_id', new.corretor_id,
                         'corretor_proponente_id', v_par.corretor_proponente_id,
                         'corretor_receptor_id', v_par.corretor_receptor_id,
                         'comissao_split', v_par.comissao_split,
                         'coluna_anterior', old.coluna, 'fechado_por', (select auth.uid())));
  exception when others then
    begin
      insert into public.eventos_erros_publicacao (tipo, agregado, agregado_id, erro)
      values ('negocio.fechado', 'negociacoes', new.id, sqlerrm);
    exception when others then
      raise warning 'negocio.fechado nao publicado (%): %', new.id, sqlerrm;
    end;
  end;
  return null;
end $$;
revoke execute on function privado.tg_evento_negocio_fechado() from public, anon, authenticated;

create trigger trg_negociacoes_evento_fechado after update of coluna on public.negociacoes
  for each row execute function privado.tg_evento_negocio_fechado();
