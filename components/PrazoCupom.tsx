"use client";

import { Clock, Zap } from "lucide-react";
import { useEffect, useState } from "react";

const FORMATO_VALIDADE = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

function formatarTempo(ms: number): string {
  const segundos = Math.max(0, Math.ceil(ms / 1000));
  const dias = Math.floor(segundos / 86400);
  const horas = Math.floor((segundos % 86400) / 3600);
  const minutos = Math.floor((segundos % 3600) / 60);
  const resto = segundos % 60;
  const dois = (numero: number) => String(numero).padStart(2, "0");
  return dias > 0 ? `${dias}d ${dois(horas)}h ${dois(minutos)}m` : `${dois(horas)}:${dois(minutos)}:${dois(resto)}`;
}

/**
 * Uma linha só para o prazo: data de validade, contagem regressiva nos
 * relâmpago e aviso discreto quando falta menos de 1 hora.
 */
export default function PrazoCupom({
  validade,
  relampago,
  expirado,
}: {
  validade?: string;
  relampago: boolean;
  expirado: boolean;
}) {
  const fim = validade ? Date.parse(validade) : NaN;
  const temFim = Number.isFinite(fim);
  const [restante, setRestante] = useState<number | null>(null);

  useEffect(() => {
    if (!temFim || expirado) {
      setRestante(null);
      return;
    }
    const atualizar = () => setRestante(Math.max(0, fim - Date.now()));
    atualizar();
    // Contagem por segundo só nos relâmpago; nos demais basta conferir a cada 30s.
    const intervalo = window.setInterval(atualizar, relampago ? 1000 : 30000);
    return () => window.clearInterval(intervalo);
  }, [fim, temFim, expirado, relampago]);

  const base = "flex min-w-0 items-center gap-1.5 text-xs";

  if (!temFim) {
    return <p className={`${base} text-text-muted`}>{relampago ? "Relâmpago · prazo não informado" : "Sem validade informada"}</p>;
  }

  const dataFormatada = FORMATO_VALIDADE.format(new Date(fim)).replace(",", " às");

  if (expirado || restante === 0) {
    return <p className={`${base} text-text-muted`}>Expirou em {dataFormatada}</p>;
  }

  if (relampago && restante !== null) {
    const urgente = restante <= 600000;
    return (
      <p className={`${base} whitespace-nowrap font-semibold ${urgente ? "text-danger" : "text-gold"}`} role="timer">
        <Zap aria-hidden="true" size={13} strokeWidth={2.2} className="shrink-0" />
        <span>
          Termina em <span className="font-mono tabular-nums">{formatarTempo(restante)}</span>
        </span>
      </p>
    );
  }

  if (restante !== null && restante <= 3600000) {
    return (
      <p className={`${base} font-semibold text-danger`} role="status">
        <Clock aria-hidden="true" size={13} strokeWidth={2.2} className="shrink-0" />
        Vence em {Math.ceil(restante / 60000)} min
      </p>
    );
  }

  return (
    <p className={`${base} text-text-muted`}>
      <Clock aria-hidden="true" size={13} strokeWidth={2} className="shrink-0" />
      <span className="truncate">Até {dataFormatada}</span>
    </p>
  );
}
