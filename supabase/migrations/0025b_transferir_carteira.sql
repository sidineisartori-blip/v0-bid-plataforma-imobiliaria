-- 0025b — Fase 3, Etapa 2: passar a carteira de um membro para outro (D5, RSK-54)
--
-- Dono ou gestor passa os registros que um membro tem NA ORGANIZACAO (ativo ou
-- que ja saiu) para outro membro ativo. Muda so o responsavel (corretor_id);
-- org_id nao muda (o gatilho tg_org_responsavel confere que o novo responsavel
-- e membro ativo da mesma org).
-- Ficam de fora (o retorno informa quantos):
--   * registros ligados a uma parceria (parceria_id preenchido), e
--   * imoveis e pedidos que estao numa parceria ainda aberta,
-- porque a parceria guarda os dois corretores e o termo foi aceito por eles.
-- Nada e apagado. Matching e comissoes nao mudam.
-- So aditiva. Reversao: supabase/reversao/0025b_transferir_carteira.sql

create function public.equipe_transferir_carteira(p_de uuid, p_para uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid;
  v_meu text;
  n int;
  v_res jsonb := '{}'::jsonb;
  v_total int := 0;
  v_fora int := 0;
begin
  select m.org_id into v_org from public.membros m where m.usuario_id = auth.uid() and m.status = 'ativo';
  v_meu := privado.meu_papel(v_org);
  if v_org is null or v_meu not in ('dono', 'gestor') then
    raise exception 'Somente dono ou gestor passa a carteira.' using errcode = '42501';
  end if;
  if p_de is null or p_para is null or p_de = p_para then
    raise exception 'Escolha outra pessoa para receber a carteira.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.membros where org_id = v_org and usuario_id = p_de) then
    raise exception 'Esta pessoa nao faz parte da equipe.' using errcode = 'P0001';
  end if;
  if not privado.eh_membro_ativo(v_org, p_para) then
    raise exception 'Quem recebe precisa estar ativo na equipe.' using errcode = 'P0001';
  end if;
  if v_meu = 'gestor' and exists (select 1 from public.membros where org_id = v_org and usuario_id = p_de and papel = 'dono') then
    raise exception 'Somente o dono passa a carteira de outro dono.' using errcode = '42501';
  end if;

  -- Imoveis e pedidos fora de parceria aberta
  update public.imoveis i set corretor_id = p_para
  where i.org_id = v_org and i.corretor_id = p_de
    and not exists (select 1 from public.matches mt join public.parcerias pa on pa.match_id = mt.id
                    where mt.imovel_id = i.id and pa.encerrado_em is null);
  get diagnostics n = row_count; v_res := v_res || jsonb_build_object('imoveis', n); v_total := v_total + n;

  update public.solicitacoes s set corretor_id = p_para
  where s.org_id = v_org and s.corretor_id = p_de
    and not exists (select 1 from public.matches mt join public.parcerias pa on pa.match_id = mt.id
                    where mt.solicitacao_id = s.id and pa.encerrado_em is null);
  get diagnostics n = row_count; v_res := v_res || jsonb_build_object('solicitacoes', n); v_total := v_total + n;

  update public.negociacoes set corretor_id = p_para where org_id = v_org and corretor_id = p_de and parceria_id is null;
  get diagnostics n = row_count; v_res := v_res || jsonb_build_object('negociacoes', n); v_total := v_total + n;

  update public.visitas set corretor_id = p_para where org_id = v_org and corretor_id = p_de and parceria_id is null;
  get diagnostics n = row_count; v_total := v_total + n;
  update public.propostas set corretor_id = p_para where org_id = v_org and corretor_id = p_de and parceria_id is null;
  get diagnostics n = row_count; v_total := v_total + n;
  update public.follow_ups set corretor_id = p_para where org_id = v_org and corretor_id = p_de;
  get diagnostics n = row_count; v_total := v_total + n;
  update public.contratos set corretor_id = p_para where org_id = v_org and corretor_id = p_de and parceria_id is null;
  get diagnostics n = row_count; v_res := v_res || jsonb_build_object('contratos', n); v_total := v_total + n;
  update public.interacoes set corretor_id = p_para where org_id = v_org and corretor_id = p_de and parceria_id is null;

  select (select count(*) from public.imoveis where org_id = v_org and corretor_id = p_de)
       + (select count(*) from public.solicitacoes where org_id = v_org and corretor_id = p_de)
       + (select count(*) from public.negociacoes where org_id = v_org and corretor_id = p_de)
       + (select count(*) from public.contratos where org_id = v_org and corretor_id = p_de)
    into v_fora;

  perform privado.publicar_evento('carteira.transferida',
    'carteira.transferida:' || p_de::text || ':' || p_para::text || ':' || extract(epoch from now())::text,
    v_org, 'membros', p_para, jsonb_build_object('de', p_de, 'para', p_para, 'por', auth.uid(), 'total', v_total) || v_res);

  return v_res || jsonb_build_object('total', v_total, 'ficaram', v_fora);
end $$;
revoke execute on function public.equipe_transferir_carteira(uuid, uuid) from public, anon;
grant execute on function public.equipe_transferir_carteira(uuid, uuid) to authenticated;
