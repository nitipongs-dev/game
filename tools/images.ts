/*
 * Draws the pictures in public/ from the game's own logo and helmets: the icons, and the picture that
 * travels with a shared link. Run `npm run images` after changing the logo, a colour or the tagline.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createElement } from 'react';
import type { FunctionComponent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { th } from '../src/web/text/th.ts';

const pathOf = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const read = (path: string) => readFileSync(pathOf(path));

/** A font's own CSS with the files inside it. The page that draws the pictures has no address to load them from. */
const font = (name: string, weight: number) =>
  read(`node_modules/@fontsource/${name}/${weight}.css`)
    .toString()
    .replaceAll(
      /url\(\.\/(files\/[^)]+\.woff2)\)/g,
      (_, file: string) =>
        `url(data:font/woff2;base64,${read(`node_modules/@fontsource/${name}/${file}`).toString('base64')})`,
    );

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const part = async (name: string) =>
  (await vite.ssrLoadModule(`/src/web/parts/${name}.tsx`))[name] as FunctionComponent<Record<string, unknown>>;
const [Logo, Helmet] = [await part('Logo'), await part('Helmet')];
await vite.close();

const logo = renderToStaticMarkup(createElement(Logo));
const helmet = (colour: number) =>
  renderToStaticMarkup(createElement(Helmet, { player: { colour, bot: colour !== 0 } }));

const styles = `
  ${font('mitr', 600)}
  ${font('ibm-plex-sans-thai-looped', 500)}
  ${read('src/web/styles/base.css')}
  ${read('src/web/styles/screens.css')}
  #icon, #share {
    position: absolute;
    top: 0;
    overflow: hidden;
    background: repeating-linear-gradient(-55deg, var(--sun) 0 46px, var(--sun-deep) 46px 58px, var(--sun) 58px 92px);
  }
  #icon { left: 0; width: 512px; height: 512px; }
  #icon .helmet { position: absolute; inset: 112px auto auto 82px; width: 348px; height: 348px; }
  #icon > svg:last-child { position: absolute; inset: 62px auto auto 246px; width: 196px; overflow: visible; }
  #share { left: 600px; display: grid; justify-items: center; align-content: space-between; width: 1200px; height: 630px; padding: 30px 0 0; }
  #share .logo { width: 500px; }
  #share p { font: 600 40px/1.35 var(--head); text-align: center; }
  #share .home-line-up { gap: 26px; }
  #share .home-line-up .helmet { width: 92px; }
  #share .home-line-up .helmet:nth-child(5) { width: 122px; }
  #share footer { width: 100%; margin-top: -10px; padding: 12px 0 16px; background: var(--ink); color: #fff; font: 600 30px/1.4 var(--head); text-align: center; }
`;

const page = await (await chromium.launch()).newPage({ viewport: { width: 1800, height: 640 } });
await page.setContent(`
  <style>${styles}</style>
  <div id="icon">
    ${helmet(0)}
    <svg viewBox="-46 -31 92 62">
      <g transform="rotate(6)">
        <path class="logo-bubble" d="M-42-27h84c7 0 12 5 12 12v26c0 7-5 12-12 12H2l-20 19 3-19h-27c-7 0-12-5-12-12v-26c0-7 5-12 12-12Z" />
        <text class="logo-shout" y="12" style="font-family: var(--head); font-weight: 600">YO!</text>
      </g>
    </svg>
  </div>
  <div id="share">
    ${logo}
    <p>${th.home.tagline.join('<br />')}</p>
    <div class="home-line-up">${[7, 5, 3, 1, 0, 2, 4, 6].map(helmet).join('')}</div>
    <footer>${th.home.free}</footer>
  </div>
`);
await page.evaluate(() => document.fonts.ready);

mkdirSync(pathOf('public'), { recursive: true });
await page.locator('#share').screenshot({ path: pathOf('public/share.png') });
for (const [name, size] of [['icon-512', 512], ['icon-192', 192], ['apple-touch-icon', 180]] as const) {
  await page.locator('#icon').evaluate((icon, zoom) => (icon.style.zoom = String(zoom)), size / 512);
  await page.locator('#icon').screenshot({ path: pathOf(`public/${name}.png`) });
}
await page.context().browser()!.close();
