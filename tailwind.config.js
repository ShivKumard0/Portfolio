// Values live in :root in src/index.css as space-separated RGB channels.
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      // Wide and tall enough for the pinned photo strip.
      screens: { pin: { raw: "(min-width: 768px) and (min-height: 520px)" } },
      colors: {
        // NOTE: deliberately NOT named "base" — that collides with
        // Tailwind's text-base font-size utility and poisons text colors.
        surface: {
          DEFAULT: token("surface"),
          raised: token("surface-raised"),
          card: token("surface-card"),
          line: token("surface-line"),
        },
        ink: {
          DEFAULT: token("ink"),
          dim: token("ink-dim"),
          faint: token("ink-faint"),
        },
        lime: {
          DEFAULT: token("primary"),
          soft: "rgb(var(--primary) / 0.12)",
          line: "rgb(var(--primary) / 0.35)",
        },
        accent: {
          violet: token("violet"),
          amber: token("amber"),
          emerald: token("emerald"),
          sky: token("sky"),
        },
      },
      fontFamily: {
        display: ["Anek Latin", "Anek stand-in", "Mukta", "sans-serif"],
        sans: ["Mukta", "Mukta stand-in", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "Consolas", "monospace"],
      },
      letterSpacing: { tightest: "-0.04em" },
    },
  },
  plugins: [],
};
