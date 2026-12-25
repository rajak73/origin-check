import { check, ruleInWords, ROLES, ORIGINS, QUESTIONS, cleanHs, pct } from '../src/check.js';
import { AGREEMENT, findRules } from '../src/rules-uk-india.js';
import { readMany, supplierPlan, supplierLetter, resultsCsv, tidyProduct, originOf, dutyAtStake } from '../src/many.js';
import { readFile } from '../src/files.js';

const $ = (s, root = document) => root.querySelector(s);
const KEY = 'origin-check-v2';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const BLANK = { name: '', hs: '', currency: 'INR', exWorks: '', fob: '', netWeight: '', dutyRate: '', units: '', variant: null, materials: [], answers: {} };
const line = () => ({ name: '', hs: '', value: '', origin: 'unknown', role: 'material', supplier: '', weight: '' });
let book = load(); let at = 0; let state = book.products[0]; let results = []; let plan = []; let removing = false;

function tidyAll(s) { if (!s || s.v !== 2 || !Array.isArray(s.products) || !s.products.length) return null; const products = s.products.map(tidyProduct); return products.includes(null) ? null : { v: 2, products, example: s.example === true }; }
function load() {
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const now = tidyAll(read(KEY)); if (now) return now;
  const old = read('origin-check-v1'); const one = old && !old.example ? tidyProduct(old) : null; // the first version kept a single product
  return one ? { v: 2, products: [one], example: false } : { v: 2, products: EXAMPLE.map(tidyProduct), example: true };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(book)); } catch { /* storage is off; the page still works */ } }
function go(i) { at = Math.max(0, Math.min(i, book.products.length - 1)); state = book.products[at]; drawAll(); }
const disarm = () => { removing = false; $('#remove-product').textContent = 'Remove this product'; };
const money = (n, currency = state.currency) => `${currency} ${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

function drawProduct() {
  for (const k of ['name', 'hs', 'currency', 'exWorks', 'fob', 'netWeight', 'dutyRate', 'units']) $(`#p-${k}`).value = state[k] ?? '';
}
const options = (map, picked) => Object.entries(map).map(([k, v]) => `<option value="${k}"${k === picked ? ' selected' : ''}>${esc(v.label)}</option>`).join('');
function drawMaterials() {
  $('#mats').innerHTML = state.materials.map((m, i) => `
  <div class="mat" data-i="${i}">
    <label class="first">Material<input data-k="name" value="${esc(m.name)}" placeholder="Cotton fabric"></label>
    <label>Product code<input data-k="hs" inputmode="numeric" value="${esc(m.hs)}" placeholder="520832"></label>
    <label>Cost per unit<input class="num" data-k="value" inputmode="decimal" value="${esc(m.value)}"></label>
    <label>Made in<select data-k="origin">${options(ORIGINS, m.origin)}</select></label>
    <label>Counts as<select data-k="role">${options(ROLES, m.role)}</select></label>
    <label class="wide">Supplier<input data-k="supplier" value="${esc(m.supplier)}"></label>
    <div class="end"><button class="quiet" data-remove="${i}" aria-label="Remove ${esc(m.name || `line ${i + 1}`)}">Remove</button></div>
  </div>`).join('') || '<p class="note">No materials yet. Add each thing that goes into one unit, with its cost.</p>';
}
const TAGS = { pass: 'Met', fail: 'Not met', unknown: 'To answer' };
const testHtml = (t) => `<div class="test"><h3>${esc(t.title)}<span class="tag ${t.state}">${TAGS[t.state]}</span></h3>
  <p>${esc(t.found)}</p>${(t.rows ?? []).map((r) => `<div class="bar${r.ok ? '' : ' low'}"><i style="width:${Math.max(0, Math.min(100, r.got))}%"></i><b style="left:${r.need}%"></b></div><div class="bar-note"><span>By ${esc(r.method)}</span><span>${pct(r.got)}, needs ${pct(r.need)}</span></div>`).join('')}
  <p class="need">${esc(t.need)}</p></div>`;

