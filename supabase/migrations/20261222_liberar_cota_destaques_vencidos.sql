-- Achado do Alê: oferta vencida deixa de ocupar vaga entre as 10 imperdíveis.
-- Executar UMA VEZ no SQL Editor do Supabase, depois de 20261221_dez_destaques_e_black_friday.sql.
-- Não apaga ofertas nem cupons: só desmarca o destaque de ofertas que já saíram da Home.

begin;

-- 1) Oferta expirada, arquivada ou com a validade vencida perde o destaque na hora,
--    venha a mudança do site, do app admin, do agente ou dos avisos de visitantes.
--    O nome do gatilho importa: em ordem alfabética, roda antes de "limitar" e "validar".
create or replace function public.encerrar_destaque_imperdivel()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.destaque_imperdivel is true and (
    new.status in ('expirada', 'arquivada')
    or new.validade_promocao < (now() at time zone 'America/Sao_Paulo')::date
  ) then
    new.destaque_imperdivel := false;
    new.destaque_ate := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_encerrar_destaque_imperdivel on public.offers;
create trigger trg_encerrar_destaque_imperdivel
before insert or update of status, validade_promocao, destaque_imperdivel, destaque_ate
on public.offers
for each row execute function public.encerrar_destaque_imperdivel();

-- 2) O limite de 10 conta só destaques que ainda valem. A validade vence sozinha
--    na virada do dia, sem gravação no banco, por isso também é conferida aqui.
--    Rascunhos e agendadas continuam reservando a vaga.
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
     and status not in ('expirada', 'arquivada')
     and (validade_promocao is null
          or validade_promocao >= (now() at time zone 'America/Sao_Paulo')::date)
     and id is distinct from new.id;

  if quantidade >= 10 then
    raise exception 'Limite de 10 ofertas imperdíveis atingido. Desmarque um destaque antes de continuar.';
  end if;

  return new;
end;
$$;

-- 3) Libera agora as vagas presas.
update public.offers
   set destaque_imperdivel = false,
       destaque_ate = null
 where destaque_imperdivel is true
   and (status in ('expirada', 'arquivada')
        or validade_promocao < (now() at time zone 'America/Sao_Paulo')::date
        or destaque_ate <= now());

commit;

-- Conferência: ofertas que continuam ocupando vaga (vazio = 10 vagas livres).
select titulo, status, validade_promocao,
       destaque_ate at time zone 'America/Sao_Paulo' as destaque_ate_brasilia
  from public.offers
 where destaque_imperdivel is true
 order by destaque_ate;
