import { check, ruleInWords, ROLES, ORIGINS, cleanHs, pct } from '../src/check.js';
import { AGREEMENT, findRules } from '../src/rules-uk-india.js';

const $ = (s, root = document) => root.querySelector(s);
const KEY = 'origin-check-v1';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const BLANK = { name: '', hs: '', currency: 'INR', exWorks: '', fob: '', netWeight: '', dutyRate: '', variant: null, materials: [], answers: {} };
const line = () => ({ name: '', hs: '', value: '', origin: 'unknown', role: 'material', supplier: '', weight: '' });
let state = load();

function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.materials)) return { ...structuredClone(BLANK), ...s }; } catch { /* a private window or old data: start from the example */ }
  return { ...structuredClone(BLANK), ...structuredClone(EXAMPLE), example: true };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage is off; the page still works */ } }
const money = (n) => `${state.currency} ${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

function drawProduct() {
  for (const k of ['name', 'hs', 'currency', 'exWorks', 'fob', 'netWeight', 'dutyRate']) $(`#p-${k}`).value = state[k] ?? '';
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

const QUESTIONS = {
  realWork: 'Is more done in India than packing, labelling, sorting, cleaning or simple assembly?',
  directRoute: 'Will the goods go straight to the UK, or stay under customs control on the way?',
};
function drawQuestions(r) {
  const list = { ...QUESTIONS };
  (r.paths ?? []).flatMap((p) => p.tests).forEach((t) => { if (t.question) list[t.question] = t.ask; });
  for (const k of ['whollyObtained', 'MELT', 'ELECTRO', 'REACTION', 'BLEND', 'MIX']) if (!list[k] && k in state.answers && r.rule && asks(r.rule, k)) list[k] = ASKED[k];
  Object.assign(ASKED, list);
  $('#asks').innerHTML = Object.entries(list).map(([k, text]) => `<div class="ask"><p id="q-${k}">${esc(text)}</p><div class="yn" role="group" aria-labelledby="q-${k}">
    <button data-answer="${k}" data-v="1" aria-pressed="${state.answers[k] === true}">Yes</button><button data-answer="${k}" data-v="0" aria-pressed="${state.answers[k] === false}">No</button></div></div>`).join('');
}
const ASKED = {
  whollyObtained: 'Is the product grown, raised or made in India or the UK from start to finish?',
  MELT: 'Is the steel melted and poured in India or the UK?', ELECTRO: 'Does the metal go through thermal or electrolytic treatment, starting from unalloyed aluminium or aluminium scrap?',
  REACTION: 'Does a chemical reaction in India or the UK make a new substance?', BLEND: 'Is the tea blended in India or the UK?', MIX: 'Is the product made by controlled mixing or blending to a set recipe in India or the UK?',
};
const asks = (rule, k) => rule.options.flat().some((t) => (k === 'whollyObtained' ? t.kind === 'WO' : t.process === k));

