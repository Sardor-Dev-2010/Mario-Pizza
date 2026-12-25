import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

// Tokens come from mini-app/DESIGN.md. Do not scatter raw color values in components.
// Exactly the Indigo palette (§2.1/§2.2). Only colors are configured here; spacing,
// typography, radius and shadow tokens are unchanged.
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // brand = indigo ramp; `indigo` alias = brand-500
        brand: {
          50: "#F4F3FE",
          100: "#E8E6FD",
          200: "#CFCAFA",
          300: "#A9A3F5",
          400: "#7C74F0",
          500: "#5B4FE9",
          600: "#4A3FD1",
          700: "#3D34A8",
          800: "#332C85",
          900: "#2B2568",
          DEFAULT: "#5B4FE9",
        },
        indigo: "#5B4FE9",
        // cool neutral ink ramp
        ink: {
          200: "#E5E8F2",
          300: "#CBD1DC",
          400: "#7A808D",
          500: "#666C7A",
          600: "#545A69",
          700: "#3A4050",
          800: "#2E3445",
          900: "#1E2330",
          DEFAULT: "#1E2330",
        },
        // core palette
        ice: "#F7F8FC",
        mist: "#EEECFD",
        powder: "#CFCAFA",
        periwinkle: "#A9A3F5",
        cornflower: "#7C74F0",
        fog: "#E5E8F2",
        white: "#FFFFFF",
        // status (default, in-palette)
        ok: { DEFAULT: "var(--ok)", bg: "var(--ok-bg)" },
        late: { DEFAULT: "var(--late)", bg: "var(--late-bg)" },
        off: { DEFAULT: "var(--off)", bg: "var(--off-bg)" },
        present: { DEFAULT: "var(--st-present-fg)", bg: "var(--st-present-bg)" },
        late_bg: "var(--late-bg)",
        absent: { DEFAULT: "var(--st-absent-fg)", bg: "var(--st-absent-bg)" },
        // back-compat layout aliases (colors only; structure unchanged)
        line: "var(--border)",
        stone: { DEFAULT: "var(--ink-600)", dark: "var(--ink-600)" },
        // shadcn semantic
        background: "var(--background)",
        foreground: "var(--foreground)",
        card: { DEFAULT: "var(--card)", foreground: "var(--card-foreground)" },
        primary: { DEFAULT: "var(--primary)", foreground: "var(--primary-foreground)" },
        secondary: { DEFAULT: "var(--secondary)", foreground: "var(--secondary-foreground)" },
        muted: { DEFAULT: "var(--muted)", foreground: "var(--muted-foreground)" },
        accent: { DEFAULT: "var(--accent)", foreground: "var(--accent-foreground)" },
        destructive: {
          DEFAULT: "var(--destructive)",
          foreground: "var(--destructive-foreground)",
        },
        border: "var(--border)",
        input: "var(--input)",
        ring: "var(--ring)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      fontSize: {
        display: ["56px", { lineHeight: "1.05", letterSpacing: "-0.035em", fontWeight: "800" }],
        title: ["32px", { lineHeight: "1.15", letterSpacing: "-0.025em", fontWeight: "700" }],
        "title-sm": ["26px", { lineHeight: "1.2", letterSpacing: "-0.02em", fontWeight: "700" }],
        sub: ["22px", { lineHeight: "1.3", letterSpacing: "-0.01em", fontWeight: "600" }],
        lg: ["18px", "1.6"],
        base: ["16px", "1.6"],
        label: ["13px", { lineHeight: "1.4", letterSpacing: "0.01em", fontWeight: "600" }],
        caption: ["12px", "1.4"],
        stat: ["34px", { lineHeight: "1.1", letterSpacing: "-0.03em", fontWeight: "800" }],
        hero: ["40px", { lineHeight: "1.1", letterSpacing: "-0.03em", fontWeight: "800" }],
        metric: ["28px", { lineHeight: "1.15", letterSpacing: "-0.02em", fontWeight: "700" }],
      },
      borderRadius: { card: "20px", btn: "14px", input: "12px", pill: "999px" },
      boxShadow: { 1: "var(--shadow-1)", 2: "var(--shadow-2)" },
      maxWidth: { page: "1280px", marketing: "1120px" },
      transitionTimingFunction: { brand: "cubic-bezier(.2,.8,.2,1)" },
      transitionDuration: { brand: "180ms" },
      keyframes: {
        "fade-rise": {
          from: { opacity: "0", transform: "translateY(4px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        "fade-rise": "fade-rise 200ms cubic-bezier(.2,.8,.2,1) both",
        shimmer: "shimmer 1.4s infinite",
      },
    },
  },
  plugins: [tailwindcssAnimate],
} satisfies Config;
