import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: { 50: '#f2fbf7', 100: '#dff6ea', 500: '#1f9d6a', 600: '#167a53', 700: '#125f42' },
        ink: '#17211d',
      }
    },
  },
  plugins: [],
};
export default config;