const asks = (rule, k) => rule.options.flat().some((t) => (k === 'whollyObtained' ? t.kind === 'WO' : t.process === k));
/** The two general questions always show. A rule's own question shows once it is asked, and stays once it is answered. */
function drawQuestions(r) {
  const asked = new Set((r.paths ?? []).flatMap((p) => p.tests).map((t) => t.question));
  const keep = (k) => k === 'realWork' || k === 'directRoute' || asked.has(k) || (k in state.answers && r.rule && asks(r.rule, k));
  const keys = Object.keys(QUESTIONS).filter(keep);
  $('#h-q').textContent = `${keys.length} questions`;
  $('#asks').innerHTML = keys.map((k) => `<div class="ask"><p id="q-${k}">${esc(QUESTIONS[k])}</p><div class="yn" role="group" aria-labelledby="q-${k}">
    <button data-answer="${k}" data-v="1" aria-pressed="${state.answers[k] === true}">Yes</button><button data-answer="${k}" data-v="0" aria-pressed="${state.answers[k] === false}">No</button></div></div>`).join('');
}

const HEAD = {
  qualifies: ['pass', 'Meets the origin rule', 'Your UK buyer can ask for the lower duty, with a signed origin declaration.'],
  no: ['fail', 'Does not meet the rule yet', 'See what is missing below.'],
  unclear: ['unknown', 'Not clear yet', 'Answer the open questions to get a result.'],
  incomplete: ['unknown', 'More details needed', ''],
  choose: ['unknown', 'Pick the matching rule', 'This code has more than one.'],
};
function draw() {
  const r = check(state);
  const typed = cleanHs(state.hs); const code = typed.slice(0, 6);
  const rows = code.length === 6 ? findRules(code) : [];
  $('#rule').hidden = !rows.length;
  if (rows.length) {
    const pick = rows.length > 1;
    const chosen = pick ? rows[state.variant] : rows[0];
    $('#rule').innerHTML = `${pick ? `<label>Which one is it?<select id="variant"><option value="">Choose</option>${rows.map((x, i) => `<option value="${i}"${String(state.variant) === String(i) ? ' selected' : ''}>${esc(x.variant)}</option>`).join('')}</select></label>` : ''}
      ${typed.length > 6 ? `<p>Checked on the first six digits, ${code}.</p>` : ''}
      <strong>${esc(rows[0].description)}, rule ${rows[0].code}.</strong> ${chosen ? `To qualify, ${esc(ruleInWords(chosen))}.` : ''}`;
  }
  drawQuestions(r);
  const [tone, title, sub] = HEAD[r.verdict];
  let html = `<div class="verdict ${tone}"><strong>${title}</strong>${sub ? `<p>${sub}</p>` : ''}</div>`;
  if (r.problems?.length) html += `<ul>${r.problems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`;
  const duty = dutyAtStake(state);
  if (duty && ['qualifies', 'no'].includes(r.verdict)) {
    const year = duty.year ? `, about <strong>${money(Math.round(duty.year))}</strong> a year` : '';
    const lead = r.verdict === 'no' ? 'If it qualified, the' : 'The';
    html += `<p class="saving">${lead} duty at stake is about <strong>${money(duty.unit)}</strong> on each unit${year}, at ${pct(Number(state.dutyRate))}.</p>`;
  }
  if (r.help?.length) {
    const g = r.help[0];
    html += `<div class="fix"><p><strong>${g.length === 1 ? 'One supplier proof would fix this.' : `${g.length} supplier proofs would fix this.`}</strong> Get proof of Indian or UK origin for ${esc(g.map((m) => (m.supplier ? `${m.name} (${m.supplier})` : m.name)).join(' and '))}.${r.help.length > 1 ? ` Other ways: ${esc(r.help.slice(1).map((x) => x.map((m) => m.name).join(' and ')).join('; '))}.` : ''}</p>
      <div class="row"><button class="main" data-letter="${g.map((m) => m.index).join(',')}">Write the request</button><button data-proof="${g.map((m) => m.index).join(',')}">I have the proof</button></div></div>`;
  }
  if (r.paths) {
    html += r.onlyLocal ? '<div class="test"><h3>Materials<span class="tag pass">Met</span></h3><p>Every material has proof of Indian or UK origin, so the product rule is not needed.</p></div>'
      : r.paths.map((p, i) => (i ? '<p class="or">or, instead</p>' : '') + p.tests.map(testHtml).join('')).join('');
    html += r.general.map(testHtml).join('');
    html += r.warnings.map((w) => `<p class="note">${esc(w)}</p>`).join('');
    html += '<div class="row" style="margin-top:14px"><button class="main" id="print">Print or save the proof file</button><button id="copy">Copy the facts for the form</button></div>';
  }
  html += `<p class="note">A first check, not a customs ruling. The lower rate itself is in the UK tariff. Have a customs expert confirm before you sign. <a href="${AGREEMENT.sources.rules}">Official rules</a>.</p>`;
  $('#out').innerHTML = html;
  $('#live').textContent = title;
  const flagged = new Set((r.paths ?? []).filter((p) => r.verdict === 'no' && p.state === 'fail').flatMap((p) => p.tests).filter((t) => t.state === 'fail').flatMap((t) => t.materials));
  document.querySelectorAll('.mat').forEach((el) => el.classList.toggle('flag', flagged.has(Number(el.dataset.i))));
  results = book.products.map((p, i) => (i === at ? r : results[i] ?? check(p))); drawList();
  $('#file').innerHTML = proofFile(r);
  save();
}

