"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { Archive, Loader2, RotateCcw, Sparkles, TimerOff, X } from "lucide-react";
import type { ItemPrevia, PlanoComando } from "@/lib/ia-comandos";

/** Avisado às listas do painel depois que um comando altera dados. */
export const EVENTO_IA_ALTEROU = "admin:ia-alterou";

type Resposta = { plano: PlanoComando; itens: ItemPrevia[]; total: number };

const EXEMPLOS = [
  "Arquivar as ofertas de sexta-feira para trás",
  "Arquivar as ofertas vencidas da Shopee",
  "Restaurar as ofertas arquivadas ontem",
  "Arquivar os cupons vencidos",
];

const ROTULO_ACAO = {
  arquivar: { verbo: "Arquivar", feito: "arquivad", icone: Archive },
  restaurar: { verbo: "Restaurar", feito: "restaurad", icone: RotateCcw },
  expirar: { verbo: "Expirar", feito: "expirad", icone: TimerOff },
} as const;

const ROTULO_STATUS: Record<string, string> = {
  rascunho: "Rascunho", pronta_para_revisar: "Revisar", aprovada: "Aprovada", publicada: "Publicada",
  enviada_whatsapp: "WhatsApp", agendada: "Agendada", expirada: "Expirada", arquivada: "Arquivada",
  ativo: "Ativo", vencido: "Vencido", arquivado: "Arquivado",
};

function dataCurta(valor: string | null) {
  if (!valor) return "";
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "2-digit" }).format(d);
}

