/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx}",
    "./components/**/*.{js,jsx}",
    "./context/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Clean white + purple medical/academic theme
        page: "#faf9fc",        // app shell background
        surface: "#ffffff",     // cards / panels
        line: "#e9e4f0",        // borders
        ink: "#221b29",         // primary text
        muted: "#6f6781",       // secondary text
        purple: {
          DEFAULT: "#710193",   // primary accent
          deep: "#580173",      // hover / pressed
          soft: "#f4e9fa",      // tint backgrounds
          ring: "#e9d4f3",      // subtle borders/rings
        },
        amber: {
          DEFAULT: "#b45309",   // key-evidence highlight
          soft: "#fdf2e2",
        },
        ok: "#15803d",
        bad: "#dc2626",
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', '"IBM Plex Sans Thai"', "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(34,27,41,.04), 0 8px 24px rgba(113,1,147,.05)",
        glow: "0 0 0 1px rgba(113,1,147,.18), 0 8px 28px rgba(113,1,147,.10)",
      },
      keyframes: {
        "fade-up": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "pulse-ip": {
          "0%,100%": { transform: "scale(1)" },
          "50%": { transform: "scale(1.12)" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        "fade-up": "fade-up .4s ease-out both",
        "pulse-ip": "pulse-ip .35s ease-out",
        shimmer: "shimmer 1.4s infinite",
      },
    },
  },
  plugins: [],
};
