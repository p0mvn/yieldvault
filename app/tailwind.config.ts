import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        vault: {
          bg: "#0a0f1a",
          card: "#111827",
          border: "#1f2937",
          accent: "#10b981",
          accentHover: "#059669",
          text: "#f9fafb",
          muted: "#9ca3af",
        },
      },
      fontFamily: {
        mono: ["JetBrains Mono", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;


