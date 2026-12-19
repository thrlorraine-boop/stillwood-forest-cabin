import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const result = await build({
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  write: false,
  legalComments: 'inline'
});
const fontPath = require.resolve('@fontsource/manrope/files/manrope-latin-400-normal.woff2');
const [page, css, font] = await Promise.all([
  readFile(path.join(root, 'src/page.html'), 'utf8'),
  readFile(path.join(root, 'src/style.css'), 'utf8'),
  readFile(fontPath)
]);
const fontCSS = `@font-face{font-family:Manrope;src:url(data:font/woff2;base64,${font.toString('base64')}) format('woff2');font-style:normal;font-weight:400 700;font-display:swap}`;
const html = page
  .replace('/* APP_STYLE */', () => fontCSS + '\n' + css)
  .replace('/* APP_SCRIPT */', () => result.outputFiles[0].text.replaceAll('</script', '<\\/script'));
await writeFile(path.join(root, 'index.html'), html);
console.log(`Built index.html (${(Buffer.byteLength(html) / 1024).toFixed(0)} KB), all dependencies embedded.`);
