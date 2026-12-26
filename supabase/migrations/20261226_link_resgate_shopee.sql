-- Link padrão do resgate de cupons da Shopee, editável na home do painel.
-- Só acrescenta uma coluna e uma linha de configuração; não mexe em ofertas.
begin;

alter table public.site_config add column if not exists valor text;

insert into public.site_config (chave, ativo, valor)
values ('shopee_resgate_cupom', true, 'https://s.shopee.com.br/5Av83Xc4XS')
on conflict (chave) do nothing;

commit;
