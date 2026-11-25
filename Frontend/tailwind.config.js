import daisyui from "daisyui";
import animate from "tailwindcss-animate";

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  darkMode: ["class"],
  theme: {
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [
    daisyui,
    animate
  ],
  daisyui: {
    themes: [
      {
        lemonade: {
          primary: "#4F46E5",
          "primary-content": "#FFFFFF",
          secondary: "#6B7280",
          "secondary-content": "#FFFFFF",
          accent: "#4338CA",
          "accent-content": "#FFFFFF",
          neutral: "#1F2937",
          "neutral-content": "#F7F8FA",
          "base-100": "#FFFFFF",
          "base-200": "#F7F8FA",
          "base-300": "#E5E7EB",
          "base-content": "#1F2937",
          info: "#3B82F6",
          "info-content": "#FFFFFF",
          success: "#16A34A",
          "success-content": "#FFFFFF",
          warning: "#D97706",
          "warning-content": "#FFFFFF",
          error: "#DC2626",
          "error-content": "#FFFFFF",
        },
      },
      "dracula", "retro", "cyberpunk", "synthwave", "pastel",
    ],
  },
}