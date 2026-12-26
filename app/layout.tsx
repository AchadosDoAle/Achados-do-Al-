import type { Metadata } from "next";
import Script from "next/script";
import localFont from "next/font/local";
import AnalyticsConsentGate from "@/components/AnalyticsConsentGate";
import AppInstallPrompt from "@/components/AppInstallPrompt";
import LivePublicUpdates from "@/components/LivePublicUpdates";
import BackToTop from "@/components/BackToTop";
import TransicaoDePaginas from "@/components/TransicaoDePaginas";
import { NOME_MARCA, URL_SITE } from "@/lib/seo-brand";
import "./globals.css";

// Fontes guardadas no projeto: baixá-las do Google a cada build derrubava a publicação
// de vez em quando, porque ele às vezes responde com um endereço que o Next.js não entende.
const archivo = localFont({
  src: "./fonts/archivo-latin.woff2",
  weight: "100 900",
  variable: "--font-archivo",
  // Eixo de largura: preços estreitos, títulos largos (ver .preco e .font-display).
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

// Baloo e Inter ficaram só no painel e no login; sem preload, o site público não as baixa.
const baloo = localFont({
  src: "./fonts/baloo-2-latin.woff2",
  weight: "600 700",
  variable: "--font-baloo",
  preload: false,
});

const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  weight: "400 600",
  variable: "--font-inter",
  preload: false,
});

const GA_ID = (process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "G-NEQW6KW18Q").trim();
const GOOGLE_VERIFICATION = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;

// Ordem: escolha salva pela pessoa > preferência do sistema > escuro.
const SCRIPT_TEMA = `(function(){try{var t=localStorage.getItem("ale-tema");if(t!=="light"&&t!=="dark"){t=window.matchMedia&&window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";}document.documentElement.setAttribute("data-theme",t);}catch(e){}})();`;

export const metadata: Metadata = {
  metadataBase: new URL(URL_SITE),
  applicationName: NOME_MARCA,
  title: {
    default: "Achado do Alê — Promoções, cupons e achadinhos",
    template: `%s | ${NOME_MARCA}`,
  },
  description:
    "Ofertas, cupons e achadinhos selecionados de Mercado Livre, Amazon, Magalu, Shopee e outras lojas para você economizar de verdade.",
  keywords: [
    "promoções",
    "ofertas",
    "cupons de desconto",
    "achadinhos",
    "Mercado Livre",
    "Amazon",
    "Magalu",
    "Shopee",
  ],
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: URL_SITE,
    siteName: NOME_MARCA,
    title: "Achado do Alê — Promoções, cupons e achadinhos",
    description:
      "Ofertas e cupons selecionados para você encontrar bons preços sem precisar garimpar.",
    images: [
      {
        url: "/icon.png",
        width: 1254,
        height: 1254,
        alt: NOME_MARCA,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Achado do Alê — Promoções, cupons e achadinhos",
    description: "Ofertas e cupons selecionados todos os dias.",
    images: ["/icon.png"],
  },
  icons: {
    icon: "/icon.png",
    apple: "/icon.png",
  },
  verification: GOOGLE_VERIFICATION
    ? {
        google: GOOGLE_VERIFICATION,
      }
    : undefined,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="pt-BR"
      className={`${archivo.variable} ${baloo.variable} ${inter.variable}`}
      suppressHydrationWarning
    >
      <body className="font-sans">
        {/* Aplica o tema salvo antes da primeira pintura, sem "piscar". */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
        {GA_ID ? (
          <>
            <Script id="ga4-consent-default" strategy="beforeInteractive">
              {`
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                window.gtag = gtag;
                gtag('consent', 'default', {
                  analytics_storage: 'denied',
                  ad_storage: 'denied',
                  ad_user_data: 'denied',
                  ad_personalization: 'denied',
                  wait_for_update: 500
                });
              `}
            </Script>
            <Script
              id="ga4-library"
              src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
              strategy="afterInteractive"
            />
            <Script id="ga4-init" strategy="afterInteractive">
              {`
                window.dataLayer = window.dataLayer || [];
                window.gtag = window.gtag || function(){dataLayer.push(arguments);};
                window.gtag('js', new Date());
                window.gtag('config', '${GA_ID}', { send_page_view: false });
              `}
            </Script>
          </>
        ) : null}
        <TransicaoDePaginas />
        <AppInstallPrompt />
        <BackToTop />
        {children}
        <LivePublicUpdates />
        <AnalyticsConsentGate measurementId={GA_ID} />
      </body>
    </html>
  );
}
