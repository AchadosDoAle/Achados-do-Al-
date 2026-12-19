import { NextResponse } from "next/server";

/** Páginas HTML simples (sem layout do site) mostradas no fim do login da Meta. */

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

type Opcoes = {
  titulo: string;
  mensagem: string;
  ok: boolean;
  /** se houver, o navegador volta sozinho para o app desktop */
  voltarPara?: string;
  status?: number;
};

export function paginaResultado({ titulo, mensagem, ok, voltarPara, status = 200 }: Opcoes): NextResponse {
  const destino = voltarPara ? esc(voltarPara) : "";
  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<title>${esc(titulo)} · Achados do Alê</title>
${destino ? `<meta http-equiv="refresh" content="1;url=${destino}">` : ""}
<style>
  :root { color-scheme: dark light; }
  body { margin:0; min-height:100vh; display:grid; place-items:center; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
         background:#07111f; color:#e8edf5; }
  .card { max-width:420px; margin:24px; padding:32px 28px; border-radius:18px; background:#0e1b2e; border:1px solid #1f3150; text-align:center;
          box-shadow:0 20px 50px rgb(0 0 0 / .35); }
  .icone { width:56px; height:56px; margin:0 auto 16px; border-radius:50%; display:grid; place-items:center; font-size:28px; font-weight:700;
           background:${ok ? "rgb(245 185 66 / .16)" : "rgb(239 68 68 / .16)"}; color:${ok ? "#f5b942" : "#f87171"}; }
  h1 { font-size:20px; margin:0 0 8px; }
  p { margin:0; line-height:1.5; color:#a9b6c9; font-size:15px; }
  a.botao { display:inline-block; margin-top:20px; padding:10px 18px; border-radius:10px; background:#f5b942; color:#07111f; font-weight:600; text-decoration:none; }
  small { display:block; margin-top:14px; color:#6f7f96; font-size:12px; }
  @media (prefers-color-scheme: light) {
    body { background:#f7f5fb; color:#1b1530; }
    .card { background:#fff; border-color:#e6e0f3; box-shadow:0 20px 50px rgb(40 20 90 / .08); }
    p { color:#5a5370; } small { color:#8b84a0; }
    .icone { background:${ok ? "rgb(109 64 217 / .12)" : "rgb(239 68 68 / .12)"}; color:${ok ? "#6d40d9" : "#dc2626"}; }
    a.botao { background:#6d40d9; color:#fff; }
  }
</style>
</head>
<body>
  <main class="card" role="status">
    <div class="icone" aria-hidden="true">${ok ? "&#10003;" : "!"}</div>
    <h1>${esc(titulo)}</h1>
    <p>${esc(mensagem)}</p>
    ${destino ? `<a class="botao" href="${destino}">Voltar para o app</a><small>Se o app não abrir sozinho, clique no botão acima.</small>` : ""}
  </main>
</body>
</html>`;
  return new NextResponse(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, private",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
