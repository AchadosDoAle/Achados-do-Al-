"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/admin", label: "Visão geral", icon: "⌂", exact: true },
  { href: "/admin/ofertas", label: "Ofertas", icon: "▣" },
  { href: "/admin/cupons", label: "Cupons", icon: "▤" },
  { href: "/admin/relatorios", label: "Relatórios", icon: "↗" },
  { href: "/admin/seo", label: "SEO", icon: "◎" },
  { href: "/admin/usuarios", label: "Usuários", icon: "♙" },
  { href: "/admin/mercadolivre", label: "Mercado Livre", icon: "◈" },
];

export default function AdminNavigation() {
  const pathname = usePathname();

  return (
    <nav aria-label="Navegação administrativa" className="admin-nav-scroll">
      <div className="admin-nav-inner">
        {links.map((link) => {
          const active = link.exact
            ? pathname === link.href
            : pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={`admin-nav-link ${active ? "is-active" : ""}`}
            >
              <span aria-hidden="true" className="admin-nav-icon">{link.icon}</span>
              <span>{link.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
