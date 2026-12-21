-- Achado do Alê: carrossel com até 10 ofertas imperdíveis + chave da Black Friday.
-- Executar UMA VEZ no SQL Editor do Supabase. Não apaga ofertas, cupons nem destaques.
-- Enquanto este script não for executado, o site continua limitado a 5 destaques
-- e a Black Friday fica oculta (o botão do painel avisa que falta este passo).

begin;

-- 1) Até 10 ofertas imperdíveis ao mesmo tempo.
drop trigger if exists trg_limitar_cinco_destaques_imperdiveis on public.offers;
drop function if exists public.limitar_cinco_destaques_imperdiveis();

create or replace function public.limitar_destaques_imperdiveis()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  quantidade integer;
begin
  if new.destaque_imperdivel is not true then
    return new;
  end if;

  -- Destaque já vencido: a validação de prazo existente rejeita o valor.
  if new.destaque_ate is not null and new.destaque_ate <= now() then
    return new;
  end if;

  -- Serializa alterações concorrentes do carrossel.
  perform pg_advisory_xact_lock(20261016, 5);

  select count(*) into quantidade
    from public.offers
   where destaque_imperdivel is true
     and destaque_ate > now()
     and id is distinct from new.id;

  if quantidade >= 10 then
    raise exception 'Limite de 10 ofertas imperdíveis atingido. Desmarque um destaque antes de continuar.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_limitar_destaques_imperdiveis on public.offers;
create trigger trg_limitar_destaques_imperdiveis
before insert or update of destaque_imperdivel, destaque_ate
on public.offers
for each row execute function public.limitar_destaques_imperdiveis();

-- 2) Configurações simples do site (chave → ligado/desligado).
create table if not exists public.site_config (
  chave text primary key,
  ativo boolean not null default false,
  atualizado_em timestamptz not null default now()
);

alter table public.site_config enable row level security;

drop policy if exists "Todos leem configurações do site" on public.site_config;
create policy "Todos leem configurações do site" on public.site_config
for select to anon, authenticated using (true);

drop policy if exists "Administradores alteram configurações do site" on public.site_config;
create policy "Administradores alteram configurações do site" on public.site_config
for all to authenticated
using (public.is_admin()) with check (public.is_admin());

grant select on public.site_config to anon, authenticated;
grant insert, update on public.site_config to authenticated;

-- Black Friday começa DESLIGADA (reativar pelo painel em novembro).
insert into public.site_config (chave, ativo)
values ('black_friday', false)
on conflict (chave) do nothing;

commit;
