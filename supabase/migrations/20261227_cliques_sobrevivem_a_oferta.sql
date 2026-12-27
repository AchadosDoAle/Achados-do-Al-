-- Rode ANTES de publicar a rotina /api/cron/limpar-armazenamento: sem isto, apagar a oferta apaga os cliques dela.
-- Apagar uma oferta antiga mantém os cliques dela nos relatórios, sem o vínculo com o produto.
alter table public.clicks drop constraint if exists clicks_offer_id_fkey;
alter table public.clicks add constraint clicks_offer_id_fkey
  foreign key (offer_id) references public.offers(id) on delete set null;
