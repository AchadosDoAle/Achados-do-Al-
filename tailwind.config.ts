import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Paleta do site público (Achado do Alê). Os valores vêm de variáveis
        // CSS em app/globals.css: tema escuro (azul-marinho + amarelo) e tema
        // claro (off-white + roxo/lilás), alternados por data-theme no <html>.
        bg: {
          DEFAULT: "rgb(var(--c-bg) / <alpha-value>)",
          secondary: "rgb(var(--c-bg-secondary) / <alpha-value>)",
        },
        card: "rgb(var(--c-card) / <alpha-value>)",
        text: {
          DEFAULT: "rgb(var(--c-text) / <alpha-value>)",
          muted: "rgb(var(--c-text-muted) / <alpha-value>)",
        },
        gold: {
          DEFAULT: "rgb(var(--c-gold) / <alpha-value>)",
          light: "rgb(var(--c-gold-light) / <alpha-value>)",
          dark: "rgb(var(--c-gold-dark) / <alpha-value>)",
        },
        // Cor de linhas, divisórias e superfícies translúcidas.
        line: "rgb(var(--c-line) / <alpha-value>)",
        // Texto sobre botões de destaque (gold/roxo).
        "on-gold": "rgb(var(--c-on-gold) / <alpha-value>)",
        trust: "rgb(var(--c-trust) / <alpha-value>)",
        danger: "rgb(var(--c-danger) / <alpha-value>)",

        // Paleta clara usada só no painel administrativo (/admin, /login)
        brand: {
          DEFAULT: "#3D1E6D",
          light: "#5B3593",
        },
        accent: {
          DEFAULT: "#FF4F81",
          dark: "#D93368",
        },
        discount: "#FFC93C",
        cream: "#FFF9F2",
        ink: "#221333",
      },
      fontFamily: {
        display: ["var(--font-display)"],
        sans: ["var(--font-body)"],
      },
      borderRadius: {
        xl2: "1.25rem",
      },
    },
  },
  plugins: [],
};

export default config;
