// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

// https://astro.build/config
export default defineConfig({
  site: 'https://mleitenstern.github.io',
  base: '/',
  // Keep quotes and dashes in content/pages/*.md exactly as typed (no curly quotes)
  markdown: {
    smartypants: false,
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
