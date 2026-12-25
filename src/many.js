// Checks a whole product list at once and works out which supplier to write to first.
import { check, ORIGINS, ROLES, cleanHs } from './check.js';

const NAMES = {
  product: ['product', 'product name', 'finished product', 'finished good', 'style', 'item', 'sku'], productHs: ['product code', 'product hs', 'product hs code', 'hs code', 'finished hs'],
  exWorks: ['factory price', 'ex works', 'ex works price', 'exw', 'exw price'], fob: ['fob', 'fob price', 'price'], dutyRate: ['duty', 'uk duty', 'duty %', 'duty rate'], netWeight: ['net weight', 'net weight kg'], currency: ['currency'],
  units: ['units a year', 'units per year', 'units shipped a year', 'annual units', 'quantity a year'],
  material: ['material', 'material name', 'component', 'part', 'raw material'], hs: ['material code', 'material hs', 'material hs code', 'component code', 'part code'], value: ['cost', 'material cost', 'value', 'cost per unit'],
  origin: ['made in', 'origin', 'country', 'country of origin'], supplier: ['supplier', 'supplier name', 'vendor'], role: ['counts as', 'type'], weight: ['weight', 'material weight'],
};
const clean = (h) => String(h ?? '').toLowerCase().replace(/[._:]/g, ' ').replace(/\s+/g, ' ').trim();
const ORIGIN_WORDS = [[/^(uk|gb|united kingdom|britain)\b.*(proof|yes)/, 'GB-proof'], [/^(uk|gb|united kingdom|britain)\b/, 'GB'], [/^(in|india|bharat)\b.*(proof|yes)/, 'IN-proof'], [/^(in|india|bharat)\b/, 'IN'], [/^$|unknown|not known|\?/, 'unknown']];
export const originOf = (text) => { const o = clean(text); return (/\b(no|without) proof\b/.test(o) ? originOf(o.replace(/\b(no|without) proof\b.*/, '')) : (ORIGIN_WORDS.find(([re]) => re.test(o)) ?? [null, 'other'])[1]); };
const roleOf = (text) => { const t = clean(text); if (!t) return 'material'; return Object.keys(ROLES).find((k) => k === t || clean(ROLES[k].label) === t) ?? null; };
/** A price as digits, or null when it can't be trusted. 1,00,000.50 and Rs 250 are fine. */
export function price(v) { const s = String(v ?? '').replace(/^\s*(rs\.?|inr|gbp|usd|₹|£|\$)\s*/i, '').trim(); if (!s) return ''; return /^(\d+|\d{1,3}(,\d{2,3})*,\d{3})(\.\d+)?$/.test(s) ? String(Number(Number(s.replace(/,/g, '')).toFixed(6))) : null; }

const LABELS = { exWorks: 'factory price', fob: 'FOB price', netWeight: 'net weight', dutyRate: 'duty', units: 'units a year' };
/** One row per material. The product's own columns can be left blank after its first row. */
export function readMany(rows) {
  let at = null, start = -1;
  for (let i = 0; i < Math.min(rows.length, 30); i++) { const h = rows[i].map(clean), used = new Set(), a = {}; for (const [k, list] of Object.entries(NAMES)) for (const n of list) { const j = h.findIndex((x, y) => x === n && !used.has(y)); if (j >= 0) { a[k] = j; used.add(j); break; } } if (['product', 'productHs', 'material', 'value'].every((k) => a[k] !== undefined)) { at = a; start = i; break; } }
  if (!at) return { products: [], bad: [], error: 'The first line must name the columns: Product, Product code, Factory price, FOB price, Material, Material code, Cost, Made in, Supplier.' };
  const map = new Map(), bad = []; let last = '';
  rows.slice(start + 1).forEach((r, i) => {
    const row = start + i + 2; const get = (k) => (at[k] === undefined ? '' : String(r[at[k]] ?? '').trim()); if (!r.some((c) => String(c ?? '').trim())) return;
    const name = get('product') || last; if (!name) { bad.push({ row, why: 'no product name' }); return; } last = name;
    if (!map.has(name)) map.set(name, { name, hs: '', currency: 'INR', exWorks: '', fob: '', netWeight: '', dutyRate: '', units: '', variant: null, materials: [], answers: {} }); const p = map.get(name);
    for (const k of Object.keys(LABELS)) { const v = price(get(k).replace(/%$/, '')); if (v === null) { bad.push({ row, why: `${LABELS[k]} not understood` }); continue; } if (v) { if (p[k] && p[k] !== v) bad.push({ row, why: `${name} has two different figures for ${LABELS[k]}. The first is used` }); else p[k] = v; } }
    const code = cleanHs(get('productHs')); if (code) { if (p.hs && p.hs !== code) bad.push({ row, why: `${name} has two product codes. The first is used` }); else p.hs = code; } if (/^[A-Z]{3}$/i.test(get('currency'))) p.currency = get('currency').toUpperCase();
    if (!get('material') && !get('value')) return; const value = price(get('value')); const role = roleOf(get('role'));
    // A material that is left out would make a product look better than it is, so an unreadable cost stays in and stops that product's check.
    if (value === null || value === '') bad.push({ row, why: `the cost of ${get('material') || 'a material'} is missing or not understood` }); if (!role) bad.push({ row, why: `"${get('role')}" is not a known type, so it counts as part of the product` });
    p.materials.push({ name: get('material'), hs: cleanHs(get('hs')), value: value ?? '', origin: originOf(get('origin')), role: role ?? 'material', supplier: get('supplier'), weight: price(get('weight')) ?? '' });
  });
  return { products: [...map.values()], bad, error: map.size ? '' : 'No products were found under the column names.' };
}

