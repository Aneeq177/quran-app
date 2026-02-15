import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        // Islamic-inspired palette
        midnight: {
          50: "#eef4ff",
          100: "#d9e5ff",
          200: "#bcd0ff",
          300: "#8eb1ff",
          400: "#5987ff",
          500: "#335cff",
          600: "#1a38f5",
          700: "#1326e1",
          800: "#1620b6",
          900: "#0f1a47",
          950: "#0a1128",
        },
        teal: {
          50: "#effefb",
          100: "#c8fff4",
          200: "#91ffea",
          300: "#52f5db",
          400: "#1ee0c6",
          500: "#06c4ad",
          600: "#029e8e",
          700: "#067e73",
          800: "#0a645d",
          900: "#0d534d",
          950: "#003331",
        },
      },
      fontFamily: {
        serif: ["Georgia", "Cambria", "Times New Roman", "serif"],
        sans: ["var(--font-geist-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
