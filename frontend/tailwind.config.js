/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: "#070709",
          900: "#0c0c10",
          850: "#121217",
          800: "#18181f",
          700: "#27272f",
        },
        cyberred: {
          950: "#3b0a0a",
          900: "#7f1d1d",
          600: "#dc2626",
          500: "#ef4444",
          400: "#f87171",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
    },
  },
  plugins: [],
};
