// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// Astro config: Tailwind v4 draait als Vite-plugin.
export default defineConfig({
  vite: {
    plugins: [tailwindcss()],
  },
});