function missing(r) {
  if (r.problems?.length) return r.problems[0]; if (r.verdict === 'qualifies') return 'Nothing'; const g = r.help?.[0];
  if (g) return `Proof from ${g.map((m) => m.supplier || m.name).join(' and ')}`; if (r.verdict === 'unclear') { const n = r.questions.length; return n === 1 ? r.questions[0].text : `${n} questions to answer`; } return 'No supplier proof would fix this. Open it to see why';
}
function drawList() {
  $('#example').hidden = !book.example; $('#same-row').hidden = book.products.length < 2; $('#remove-product').hidden = book.products.length < 2;
  $('#products').innerHTML = book.products.map((p, i) => { const h = HEAD[results[i].verdict]; return `<tr${i === at ? ' aria-current="true"' : ''}><td><button class="quiet" data-open="${i}">${esc(p.name || `Product ${i + 1}`)}</button></td><td><span class="tag ${h[0]}">${h[1]}</span></td><td>${esc(missing(results[i]))}</td></tr>`; }).join('');
  const owed = {}; // a year of duty on the products that don't qualify yet, by currency
  book.products.forEach((p, i) => {
    const year = results[i].verdict !== 'qualifies' && dutyAtStake(p)?.year;
    if (year) owed[p.currency] = (owed[p.currency] ?? 0) + year;
  });
  const sums = Object.entries(owed).map(([c, n]) => money(Math.round(n), c)).join(' and ');
  $('#at-stake').textContent = sums ? `Duty at stake on the products that don't qualify yet: about ${sums} a year.` : '';
  plan = supplierPlan(book.products, results);
  $('#plan').innerHTML = plan.length ? `<h2 style="margin-top:20px">Write to these suppliers first</h2>${plan.map((s, i) => `<div class="ask"><p><strong>${esc(s.supplier || `Supplier of ${s.items[0].name}`)}.</strong> ${s.alone.length ? `Their proof alone would fix ${s.alone.length === 1 ? esc(s.alone[0]) : `${s.alone.length} products`}.` : ''}${s.withOthers.length ? ` Together with other suppliers, it would fix ${s.withOthers.length === 1 ? esc(s.withOthers[0]) : `${s.withOthers.length} more`}.` : ''}</p><button data-plan="${i}">Write the request</button></div>`).join('')}` : '';
}

