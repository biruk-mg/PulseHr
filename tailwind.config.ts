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
      },
    },
  },
  plugins: [],
};

export default config;
