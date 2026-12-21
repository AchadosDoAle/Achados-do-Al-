"use client";

import { useEffect, useState } from "react";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { consultarBlackFridayAtiva } from "@/lib/black-friday-config";

export { CHAVE_BLACK_FRIDAY } from "@/lib/black-friday-config";

// Uma única consulta por visita, compartilhada por todos os cards da página.
let consultaCompartilhada: Promise<boolean> | null = null;

function blackFridayAtivaNoNavegador() {
  if (!consultaCompartilhada) {
    consultaCompartilhada = consultarBlackFridayAtiva(criarClienteNavegador()).catch(() => false);
  }
  return consultaCompartilhada;
}

export function definirBlackFridayLocal(ativo: boolean) {
  consultaCompartilhada = Promise.resolve(ativo);
}

export function useBlackFridayAtiva() {
  const [ativa, setAtiva] = useState(false);
  useEffect(() => {
    let montado = true;
    void blackFridayAtivaNoNavegador().then((valor) => {
      if (montado) setAtiva(valor);
    });
    return () => { montado = false; };
  }, []);
  return ativa;
}