const CRITERIA = { WO: 'WO, wholly obtained', PE: 'PE, made only from qualifying materials', PSR: 'PSR, meets the product rule' };
const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
function proofFile(r) {
  if (!r.paths) return '';
  const v = r.value;
  return `<h1>Origin proof file: ${esc(state.name || 'Product')}</h1>
  <p>${esc(AGREEMENT.name)}. Prepared ${today()}. Result: <strong>${HEAD[r.verdict][1]}</strong>${r.criterion ? ` (${CRITERIA[r.criterion]})` : ''}.</p>
  <h2>Product</h2><p>Code ${esc(r.product.hs)}. Factory price ${state.exWorks ? money(state.exWorks) : 'not given'}. FOB price ${state.fob ? money(state.fob) : 'not given'}. All costs are for one unit.</p>
  <p>Rule ${r.rule.code}${r.rule.variant ? ` (${esc(r.rule.variant)})` : ''}: ${esc(ruleInWords(r.rule))}.</p>
  <h2>Materials</h2><table><tr><th>Material</th><th>Code</th><th>Cost</th><th>Made in</th><th>Counts as</th><th>Supplier</th></tr>
  ${r.materials.map((m) => `<tr><td>${esc(m.name)}</td><td>${esc(m.hs)}</td><td class="n">${money(m.value)}</td><td>${esc(ORIGINS[m.origin].label)}</td><td>${esc(ROLES[m.role].label)}</td><td>${esc(m.supplier)}</td></tr>`).join('')}</table>
  <p>Materials with proof of Indian or UK origin: ${money(v.vom)}. All others: ${money(v.vnm)}.</p>
  <h2>Checks</h2><table><tr><th>Check</th><th>Result</th><th>Working</th></tr>
  ${(r.onlyLocal ? [] : r.paths.flatMap((p, i) => p.tests.map((t) => ({ ...t, title: r.paths.length > 1 ? `Option ${i + 1}: ${t.title}` : t.title })))).concat(r.general).map((t) => `<tr><td>${esc(t.title)}</td><td>${TAGS[t.state]}</td><td>${esc((t.rows ?? []).length ? t.rows.map((x) => `${pct(x.got)} by ${x.method} (needs ${pct(x.need)})`).join('; ') : t.found)}</td></tr>`).join('')}</table>
  ${r.warnings.map((w) => `<p>${esc(w)}</p>`).join('')}
  <h2>Keep with this file</h2><p>Purchase invoices, supplier proofs, production records, the export invoice and transport papers. The exporter keeps them for at least ${AGREEMENT.recordYears.exporter} years, and the UK importer for at least ${AGREEMENT.recordYears.importer}. An origin declaration is valid for ${AGREEMENT.proofMonths} months.</p>
  <p>This is a working paper, not the origin declaration and not a customs ruling.</p>`;
}
function factsText() {
  const r = check(state);
  return [`Facts for the India-UK origin declaration`, `Goods: ${state.name}`, `HS code (6 digits): ${r.product.hs}`, `Origin criterion: ${r.criterion ? CRITERIA[r.criterion] : 'none yet, the rule is not met'}`,
    `Product rule: ${r.rule.code}, ${ruleInWords(r.rule)}`, '', 'Still to fill in: your name and contact details, IEC number, importer, invoice number and date, single or repeat shipments, signature.',
    'The official form comes from DGFT Trade Connect. Sign it only when you hold the proof.'].join('\n');
}
const letterText = (ids) => supplierLetter(ids.map((i) => state.materials[i]));
function openText(title, text) {
  $('#dlg h2').textContent = title; $('#dlg textarea').value = text; $('#dlg').showModal();
}

/** Reads rows pasted from a spreadsheet: material, code, cost, origin, supplier. */
export function readRows(text) {
  return text.split(/\r?\n/).filter((l) => l.trim()).map((l) => {
    const c = (l.includes('\t') ? l.split('\t') : l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)).map((x) => x.trim().replace(/^"|"$/g, ''));
    return { ...line(), name: c[0], hs: cleanHs(c[1]), value: (c[2] ?? '').replace(/[^\d.]/g, ''), origin: originOf(c[3]), supplier: c[4] ?? '' };
  }).filter((m, i) => !(i === 0 && !m.hs && !m.value));
}

