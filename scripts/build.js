// Puts the page, its style and its code into one file that opens without a server.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const plain = (code) => code.replace(/^import .*;$/gm, '').replace(/^export /gm, '');
const example = JSON.stringify(JSON.parse(read('examples/embroidered-shirt.json')));
const script = `(() => {\n'use strict';\nconst EXAMPLE = ${example};\n${['src/rules-uk-india.js', 'src/check.js', 'web/app.js'].map((f) => plain(read(f))).join('\n')}\n})();`;
if (/<\/script/i.test(script)) throw new Error('The code would close its own script tag.');
const page = read('web/index.html').replace('/*STYLE*/', () => read('web/style.css')).replace('/*SCRIPT*/', () => script);
mkdirSync(new URL('../dist/', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/origin-check.html', import.meta.url), page);
console.log(`dist/origin-check.html, ${Math.round(page.length / 1024)} KB`);
