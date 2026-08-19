/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        surface: "rgb(var(--surface-rgb) / <alpha-value>)",
        primary: "rgb(var(--primary-rgb) / <alpha-value>)",
        mint: {
          50: "rgb(var(--accent-50-rgb) / <alpha-value>)",
          100: "rgb(var(--accent-100-rgb) / <alpha-value>)",
          300: "rgb(var(--accent-300-rgb) / <alpha-value>)",
          500: "rgb(var(--accent-500-rgb) / <alpha-value>)",
          700: "rgb(var(--accent-700-rgb) / <alpha-value>)",
        },
        weekend: {
          blue: "rgb(var(--blue-rgb) / <alpha-value>)",
          peach: "rgb(var(--peach-rgb) / <alpha-value>)",
          coral: "rgb(var(--coral-rgb) / <alpha-value>)",
          ink: "rgb(var(--ink-rgb) / <alpha-value>)",
          muted: "rgb(var(--muted-rgb) / <alpha-value>)",
        },
      },
      boxShadow: {
        soft: "0 6px 18px rgba(31, 41, 37, 0.06)",
        sticker: "0 3px 10px rgba(49, 93, 75, 0.10)",
      },
      borderRadius: {
        soft: "var(--radius-control)",
        panel: "var(--radius-panel)",
      },
      fontFamily: {
        sans: [
          "PingFang SC",
          "Hiragino Sans GB",
          "Noto Sans SC",
          "Microsoft YaHei",
          "sans-serif",
        ],
        display: ["Noto Serif SC", "Songti SC", "STSong", "serif"],
      },
    },
  },
  plugins: [],
};