const supplierKey = (s) => clean(s).replace(/\b(pvt|private|ltd|limited|llp|co|company)\b/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** Groups the proofs that would help by supplier. A product that needs two suppliers is fixed only when both answer. */
export function supplierPlan(products, results = products.map(check)) {
  const map = new Map();
  results.forEach((r, i) => { const group = r.help?.[0]; if (!group) return; const owners = new Set(group.map((m) => supplierKey(m.supplier) || `?${m.name}`));
    for (const m of group) { const k = supplierKey(m.supplier) || `?${m.name}`; if (!map.has(k)) map.set(k, { supplier: m.supplier, items: new Map(), alone: new Set(), withOthers: new Set() }); const s = map.get(k); const mat = products[i].materials[m.index]; s.items.set(`${clean(mat.name)}|${cleanHs(mat.hs)}`, { name: mat.name || m.name, hs: cleanHs(mat.hs) }); (owners.size === 1 ? s.alone : s.withOthers).add(products[i].name || 'Product'); } });
  return [...map.values()].map((s) => ({ supplier: s.supplier, items: [...s.items.values()], alone: [...s.alone], withOthers: [...s.withOthers] })).sort((a, b) => b.alone.length - a.alone.length || b.withOthers.length - a.withOthers.length || a.supplier.localeCompare(b.supplier));
}
export const supplierLetter = (items) => `Hello,\n\nWe export goods to the UK under the India-UK trade deal and need proof of where these items were made:\n\n${items.map((m) => `- ${m.name}${m.hs ? `, code ${m.hs}` : ''}`).join('\n')}\n\nPlease send a signed statement on your letterhead with:\n\n- the item, its code and our invoice numbers\n- the address where it was made\n- whether it meets the India-UK origin rule for its code, and how\n- the date, and the name of the person signing\n\nIf any part of it was imported, please tell us which part and its value. We have to keep this record for five years.\n\nThank you.`;

const quote = (c) => { const s = String(c ?? ''); const safe = /^[=+\-@\t]/.test(s) ? `'${s}` : s; return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe; }; // a leading = would run as a formula in Excel
export function resultsCsv(products, results, words) { return [['Product', 'Product code', 'Result', 'Origin criterion', 'What is missing'], ...products.map((p, i) => { const r = results[i]; return [p.name, cleanHs(p.hs).slice(0, 6), words[r.verdict], r.criterion ?? '', r.problems?.join(' ') || (r.help?.[0] ? `Proof from ${r.help[0].map((m) => m.supplier || m.name).join(' and ')}` : r.verdict === 'unclear' ? r.questions.map((q) => q.text).filter(Boolean).join(' ') : '')]; })].map((r) => r.map(quote).join(',')).join('\r\n'); }

const str = (x) => (typeof x === 'string' || typeof x === 'number' ? String(x) : '');
/** Accepts only data shaped like ours, so that a damaged or foreign backup can't break the page. */
export function tidyProduct(p) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.materials)) return null; const answers = Object.fromEntries(Object.entries(p.answers ?? {}).filter(([, v]) => typeof v === 'boolean'));
  return { name: str(p.name), hs: str(p.hs), currency: str(p.currency) || 'INR', exWorks: str(p.exWorks), fob: str(p.fob), netWeight: str(p.netWeight), dutyRate: str(p.dutyRate), units: str(p.units), variant: Number.isInteger(p.variant) ? p.variant : null, answers,
    materials: p.materials.map((m) => ({ name: str(m?.name), hs: str(m?.hs), value: str(m?.value), origin: Object.hasOwn(ORIGINS, m?.origin) ? m.origin : 'unknown', role: Object.hasOwn(ROLES, m?.role) ? m.role : 'material', supplier: str(m?.supplier), weight: str(m?.weight) })) };
}

/** UK duty on one unit, and on a year of shipments when the units are known. Null without a duty rate and a price. */
export function dutyAtStake(p) {
  const rate = Number(p.dutyRate), base = Number(p.fob) || Number(p.exWorks), units = Number(p.units);
  if (!(rate > 0 && base > 0)) return null;
  return { unit: (base * rate) / 100, year: units > 0 ? (base * rate * units) / 100 : null };
}
