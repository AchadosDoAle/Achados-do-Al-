"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { criarClienteNavegador } from "@/lib/supabase/client";

// Cada atualização pede a página de novo ao servidor. O Agente publica centenas de ofertas por
// dia; sem este intervalo, toda aba aberta recarregaria a cada oferta e gastaria processamento.
const INTERVALO_MINIMO_MS = 60_000;
// Página guardada mais velha que isto é trocada pela nova assim que ela fica pronta.
const IDADE_MAXIMA_MS = 90_000;
const ESPERA_PAGINA_NOVA_MS = 3_000;

function paginaGuardadaEstaVelha() {
  const marca = document.querySelector<HTMLElement>("[data-gerada-em]");
  const geradaEm = Number(marca?.dataset.geradaEm);
  return Boolean(geradaEm) && Date.now() - geradaEm > IDADE_MAXIMA_MS;
}

/**
 * Mantém as vitrines públicas sincronizadas com o Supabase.
 *
 * Quando ofertas ou cupons mudam, fazemos um router.refresh(), no máximo uma vez por
 * minuto e só com a aba visível. Isso pede novamente os Server Components sem recarregar
 * a página inteira e preserva o estado local dos componentes Client (filtros, posição da
 * tela etc.) sempre que possível.
 *
 * As páginas guardadas prontas (ver MarcaDeGeracao) entregam a versão antiga ao primeiro
 * visitante depois de um período sem visitas, enquanto a nova é montada. Nesse caso,
 * pedimos a página mais uma vez, alguns segundos depois.
 */
export default function LivePublicUpdates() {
  const pathname = usePathname();
  const router = useRouter();
  const ultimaAtualizacao = useRef(0);

  useEffect(() => {
    // O painel administrativo já controla o próprio estado. Evitamos uma
    // atualização remota no meio de formulários de edição/cadastro.
    if (pathname.startsWith("/admin") || pathname.startsWith("/login")) {
      return;
    }

    const supabase = criarClienteNavegador();
    let agendada: ReturnType<typeof setTimeout> | null = null;
    let conferencia: ReturnType<typeof setTimeout> | null = null;
    let pendente = false;
    // A página acabou de chegar: conta como atualizada agora.
    ultimaAtualizacao.current = Date.now();

    function conferirIdade() {
      if (conferencia) clearTimeout(conferencia);
      conferencia = setTimeout(() => {
        if (document.visibilityState === "visible" && paginaGuardadaEstaVelha()) router.refresh();
      }, ESPERA_PAGINA_NOVA_MS);
    }

    function atualizar() {
      pendente = false;
      // Também avisamos componentes 100% client-side (como Favoritos), que
      // não são recarregados apenas pela nova árvore de Server Components.
      window.dispatchEvent(new CustomEvent("achado:conteudo-atualizado"));
      ultimaAtualizacao.current = Date.now();
      router.refresh();
      conferirIdade();
    }

    function agendarAtualizacao() {
      if (agendada) return;
      const espera = Math.max(0, ultimaAtualizacao.current + INTERVALO_MINIMO_MS - Date.now());
      agendada = setTimeout(() => {
        agendada = null;
        // Com a aba escondida, a atualização fica para quando a pessoa voltar.
        if (document.visibilityState === "visible") atualizar();
        else pendente = true;
      }, espera);
    }

    const canal = supabase
      .channel("achado-site-publico-v1")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "offers" },
        agendarAtualizacao
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "coupons" },
        agendarAtualizacao
      )
      .subscribe();

    // Se o celular/notebook ficou em segundo plano e a conexão realtime caiu,
    // atualizar ao voltar para a aba garante que a vitrine não fique antiga.
    function aoVoltar() {
      if (document.visibilityState !== "visible") return;
      if (pendente || Date.now() - ultimaAtualizacao.current > INTERVALO_MINIMO_MS) atualizar();
    }

    conferirIdade();
    document.addEventListener("visibilitychange", aoVoltar);
    window.addEventListener("focus", aoVoltar);

    return () => {
      if (agendada) clearTimeout(agendada);
      if (conferencia) clearTimeout(conferencia);
      document.removeEventListener("visibilitychange", aoVoltar);
      window.removeEventListener("focus", aoVoltar);
      void supabase.removeChannel(canal);
    };
  }, [pathname, router]);

  return null;
}
