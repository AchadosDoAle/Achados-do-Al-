import type { Metadata } from "next";
import Link from "next/link";
import BotaoSair from "@/components/admin/BotaoSair";
import AdminNavigation from "@/components/admin/AdminNavigation";
import ComandoIA from "@/components/admin/ComandoIA";

export const metadata: Metadata = {
  title: "Painel administrativo | Achados do Alê",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin-area min-h-screen w-full min-w-0 overflow-x-clip text-ink" style={{ colorScheme: "light" }}>
      <header className="admin-topbar sticky top-0 z-30 print:hidden">
        <div className="admin-topbar-inner">
          <Link href="/admin" className="admin-brand" aria-label="Achados do Alê, início do painel">
            <span className="admin-brand-mark" aria-hidden="true">A</span>
            <span className="min-w-0">
              <strong>Painel administrativo</strong>
              <small>Achados do Alê <span aria-hidden="true">·</span> Central de gestão</small>
            </span>
          </Link>
          <ComandoIA />
          <div className="admin-topbar-actions">
            <span className="admin-live-indicator"><i /> Ambiente administrativo</span>
            <BotaoSair />
          </div>
        </div>
      </header>
      <div className="admin-navigation-shell print:hidden">
        <div className="admin-navigation-inner"><AdminNavigation /></div>
      </div>
      <main className="admin-main"><div className="admin-content">{children}</div></main>
    </div>
  );
}
