import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  base: '/',
  build: {
    target: 'es2022',
    cssMinify: true,
    rolldownOptions: {
      input: {
        main: `${root}index.html`,
        dota: `${root}dota/index.html`,
        manual: `${root}manual/index.html`,
        notfound: `${root}404.html`,
      },
    },
  },
});
