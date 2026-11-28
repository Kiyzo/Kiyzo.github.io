import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));
let buildId = 'local';
try {
  buildId = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
} catch {
  /* not a git checkout */
}

export default defineConfig({
  base: '/',
  define: { 'import.meta.env.VITE_BUILD_ID': JSON.stringify(buildId) },
  build: {
    target: 'es2022',
    cssMinify: true,
    rolldownOptions: {
      input: {
        main: `${root}index.html`,
        dota: `${root}dota/index.html`,
        manual: `${root}manual/index.html`,
        notfound: `${root}404.html`,
        signal: `${root}signal/index.html`,
        log: `${root}log/index.html`,
        missions: `${root}missions/index.html`,
        tools: `${root}tools/index.html`,
        comms: `${root}comms/index.html`,
      },
    },
  },
});
