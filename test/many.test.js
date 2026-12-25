import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check } from '../src/check.js';
import { readMany, supplierPlan, supplierLetter, resultsCsv, originOf, price, tidyProduct, dutyAtStake } from '../src/many.js';
import { splitRows, readFile } from '../src/files.js';

const rows = (t) => splitRows(t).rows; const HEAD = 'Product,Product code,Factory price,FOB price,Material,Material code,Cost,Made in,Supplier\n';
const yes = (p) => ({ ...p, answers: { realWork: true, directRoute: true } });
test('reads one row per material, with product columns only on the first row', () => {
  const r = readMany(rows(`Cost sheet\n${HEAD}Shirt,6205.20,620,"Rs 1,655",Fabric,520832,330,China,Mill\n,,,,Panel,581092,62,India,Lucknow Works\nTap,848180,900,,Brass,740321,300,India proof,Jamnagar Metals`)); assert.deepEqual(r.bad, []); assert.equal(r.products.length, 2);
  const [s, t] = r.products; assert.deepEqual([s.name, s.hs, s.exWorks, s.fob, s.materials.length, s.materials[1].origin], ['Shirt', '620520', '620', '1655', 2, 'IN']); assert.equal(t.materials[0].origin, 'IN-proof');
});
test('gives the same answer as checking the product alone', () => {
  for (const f of ['embroidered-shirt', 'brass-tap', 'cotton-shirt']) { const p = JSON.parse(readFileSync(new URL(`../examples/${f}.json`, import.meta.url), 'utf8')); const label = { 'IN-proof': 'India proof', IN: 'India', 'GB-proof': 'UK proof', GB: 'UK', other: 'China', unknown: '' };
    const t = `Product,Product code,Factory price,FOB price,Net weight,Material,Material code,Cost,Made in,Supplier,Counts as\n${p.materials.map((m) => [p.name, p.hs, p.exWorks ?? '', p.fob ?? '', p.netWeight ?? '', `"${m.name}"`, m.hs, m.value, label[m.origin], `"${m.supplier ?? ''}"`, m.role ?? ''].join(',')).join('\n')}`; const [q] = readMany(rows(t)).products;
    const a = check(p), b = check({ ...q, answers: p.answers, variant: p.variant }); assert.equal(b.verdict, a.verdict, f); assert.deepEqual(b.help.map((g) => g.map((m) => m.name)), a.help.map((g) => g.map((m) => m.name))); }
});
test('a cost it can\'t read stops the product and never makes it look better', () => { const r = readMany(rows(`${HEAD}Shirt,620520,620,,Fabric,520832,about 330,China,Mill\n,,,,Buttons,960621,12,India proof,B`)); assert.match(r.bad[0].why, /cost of Fabric/); assert.equal(r.products[0].materials.length, 2); assert.equal(check(yes(r.products[0])).verdict, 'incomplete'); });
test('clashing prices and codes are named, and a missing header is explained', () => { const r = readMany(rows(`${HEAD}S,620520,620,,A,520832,1,China,M\nS,620530,700,,B,520832,1,China,M`)); assert.equal(r.bad.length, 2); assert.equal(r.products[0].exWorks, '620'); assert.match(readMany(rows('a,b\n1,2')).error, /first line/); });
test('puts the supplier whose proof fixes the most products first', () => {
  const p = readMany(rows(`${HEAD}S1,620520,620,,Fabric,520832,330,China,Mill\n,,,,Panel,581092,62,India,Lucknow Works\nS2,620520,640,,Fabric,520832,340,China,Mill\n,,,,Panel,581092,64,India,LUCKNOW WORKS PVT LTD\nS3,620520,600,,Fabric,520832,100,India,Erode Mill\n,,,,Zip,960711,400,China,Z`)).products.map(yes);
  const plan = supplierPlan(p); assert.equal(plan[0].supplier, 'Lucknow Works'); assert.deepEqual(plan[0].alone, ['S1', 'S2']); assert.equal(plan[0].items.length, 1); assert.match(supplierLetter(plan[0].items), /- Panel, code 581092\n/);
});
test('the results file can\'t run a formula in Excel', () => { const p = [yes({ name: '=HYPERLINK("x")', hs: '620520', exWorks: '10', materials: [] })]; const csv = resultsCsv(p, p.map(check), { incomplete: 'More details needed' }); assert.match(csv, /\n"'=HYPERLINK\(""x""\)",620520,More details needed/); });
test('origins and prices in the words people use', () => { assert.deepEqual(['India', 'India, no proof yet', 'India, with supplier proof', 'UK proof', 'China', 'Indonesia', '', 'Not known'].map(originOf), ['IN', 'IN', 'IN-proof', 'GB-proof', 'other', 'other', 'unknown', 'unknown']); assert.deepEqual(['1,00,000.50', '₹12', '1.2.3', '5 to 6', '', '58.499999999999996'].map(price), ['100000.5', '12', null, null, '', '58.5']); });
test('damaged saved products are cleaned or dropped', () => { assert.equal(tidyProduct({ materials: 1 }), null); assert.deepEqual(tidyProduct({ materials: [{ origin: 'constructor', role: 'x', value: {} }], answers: { a: 'x' } }).materials[0], { name: '', hs: '', value: '', origin: 'unknown', role: 'material', supplier: '', weight: '' }); });
test('reads a CSV file and refuses a PDF', async () => { const b = (s) => new Uint8Array(Buffer.from(s, 'latin1')); assert.equal((await readFile(b(HEAD))).length, 1); await assert.rejects(readFile(b('%PDF')), /PDF/); });
test('a year of duty at stake, from the units shipped a year', () => {
  const [p] = readMany(rows('Product,Product code,FOB price,Duty,Units a year,Material,Cost\nShirt,62052000,655,12%,"12,000",Fabric,330')).products;
  assert.deepEqual([p.hs, p.dutyRate, p.units], ['62052000', '12', '12000']);
  assert.deepEqual(dutyAtStake(p), { unit: 78.6, year: 943200 });
  assert.equal(dutyAtStake({ ...p, units: '' }).year, null);
  assert.equal(dutyAtStake({ ...p, dutyRate: '' }), null);
  assert.equal(tidyProduct({ ...p, units: 12000 }).units, '12000');
  assert.equal(tidyProduct({ materials: [] }).units, '');
});
