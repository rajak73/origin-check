#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { check, ruleInWords, ROLES, ORIGINS } from './check.js';

const file = process.argv[2];
if (!file || file === '--help') {
  console.log('Usage: origin-check <product.json> [--json]\n\nSee examples/ for the format.');
  process.exit(file ? 0 : 2);
}
let input;
try { input = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { console.error(`Could not read ${file}: ${e.message}`); process.exit(2); }
const r = check(input);
if (process.argv.includes('--json')) { console.log(JSON.stringify(r, null, 2)); process.exit(0); }

const HEAD = { qualifies: 'MEETS THE ORIGIN RULE', no: 'DOES NOT MEET THE ORIGIN RULE yet', unclear: 'NOT CLEAR yet', incomplete: 'MORE DETAILS NEEDED', choose: 'PICK A RULE' };
console.log(`${input.name ?? 'Product'} (${r.product.hs})\n${HEAD[r.verdict]}\n`);
if (r.verdict === 'choose') { console.log(r.problems[0]); r.variants.forEach((v, i) => console.log(`  "variant": ${i}  ${v}`)); process.exit(1); }
if (r.problems) { r.problems.forEach((p) => console.log(`- ${p}`)); process.exit(1); }
console.log(`Rule ${r.rule.code}: ${ruleInWords(r.rule)}\n`);
const mark = { pass: 'yes', fail: 'no ', unknown: ' ? ' };
if (r.onlyLocal) console.log('[yes] Every material has proof of Indian or UK origin, so the product rule is not needed.');
else r.paths.forEach((p, i) => { if (i) console.log('  or'); p.tests.forEach((t) => console.log(`[${mark[t.state]}] ${t.title}: ${t.found}`)); });
r.general.forEach((t) => console.log(`[${mark[t.state]}] ${t.title}: ${t.found}`));
if (r.help.length) console.log(`\nProof of origin from ${r.help.map((g) => g.map((m) => m.supplier || m.name).join(' and ')).join(', or from ')} would be enough.`);
r.questions.forEach((q) => console.log(`\nStill to answer: ${q.text}`));
r.warnings.forEach((w) => console.log(`\nNote: ${w}`));
process.exit(r.verdict === 'qualifies' ? 0 : 1);
