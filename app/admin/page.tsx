"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { criarClienteNavegador } from "@/lib/supabase/client";
import ChaveBlackFriday from "@/components/admin/ChaveBlackFriday";
import LinkResgateShopee from "@/components/admin/LinkResgateShopee";

type MetricKey = "ofertasAtivas" | "cuponsAtivos" | "ofertasVencidas" | "cuponsVencidos" | "rascunhos" | "cuponsArquivados";
type Metrics = Record<MetricKey, number>;

const atalhos = [
  { href: "/admin/ofertas/nova", icone: "＋", titulo: "Publicar oferta", detalhe: "Cadastrar uma promoção", destaque: true },
  { href: "/admin/cupons/novo", icone: "🎟", titulo: "Publicar cupom", detalhe: "Cadastrar novo desconto", destaque: true },
  { href: "/admin/ofertas", icone: "▦", titulo: "Gerenciar ofertas", detalhe: "Editar, arquivar e republicar" },
  { href: "/admin/cupons", icone: "✂", titulo: "Gerenciar cupons", detalhe: "Compartilhar, vencer e arquivar" },
  { href: "/admin/relatorios", icone: "↗", titulo: "Relatórios", detalhe: "Visualizações e cliques" },
  { href: "/admin/seo", icone: "◎", titulo: "SEO e visibilidade", detalhe: "Indexação, sitemap e diagnóstico" },
  { href: "/admin/usuarios", icone: "♙", titulo: "Usuários", detalhe: "Acessos e permissões" },
  { href: "/admin/mercadolivre", icone: "◈", titulo: "Mercado Livre", detalhe: "Conta e autorização da API" },
];

const METRICAS: { key: MetricKey; titulo: string; icone: string; detalhe: string }[] = [
  { key: "ofertasAtivas", titulo: "Ofertas ativas", icone: "▣", detalhe: "Publicadas e dentro da validade" },
  { key: "cuponsAtivos", titulo: "Cupons ativos", icone: "🎟", detalhe: "Disponíveis para resgate" },
  { key: "ofertasVencidas", titulo: "Ofertas vencidas", icone: "◷", detalhe: "Precisam de revisão" },
  { key: "cuponsVencidos", titulo: "Cupons vencidos", icone: "⌛", detalhe: "Validade encerrada" },
  { key: "rascunhos", titulo: "Rascunhos", icone: "✎", detalhe: "Ainda não publicados" },
  { key: "cuponsArquivados", titulo: "Cupons arquivados", icone: "▤", detalhe: "Desativados no painel" },
];
const HOJE = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

export default function AdminHomePage() {
  const [metricas, setMetricas] = useState<Metrics>({
    ofertasAtivas: 0, cuponsAtivos: 0, ofertasVencidas: 0, cuponsVencidos: 0, rascunhos: 0, cuponsArquivados: 0,
  });
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;
    async function carregarMetricas() {
      const supabase = criarClienteNavegador();
      const [ofertasAtivas, cuponsAtivos, ofertasVencidas, cuponsVencidos, rascunhos, cuponsArquivados] = await Promise.all([
        supabase.from("offers").select("id", { count: "exact", head: true }).eq("status", "publicada").or(`validade_promocao.is.null,validade_promocao.gte.${HOJE}`),
        supabase.from("coupons").select("id", { count: "exact", head: true }).eq("ativo", true).or(`validade.is.null,validade.gte.${HOJE}`),
        supabase.from("offers").select("id", { count: "exact", head: true }).or(`status.eq.expirada,validade_promocao.lt.${HOJE}`),
        supabase.from("coupons").select("id", { count: "exact", head: true }).eq("ativo", true).lt("validade", HOJE),
        supabase.from("offers").select("id", { count: "exact", head: true }).eq("status", "rascunho"),
        supabase.from("coupons").select("id", { count: "exact", head: true }).eq("ativo", false),
      ]);
      if (!ativo) return;
      const respostas = [ofertasAtivas, cuponsAtivos, ofertasVencidas, cuponsVencidos, rascunhos, cuponsArquivados];
      if (respostas.some((resposta) => resposta.error)) {
        setErro("Não foi possível carregar todas as estatísticas. Atualize a página ou confira a conexão.");
      } else {
        setMetricas({
          ofertasAtivas: ofertasAtivas.count ?? 0, cuponsAtivos: cuponsAtivos.count ?? 0,
          ofertasVencidas: ofertasVencidas.count ?? 0, cuponsVencidos: cuponsVencidos.count ?? 0,
          rascunhos: rascunhos.count ?? 0, cuponsArquivados: cuponsArquivados.count ?? 0,
        });
      }
      setCarregando(false);
    }
    void carregarMetricas().catch(() => {
      if (ativo) { setErro("Não foi possível carregar as estatísticas. Confira a conexão."); setCarregando(false); }
    });
    return () => { ativo = false; };
  }, []);

  return (
    <div className="admin-dashboard space-y-8 pb-8">
      <section className="admin-hero overflow-hidden rounded-[26px] p-6 text-white shadow-sm sm:p-8">
        <div className="relative z-10 max-w-3xl">
          <p className="text-[11px] font-bold uppercase tracking-[.2em] text-white/65">Achados do Alê <span className="px-1 text-[#F5B942]">/</span> Administração</p>
          <h1 className="mt-3 font-display text-2xl font-bold sm:text-3xl">Seu painel de controle</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-white/75">Acompanhe suas publicações e acesse rapidamente as ferramentas de gestão.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/admin/ofertas/nova" className="admin-hero-primary">＋ Nova oferta</Link>
            <Link href="/admin/cupons/novo" className="admin-hero-secondary">＋ Novo cupom</Link>
          </div>
        </div>
        <div className="admin-hero-orb admin-hero-orb-one" aria-hidden="true" />
        <div className="admin-hero-orb admin-hero-orb-two" aria-hidden="true" />
      </section>

      <section aria-labelledby="admin-overview-title">
        <div className="admin-section-heading">
          <div><p className="admin-eyebrow">Indicadores</p><h2 id="admin-overview-title">Visão geral</h2><p>Contagens diretas do banco, sem baixar as listas completas.</p></div>
          <span className="admin-updated-label"><i /> Atualizado ao abrir</span>
        </div>
        {erro && <p role="alert" className="admin-inline-error">{erro}</p>}
        <div className="admin-metrics-grid">
          {METRICAS.map((m) => (
            <article key={m.key} className="admin-metric-card">
              <div className="admin-metric-top"><span className="admin-metric-icon" aria-hidden="true">{m.icone}</span><span className="admin-metric-dot" /></div>
              <p>{m.titulo}</p><strong>{carregando ? "…" : metricas[m.key].toLocaleString("pt-BR")}</strong><small>{m.detalhe}</small>
            </article>
          ))}
        </div>
      </section>

      <LinkResgateShopee />

      <ChaveBlackFriday />

      <section aria-labelledby="admin-shortcuts-title">
        <div className="admin-section-heading"><div><p className="admin-eyebrow">Navegação rápida</p><h2 id="admin-shortcuts-title">O que você deseja fazer?</h2></div></div>
        <div className="admin-shortcuts-grid">
          {atalhos.map((a) => (
            <Link key={a.href} href={a.href} className="admin-shortcut-card">
              <span className={`admin-shortcut-icon ${a.destaque ? "is-featured" : ""}`} aria-hidden="true">{a.icone}</span>
              <span className="admin-shortcut-copy"><strong>{a.titulo}</strong><small>{a.detalhe}</small></span>
              <span className="admin-shortcut-arrow" aria-hidden="true">↗</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
