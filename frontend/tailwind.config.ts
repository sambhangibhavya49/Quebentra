import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#050816",
          900: "#0A0F24",
          850: "#0B1120",
          800: "#111A36",
        },
        electric: {
          500: "#2563EB",
          400: "#3B82F6",
        },
        cyan: {
          400: "#22D3EE",
          500: "#06B6D4",
        },
        silver: {
          200: "#E2E8F0",
          300: "#CBD5E1",
          400: "#94A3B8",
        },
      },
      fontFamily: {
        sans: ["var(--font-jakarta)", "Inter", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      backgroundImage: {
        "radial-glow":
          "radial-gradient(circle at 50% 0%, rgba(37, 99, 235, 0.18), rgba(6, 182, 212, 0.08) 40%, transparent 70%)",
        "grid-pattern":
          "linear-gradient(to right, rgba(203, 213, 225, 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(203, 213, 225, 0.05) 1px, transparent 1px)",
      },
      boxShadow: {
        glass: "0 8px 32px 0 rgba(5, 8, 22, 0.65)",
        "cyan-glow": "0 0 24px -4px rgba(6, 182, 212, 0.35)",
        "blue-glow": "0 0 28px -4px rgba(37, 99, 235, 0.4)",
      },
    },
  },
  plugins: [],
};

export default config;
