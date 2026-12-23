import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { BRAND } from './src/web/brand.ts';

const readJson = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

/** Writes the name of the game into index.html and the web app manifest, so it lives only in brand.ts. */
function brandPage(): Plugin {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const words: Record<string, string> = {
    NAME: BRAND.name,
    DESCRIPTION: BRAND.description,
    COLOUR: BRAND.colour,
    SITE: host ? `https://${host}` : '',
  };
  const manifest = {
    name: BRAND.name,
    short_name: BRAND.name,
    description: BRAND.description,
    lang: 'th',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: BRAND.colour,
    theme_color: BRAND.colour,
    icons: [192, 512].map((size) => ({
      src: `/icon-${size}.png`,
      sizes: `${size}x${size}`,
      type: 'image/png',
      purpose: 'any maskable',
    })),
  };
  return {
    name: 'brand-page',
    transformIndexHtml: (html) => html.replaceAll(/%([A-Z]+)%/g, (whole, word: string) => words[word] ?? whole),
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: JSON.stringify(manifest) });
    },
  };
}

/** The preview server sends the same headers as the real one, so the tests run under the same security rules. */
const headers = Object.fromEntries(
  readJson('./vercel.json').headers[0].headers.map(({ key, value }: Record<string, string>) => [key, value]),
);

export default defineConfig({
  plugins: [react(), brandPage()],
  define: { __VERSION__: JSON.stringify(readJson('./package.json').version) },
  // Files inside the CSS would need an exception in the Content-Security-Policy.
  build: { assetsInlineLimit: 0 },
  preview: { headers },
});
