"use client";

import type { AnchorHTMLAttributes } from "react";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "onClick" | "onAuxClick" | "target" | "rel"> & {
  /** Rota própria que conta o clique e redireciona (/r/<id> ou /rc/<id>). */
  rota: string;
  /** Link da loja aberto sem redirecionamento; o clique é contado à parte. */
  direto?: string;
};

export default function LinkLoja({ rota, direto, children, ...resto }: Props) {
  function contar() {
    if (!direto) return;
    try {
      // "origem=site" mantém o mesmo valor que o redirecionamento grava nos relatórios.
      navigator.sendBeacon?.(`${rota}${rota.includes("?") ? "&" : "?"}origem=site`);
    } catch {
      // A contagem nunca pode impedir a abertura da loja.
    }
  }

  return (
    <a
      {...resto}
      href={direto ?? rota}
      target="_blank"
      rel="noopener noreferrer nofollow sponsored"
      onClick={contar}
      onAuxClick={(evento) => {
        if (evento.button === 1) contar();
      }}
    >
      {children}
    </a>
  );
}
