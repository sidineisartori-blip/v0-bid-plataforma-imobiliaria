-- 0049 — Pedidos de compradores/inquilinos em aberto no site da imobiliária (vitrine para proprietários).
-- Aditiva: só uma função nova. Devolve o resumo do pedido, sem telefone, e-mail,
-- sobrenome completo ou observações. Nenhuma tabela ou política muda.

create or replace function public.site_pedidos_abertos(p_slug text)
returns table (id uuid, nome text, tipo_negocio text, tipo_imovel text, cidade text, bairro text,
               quartos integer, valor_max numeric, criado_em timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.id,
         -- "Leticia R.": primeiro nome + inicial do último sobrenome
         initcap(split_part(trim(s.cliente_nome), ' ', 1))
           || case when position(' ' in trim(s.cliente_nome)) > 0
                   then ' ' || upper(left(regexp_replace(trim(s.cliente_nome), '^.*\s', ''), 1)) || '.'
                   else '' end,
         s.tipo_negocio, s.tipo_imovel, s.cidade,
         coalesce(nullif(s.bairro_desejado, ''), s.bairros_desejados[1]),
         s.quartos, s.valor_max, s.created_at
  from public.solicitacoes s
  join public.corretores c on c.id = s.corretor_id
  where c.slug = p_slug and c.is_active and c.site_ativo
    and s.status = 'ativa'
    and s.tipo_negocio in ('Comprar', 'Alugar')
    and coalesce(s.cliente_nome, '') !~* '(teste|\[hml\])'
  order by s.created_at desc
  limit 30
$$;
revoke all on function public.site_pedidos_abertos(text) from public;
grant execute on function public.site_pedidos_abertos(text) to anon, authenticated;