const HEAD = {
  qualifies: ['pass', 'Meets the origin rule', 'Your UK buyer can ask for the lower duty, with a signed origin declaration.'],
  no: ['fail', 'Does not meet the rule yet', 'See what is missing below.'],
  unclear: ['unknown', 'Not clear yet', 'Answer the open questions to get a result.'],
  incomplete: ['unknown', 'More details needed', ''],
  choose: ['unknown', 'Pick the matching rule', 'This code has more than one.'],
};
function draw() {
  const r = check(state);
  const code = cleanHs(state.hs).slice(0, 6);
  const rows = code.length === 6 ? findRules(code) : [];
  $('#rule').hidden = !rows.length;
  if (rows.length) {
    const pick = rows.length > 1;
    const chosen = pick ? rows[state.variant] : rows[0];
    $('#rule').innerHTML = `${pick ? `<label>Which one is it?<select id="variant"><option value="">Choose</option>${rows.map((x, i) => `<option value="${i}"${String(state.variant) === String(i) ? ' selected' : ''}>${esc(x.variant)}</option>`).join('')}</select></label>` : ''}
      <strong>${esc(rows[0].description)}, rule ${rows[0].code}.</strong> ${chosen ? `To qualify, ${esc(ruleInWords(chosen))}.` : ''}`;
  }
  drawQuestions(r);
  const [tone, title, sub] = HEAD[r.verdict];
  let html = `<div class="verdict ${tone}"><strong>${title}</strong>${sub ? `<p>${sub}</p>` : ''}</div>`;
  if (r.problems?.length) html += `<ul>${r.problems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`;
  const rate = Number(state.dutyRate);
  const base = Number(state.fob) || Number(state.exWorks);
  if (rate > 0 && base > 0 && ['qualifies', 'no'].includes(r.verdict)) html += `<p class="saving">${r.verdict === 'no' ? 'If it qualified, the' : 'The'} duty at stake is about <strong>${money((base * rate) / 100)}</strong> on each unit, at ${pct(rate)}.</p>`;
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
  $('#example').hidden = !state.example;
  $('#file').innerHTML = proofFile(r);
  save();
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
function letterText(ids) {
  const mats = ids.map((i) => state.materials[i]);
  return `Hello,\n\nWe export goods to the UK under the India-UK trade deal and need proof of where these items were made:\n\n${mats.map((m) => `- ${m.name}${m.hs ? `, code ${m.hs}` : ''}`).join('\n')}\n\nPlease send a signed statement on your letterhead with:\n\n- the item, its code and our invoice numbers\n- the address where it was made\n- whether it meets the India-UK origin rule for its code, and how\n- the date, and the name of the person signing\n\nIf any part of it was imported, please tell us which part and its value. We have to keep this record for five years.\n\nThank you.`;
}
function openText(title, text) {
  $('#dlg h2').textContent = title; $('#dlg textarea').value = text; $('#dlg').showModal();
}

/** Reads rows pasted from a spreadsheet: material, code, cost, origin, supplier. */
export function readRows(text) {
  const words = [[/^(uk|gb|united kingdom|britain).*(proof|yes)/, 'GB-proof'], [/^(uk|gb|united kingdom|britain)/, 'GB'], [/^(in|india|bharat)\b.*(proof|yes)/, 'IN-proof'], [/^(in|india|bharat)\b/, 'IN'], [/^$|unknown|\?/, 'unknown']];
  return text.split(/\r?\n/).filter((l) => l.trim()).map((l) => {
    const c = (l.includes('\t') ? l.split('\t') : l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)).map((x) => x.trim().replace(/^"|"$/g, ''));
    const o = (c[3] ?? '').toLowerCase();
    return { ...line(), name: c[0], hs: cleanHs(c[1]), value: (c[2] ?? '').replace(/[^\d.]/g, ''), origin: (words.find(([re]) => re.test(o)) ?? [null, 'other'])[1], supplier: c[4] ?? '' };
  }).filter((m, i) => !(i === 0 && !m.hs && !m.value));
}

document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id?.startsWith('p-')) { const k = t.id.slice(2); if (k === 'hs' && cleanHs(t.value).slice(0, 6) !== cleanHs(state.hs).slice(0, 6)) { state.variant = null; state.answers = { realWork: state.answers.realWork, directRoute: state.answers.directRoute }; } state[k] = t.value; }
  else if (t.id === 'variant') state.variant = t.value === '' ? null : Number(t.value);
  else if (t.dataset.k) state.materials[t.closest('.mat').dataset.i][t.dataset.k] = t.value;
  else return;
  state.example = false;
  draw();
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.answer) { state.answers[b.dataset.answer] = b.dataset.v === '1'; draw(); $(`[data-answer="${b.dataset.answer}"][data-v="${b.dataset.v}"]`)?.focus(); }
  else if (b.dataset.remove) { state.materials.splice(Number(b.dataset.remove), 1); drawMaterials(); draw(); $('#add').focus(); }
  else if (b.dataset.proof) { b.dataset.proof.split(',').forEach((i) => { state.materials[i].origin += '-proof'; }); drawMaterials(); draw(); }
  else if (b.dataset.letter) openText('Request to the supplier', letterText(b.dataset.letter.split(',').map(Number)));
  else if (b.id === 'add') { state.materials.push(line()); drawMaterials(); draw(); $('.mat:last-of-type input').focus(); }
  else if (b.id === 'paste') { $('#dlg-paste').showModal(); }
  else if (b.id === 'paste-ok') { state.materials.push(...readRows($('#dlg-paste textarea').value)); $('#dlg-paste textarea').value = ''; $('#dlg-paste').close(); drawMaterials(); draw(); }
  else if (b.id === 'new') { state = structuredClone(BLANK); state.materials = [line()]; drawAll(); $('#p-name').focus(); }
  else if (b.id === 'print') window.print();
  else if (b.id === 'copy') openText('Facts for the form', factsText());
  else if (b.id === 'dlg-copy') { const t = $('#dlg textarea'); t.select(); (navigator.clipboard?.writeText(t.value) ?? Promise.reject()).then(() => { b.textContent = 'Copied'; }, () => { b.textContent = 'Press Ctrl+C to copy'; }); setTimeout(() => { b.textContent = 'Copy'; }, 2000); }
  else if (b.dataset.close !== undefined) b.closest('dialog').close();
});
function drawAll() { drawProduct(); drawMaterials(); draw(); }
drawAll();
