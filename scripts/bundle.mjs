import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..');

const distDir = path.join(root, 'dist');
fs.mkdirSync(distDir, { recursive: true });

const buildResult = await esbuild.build({
  entryPoints: [path.join(root, 'src', 'main.js')],
  bundle: true,
  format: 'iife',
  globalName: 'SurtoNaVila',
  minify: true,
  target: ['es2020'],
  write: false,
  logLevel: 'info',
  legalComments: 'none',
});

const jsCode = buildResult.outputFiles[0].text;
const cssCode = fs.readFileSync(path.join(root, 'src', 'styles.css'), 'utf8');
const htmlTemplate = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

// Avoid accidental </script> termination inside inline JS
const safeJs = jsCode.replace(/<\/script/gi, '<\\/script');

let outputHtml = htmlTemplate
  .replace('/*__INLINE_CSS__*/', () => cssCode)
  .replace('/*__INLINE_JS__*/', () => safeJs);

// Double-check no module scripts leaked
if (/<script[^>]*type=["']module["']/i.test(outputHtml)) {
  throw new Error('Found type="module" in dist/index.html — must be classic IIFE script!');
}

const outPath = path.join(distDir, 'index.html');
fs.writeFileSync(outPath, outputHtml, 'utf8');
const stat = fs.statSync(outPath);
console.log(`Built dist/index.html: ${(stat.size / 1024).toFixed(1)} KB (JS: ${(jsCode.length / 1024).toFixed(1)} KB, CSS: ${(cssCode.length / 1024).toFixed(1)} KB)`);