export default function ComandoIA() {
  const pathname = usePathname();
  const tela = pathname?.startsWith("/admin/cupons") ? "cupons" : "ofertas";
  const [comando, setComando] = useState("");
  const [abertoMobile, setAbertoMobile] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [executando, setExecutando] = useState(false);
  const [erro, setErro] = useState("");
  const [resposta, setResposta] = useState<Resposta | null>(null);
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const [concluido, setConcluido] = useState("");
  const [focado, setFocado] = useState(false);
  const campoDesktop = useRef<HTMLInputElement>(null);
  const campoMobile = useRef<HTMLInputElement>(null);

  const painelAberto = carregando || Boolean(erro || resposta || concluido);

  // Ctrl+K (ou ⌘K) abre o campo de qualquer aba.
  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (window.matchMedia("(max-width: 860px)").matches) {
          setAbertoMobile(true);
          window.setTimeout(() => campoMobile.current?.focus(), 30);
        } else campoDesktop.current?.focus();
      }
      if (e.key === "Escape") fechar();
    }
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  });

  useEffect(() => {
    if (abertoMobile) campoMobile.current?.focus();
  }, [abertoMobile]);

  function fechar() {
    if (executando) return;
    setResposta(null);
    setErro("");
    setConcluido("");
  }

  async function enviar(e?: FormEvent, texto = comando) {
    e?.preventDefault();
    const pedido = texto.trim();
    if (pedido.length < 3 || carregando) return;
    setComando(pedido);
    setCarregando(true);
    setErro("");
    setConcluido("");
    setResposta(null);
    try {
      const r = await fetch("/api/admin/ia/comando", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ comando: pedido, tela }),
      });
      const dados = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(dados.erro || "Não consegui interpretar o comando.");
      setResposta(dados);
      setSelecionados(new Set((dados.itens as ItemPrevia[]).map((i) => i.id)));
    } catch (falha) {
      setErro((falha as Error).message);
    } finally {
      setCarregando(false);
    }
  }

  async function confirmar() {
    if (!resposta || resposta.plano.acao === "nenhuma" || selecionados.size === 0) return;
    setExecutando(true);
    setErro("");
    try {
      const r = await fetch("/api/admin/ia/executar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alvo: resposta.plano.alvo, acao: resposta.plano.acao, ids: [...selecionados] }),
      });
      const dados = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(dados.erro || "Não foi possível aplicar a ação.");
      const n = Number(dados.alterados ?? 0);
      const rot = ROTULO_ACAO[resposta.plano.acao];
      const nome = resposta.plano.alvo === "cupons" ? (n === 1 ? "cupom" : "cupons") : n === 1 ? "oferta" : "ofertas";
      const sufixo = resposta.plano.alvo === "cupons" ? (n === 1 ? "o" : "os") : n === 1 ? "a" : "as";
      setConcluido(`Pronto: ${n.toLocaleString("pt-BR")} ${nome} ${rot.feito}${sufixo}.`);
      setResposta(null);
      setComando("");
      window.dispatchEvent(new CustomEvent(EVENTO_IA_ALTEROU, { detail: { alvo: resposta.plano.alvo } }));
    } catch (falha) {
      setErro((falha as Error).message);
    } finally {
      setExecutando(false);
    }
  }

  function alternar(id: string) {
    setSelecionados((atual) => {
      const novo = new Set(atual);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });
  }

  const plano = resposta?.plano;
  const acao = plano && plano.acao !== "nenhuma" ? ROTULO_ACAO[plano.acao] : null;
  const nomeAlvo = plano?.alvo === "cupons" ? "cupons" : "ofertas";
  const todosMarcados = resposta ? resposta.itens.length > 0 && selecionados.size === resposta.itens.length : false;
  const textoBotao = useMemo(() => {
    if (!acao) return "";
    const n = selecionados.size;
    const nome = plano?.alvo === "cupons" ? (n === 1 ? "cupom" : "cupons") : n === 1 ? "oferta" : "ofertas";
    return `${acao.verbo} ${n.toLocaleString("pt-BR")} ${nome}`;
  }, [acao, selecionados, plano]);

  const formulario = (ref: React.RefObject<HTMLInputElement>, id: string) => (
    <form className="ia-cmd-form" onSubmit={enviar} role="search">
      <Sparkles className="ia-cmd-icone" size={16} aria-hidden="true" />
      <label htmlFor={id} className="sr-only">Comando de IA</label>
      <input
        id={id}
        ref={ref}
        value={comando}
        onChange={(e) => setComando(e.target.value)}
        onFocus={() => setFocado(true)}
        onBlur={() => setFocado(false)}
        placeholder="Peça à IA: arquivar ofertas de sexta para trás…"
        autoComplete="off"
        enterKeyHint="send"
        maxLength={500}
        disabled={carregando || executando}
      />
      {carregando ? (
        <Loader2 className="ia-cmd-girando" size={16} aria-label="Interpretando" />
      ) : (
        <kbd className="ia-cmd-atalho" aria-hidden="true">Ctrl K</kbd>
      )}
      <button type="submit" className="sr-only">Enviar comando</button>
      {focado && !comando && !painelAberto && (
        <div className="ia-cmd-sugestoes" role="listbox" aria-label="Exemplos de comando">
          <span>Experimente:</span>
          {EXEMPLOS.map((ex) => (
            <button
              key={ex}
              type="button"
              role="option"
              aria-selected="false"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => void enviar(undefined, ex)}
            >
              {ex}
            </button>
          ))}
        </div>
      )}
    </form>
  );

  return (
    <>
      <div className="ia-cmd-desktop">{formulario(campoDesktop, "comando-ia")}</div>

      <button
        type="button"
        className="ia-cmd-botao-mobile"
        aria-label={abertoMobile ? "Fechar comandos de IA" : "Abrir comandos de IA"}
        aria-expanded={abertoMobile}
        onClick={() => setAbertoMobile((v) => !v)}
      >
        {abertoMobile ? <X size={18} /> : <Sparkles size={18} />}
      </button>

      {abertoMobile && <div className="ia-cmd-linha-mobile">{formulario(campoMobile, "comando-ia-mobile")}</div>}

      {painelAberto && createPortal(
        // Fora do cabeçalho (que cria um contexto de empilhamento) para ficar acima de tudo.
        <div className="admin-area-portal">
          <div className="ia-cmd-fundo" onClick={fechar} aria-hidden="true" />
          <section className="ia-cmd-painel" role="dialog" aria-modal="false" aria-label="Resultado do comando de IA">
            <header className="ia-cmd-painel-topo">
              <span className="ia-cmd-selo"><Sparkles size={13} aria-hidden="true" /> Comando de IA</span>
              <button type="button" onClick={fechar} aria-label="Fechar" disabled={executando}><X size={17} /></button>
            </header>

            {carregando && (
              <div className="ia-cmd-estado">
                <Loader2 className="ia-cmd-girando" size={18} aria-hidden="true" /> Entendendo “{comando}”…
              </div>
            )}

            {erro && <p className="ia-cmd-erro">{erro}</p>}

            {concluido && <p className="ia-cmd-ok">{concluido} Dá para desfazer pedindo “restaurar…”.</p>}

            {resposta && plano && (
              <>
                <p className="ia-cmd-resumo">{plano.resumo}</p>
                {plano.pergunta && <p className="ia-cmd-pergunta">{plano.pergunta}</p>}

                {acao && !plano.pergunta && (
                  resposta.itens.length === 0 ? (
                    <p className="ia-cmd-vazio">Não encontrei {nomeAlvo} com esse filtro. Nada foi alterado.</p>
                  ) : (
                    <>
                      <div className="ia-cmd-contagem">
                        <span>
                          {resposta.total.toLocaleString("pt-BR")} {nomeAlvo} encontrad{plano.alvo === "cupons" ? "os" : "as"}
                          {resposta.total > resposta.itens.length ? ` (mostrando ${resposta.itens.length})` : ""}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelecionados(todosMarcados ? new Set() : new Set(resposta.itens.map((i) => i.id)))}
                        >
                          {todosMarcados ? "Desmarcar todas" : "Marcar todas"}
                        </button>
                      </div>
                      <ul className="ia-cmd-lista">
                        {resposta.itens.map((item) => (
                          <li key={item.id}>
                            <label>
                              <input type="checkbox" checked={selecionados.has(item.id)} onChange={() => alternar(item.id)} />
                              {item.imagem ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={item.imagem} alt="" loading="lazy" />
                              ) : (
                                <span className="ia-cmd-sem-foto" aria-hidden="true" />
                              )}
                              <span className="ia-cmd-item-texto">
                                <strong>{item.titulo}</strong>
                                <small>
                                  {[item.detalhe, dataCurta(item.data), ROTULO_STATUS[item.status] ?? item.status].filter(Boolean).join(" · ")}
                                </small>
                              </span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    </>
                  )
                )}

                <div className="ia-cmd-acoes">
                  <button type="button" className="ia-cmd-cancelar" onClick={fechar} disabled={executando}>
                    {acao && resposta.itens.length > 0 && !plano.pergunta ? "Cancelar" : "Fechar"}
                  </button>
                  {acao && resposta.itens.length > 0 && !plano.pergunta && (
                    <button
                      type="button"
                      className="admin-action ia-cmd-confirmar"
                      onClick={confirmar}
                      disabled={executando || selecionados.size === 0}
                    >
                      {executando ? <Loader2 className="ia-cmd-girando" size={16} aria-hidden="true" /> : <acao.icone size={16} aria-hidden="true" />}
                      {textoBotao}
                    </button>
                  )}
                </div>
              </>
            )}

            {(erro || concluido) && !resposta && (
              <div className="ia-cmd-exemplos">
                <span>Exemplos:</span>
                {EXEMPLOS.map((ex) => (
                  <button key={ex} type="button" onClick={() => void enviar(undefined, ex)}>{ex}</button>
                ))}
              </div>
            )}
          </section>
        </div>,
        document.body
      )}
    </>
  );
}
