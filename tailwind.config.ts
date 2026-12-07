import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        bg: "#FFFCF7",
        cream: "#F2E3C6",
        tan: "#D9A066",
        sage: "#7F9C7A",
        teal: "#3F6B6B",
        ink: "#20394A",
        brick: "#B5523B"
      }
    }
  },
  plugins: []
};

export default config;