document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id?.startsWith('p-')) { const k = t.id.slice(2); if (k === 'hs' && cleanHs(t.value).slice(0, 6) !== cleanHs(state.hs).slice(0, 6)) { state.variant = null; state.answers = { realWork: state.answers.realWork, directRoute: state.answers.directRoute }; } state[k] = t.value; }
  else if (t.id === 'variant') state.variant = t.value === '' ? null : Number(t.value);
  else if (t.dataset.k) state.materials[t.closest('.mat').dataset.i][t.dataset.k] = t.value;
  else return;
  book.example = false;
  draw();
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id !== 'remove-product' && removing) disarm();
  if (b.dataset.answer) { state.answers[b.dataset.answer] = b.dataset.v === '1'; draw(); $(`[data-answer="${b.dataset.answer}"][data-v="${b.dataset.v}"]`)?.focus(); }
  else if (b.dataset.remove) { state.materials.splice(Number(b.dataset.remove), 1); drawMaterials(); draw(); $('#add').focus(); }
  else if (b.dataset.proof) { b.dataset.proof.split(',').forEach((i) => { state.materials[i].origin += '-proof'; }); drawMaterials(); draw(); }
  else if (b.dataset.letter) openText('Request to the supplier', letterText(b.dataset.letter.split(',').map(Number)));
  else if (b.id === 'add') { state.materials.push(line()); drawMaterials(); draw(); $('.mat:last-of-type input').focus(); }
  else if (b.id === 'paste') { $('#dlg-paste').showModal(); }
  else if (b.id === 'paste-ok') { state.materials.push(...readRows($('#dlg-paste textarea').value)); $('#dlg-paste textarea').value = ''; $('#dlg-paste').close(); drawMaterials(); draw(); }
  else if (b.dataset.open) { go(Number(b.dataset.open)); $('#h-r').scrollIntoView?.({ block: 'nearest' }); }
  else if (b.dataset.plan) openText('Request to the supplier', supplierLetter(plan[b.dataset.plan].items));
  else if (b.id === 'new') { book = { v: 2, products: [blank()], example: false }; results = []; go(0); $('#p-name').focus(); }
  else if (b.id === 'add-product') { if (book.example) { book = { v: 2, products: [], example: false }; results = []; } book.products.push(blank()); go(book.products.length - 1); $('#p-name').focus(); }
  else if (b.id === 'remove-product' && !removing) { removing = true; b.textContent = 'Press again to remove'; }
  else if (b.id === 'remove-product') { disarm(); book.products.splice(at, 1); results.splice(at, 1); go(at); }
  else if (b.id === 'same') { for (const p of book.products) for (const k of ['realWork', 'directRoute']) if (typeof state.answers[k] === 'boolean') p.answers[k] = state.answers[k]; results = []; draw(); }
  else if (b.id === 'pick') $('#f-many').click(); else if (b.id === 'restore') $('#f-backup').click();
  else if (b.id === 'results') download('origin-check-results.csv', `\uFEFF${resultsCsv(book.products, results, Object.fromEntries(Object.entries(HEAD).map(([k, v]) => [k, v[1]])))}`, 'text/csv');
  else if (b.id === 'backup') download('origin-check-backup.json', JSON.stringify(book), 'application/json');
  else if (b.id === 'print') window.print();
  else if (b.id === 'copy') openText('Facts for the form', factsText());
  else if (b.id === 'dlg-copy') { const t = $('#dlg textarea'); t.select(); (navigator.clipboard?.writeText(t.value) ?? Promise.reject()).then(() => { b.textContent = 'Copied'; }, () => { b.textContent = 'Press Ctrl+C to copy'; }); setTimeout(() => { b.textContent = 'Copy'; }, 2000); }
  else if (b.dataset.close !== undefined) b.closest('dialog').close();
});
const blank = () => ({ ...structuredClone(BLANK), materials: [line()] });
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
const banner = (text, tone) => `<p class="banner ${tone}" style="margin:12px 0 0">${esc(text)}</p>`;
$('#f-many').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try {
    if (f.size > 20 * 1024 * 1024) throw new Error('This file is over 20 MB.'); const r = readMany(await readFile(new Uint8Array(await f.arrayBuffer()))); if (r.error) throw new Error(r.error); if (r.products.length > 500) throw new Error('That is more than 500 products. Split the file.');
    if (book.example) book = { v: 2, products: [], example: false }; let changed = 0; let first = null;
    for (const p of r.products) { const i = book.products.findIndex((x) => x.name === p.name); if (i >= 0) { changed++; const was = book.products[i]; const same = cleanHs(was.hs).slice(0, 6) === p.hs.slice(0, 6); book.products[i] = { ...p, answers: same ? was.answers : { ...(typeof was.answers.realWork === 'boolean' ? { realWork: was.answers.realWork } : {}), ...(typeof was.answers.directRoute === 'boolean' ? { directRoute: was.answers.directRoute } : {}) }, variant: same ? was.variant : null }; first ??= i; } else { book.products.push(p); first ??= book.products.length - 1; } }
    results = []; go(first); $('#r-many').innerHTML = banner(`${r.products.length - changed} added, ${changed} updated.${r.bad.length ? ` ${r.bad.length} to look at: ${r.bad.slice(0, 5).map((x) => `row ${x.row}, ${x.why}`).join('; ')}.` : ''}`, r.bad.length ? 'unknown' : 'pass');
  } catch (x) { $('#r-many').innerHTML = banner(x.message, 'fail'); }
  e.target.value = '';
});
$('#f-backup').addEventListener('change', async (e) => { const f = e.target.files[0]; if (!f) return; let s = null; try { s = tidyAll(JSON.parse(await f.text())); } catch { /* not JSON */ } if (s) { book = s; results = []; go(0); } $('#r-backup').textContent = s ? 'Backup opened.' : 'This is not an Origin check backup.'; e.target.value = ''; });
function drawAll() { drawProduct(); drawMaterials(); draw(); }
drawAll();
