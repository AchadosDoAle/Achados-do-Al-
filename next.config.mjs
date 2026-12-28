/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**" }],
    formats: ["image/avif", "image/webp"],
  },
  async rewrites() {
    return {
      // Antes das páginas: "/" e "/p/<código>" existem e ficariam na frente.
      beforeFiles: [
        { source: "/", has: [{ type: "query", key: "busca", value: ".+" }], destination: "/busca" },
        // Robô de prévias da Meta: mesma página inicial, refeita no máximo 1 vez por hora.
        { source: "/", has: [{ type: "header", key: "user-agent", value: "(?:.*)facebookexternalhit(?:.*)" }], destination: "/inicio-robos" },
        { source: "/p/:code", has: [{ type: "query", key: "v", value: "(?<v>[a-zA-Z0-9]{1,12})" }], destination: "/p/:code/:v" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // Impede widgets em iframe de terceiros e plugins legados de serem carregados
          // dentro das páginas do site. Não bloqueia extensões executadas no navegador.
          { key: "Content-Security-Policy", value: "frame-src 'self'; frame-ancestors 'self'; object-src 'none'; base-uri 'self'" },
        ],
      },
    ];
  },
};


// BEGIN ACHADOS_DO_ALE_IMPACT_URL_VERIFICATION
// A URL publica contem ':'; o caractere precisa ser escapado no matcher do Next.js.
const impactVerificationRewrite = {
  source: "/Impact-Site-Verification\\:4ede9b56-c737-4654-bc16-fe2081d0f782",
  destination: "/impact-site-verification.html",
};
const rewritesAnterioresImpact = nextConfig.rewrites?.bind(nextConfig);
nextConfig.rewrites = async () => {
  const atuais = rewritesAnterioresImpact ? await rewritesAnterioresImpact() : [];
  if (Array.isArray(atuais)) return [impactVerificationRewrite, ...atuais];
  return {
    beforeFiles: [impactVerificationRewrite, ...(atuais.beforeFiles || [])],
    afterFiles: atuais.afterFiles || [],
    fallback: atuais.fallback || [],
  };
};
// END ACHADOS_DO_ALE_IMPACT_URL_VERIFICATION

export default nextConfig;
