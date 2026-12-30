import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { APP_NAME } from './capacitor.config.ts';
import { contentPlugin } from './scripts/content/plugin.ts';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig(({ command, mode }) => {
  // On in `npm run dev` and in the test builds (`--mode diagnostics`), off in normal builds.
  // The browser tests add `nothing-approved` to the mode: they must not depend on what the owner approves.
  const diagnostics = command === 'serve' || mode.startsWith('diagnostics');
  return {
    plugins: [
      contentPlugin({ drafts: diagnostics, nothingApproved: mode.endsWith('nothing-approved') }),
      react(),
      tailwindcss(),
      {
        name: 'app-name-in-html',
        transformIndexHtml: (html: string) => html.replaceAll('%APP_NAME%', APP_NAME),
      },
    ],
    define: {
      __APP_NAME__: JSON.stringify(APP_NAME),
      __APP_VERSION__: JSON.stringify(version),
      __DIAGNOSTICS__: JSON.stringify(diagnostics),
    },
  };
});
