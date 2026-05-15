import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "Segoe UI", "Helvetica Neue", "Arial", "sans-serif"],
      },
      colors: {
        spotify: {
          black: "#121212",
          surface: "#181818",
          raised: "#1f1f1f",
          card: "#252525",
          border: "#2a2a2a",
          "border-mid": "#4d4d4d",
          green: "#1ed760",
          "green-hover": "#1fdf64",
          muted: "#b3b3b3",
          subtle: "#7c7c7c",
        },
      },
      boxShadow: {
        spotify: "0 8px 24px rgba(0,0,0,0.5)",
        "spotify-card": "0 8px 8px rgba(0,0,0,0.3)",
      },
    },
  },
  plugins: [],
} satisfies Config;
