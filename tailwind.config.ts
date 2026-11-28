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
        brand: {
          plum: "#2B1329",
          plumHover: "#3B1B38",
          amber: "#F5A623",
          amberHover: "#E09212",
          canvas: "#F8F9FA",
        },
        // Landing page palette (kept separate so the app's own brand colours do not change)
        lp: {
          plum: { DEFAULT: "#210926", deep: "#18061c", muted: "#4a2d52" },
          amber: { DEFAULT: "#d97706", light: "#f59e0b", soft: "#fef3c7" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
