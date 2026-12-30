import { AGREEMENT, findRules } from './rules-uk-india.js';

const PARTNERS = new Set(AGREEMENT.partners);
const SHIFT_WORDS = { CC: ['chapter', 2], CTH: ['heading', 4], CTSH: ['subheading', 6] };
const PROCESS_WORDS = {
  MELT: 'the steel is melted and poured in India or the UK',
  ELECTRO: 'the metal goes through thermal or electrolytic treatment, starting from unalloyed aluminium or aluminium scrap',
  REACTION: 'a chemical reaction in India or the UK makes a new substance',
  BLEND: 'the tea is blended in India or the UK',
  MIX: 'the product is made by controlled mixing or blending to a set recipe in India or the UK',
};
/** The yes-or-no questions a check can ask, by the answer they fill in. */
export const QUESTIONS = {
  realWork: 'Is more done in India than packing, labelling, sorting, cleaning or simple assembly?',
  directRoute: 'Will the goods go straight to the UK, or stay under customs control on the way?',
  whollyObtained: 'Is the product grown, raised or made in India or the UK from start to finish?',
  MELT: 'Is the steel melted and poured in India or the UK?',
  ELECTRO: 'Does the metal go through thermal or electrolytic treatment, starting from unalloyed aluminium or aluminium scrap?',
  REACTION: 'Does a chemical reaction in India or the UK make a new substance?',
  BLEND: 'Is the tea blended in India or the UK?',
  MIX: 'Is the product made by controlled mixing or blending to a set recipe in India or the UK?',
};
// How a part of the product counts. (Articles 3.11, 3.12 and 3.13)
export const ROLES = {
  material: { label: 'Part of the product', shift: true, value: true },
  accessory: { label: 'Accessory in the price', shift: false, value: true },
  retail: { label: 'Retail packaging', shift: false, value: true },
  shipping: { label: 'Shipping carton', shift: false, value: false },
  indirect: { label: 'Used up in production', shift: false, value: false },
};
export const ORIGINS = {
  'IN-proof': { label: 'India, with supplier proof', originating: true },
  IN: { label: 'India, no proof yet', originating: false, provable: true },
  'GB-proof': { label: 'UK, with proof', originating: true },
  GB: { label: 'UK, no proof yet', originating: false, provable: true },
  other: { label: 'Another country', originating: false },
  unknown: { label: 'Not known', originating: false },
};

export const cleanHs = (hs) => String(hs ?? '').replace(/\D/g, '');
export const pct = (n) => `${(Math.round(n * 100) / 100).toString()}%`;
const sum = (list, f) => list.reduce((a, x) => a + f(x), 0);
const number = (v) => (v === '' || v === null || v === undefined ? NaN : Number(v));

/** Limits for small amounts of non-qualifying material. (Article 3.9) */
export function toleranceFor(hs) {
  const ch = Number(hs.slice(0, 2));
  if ([1, 2, 3, 5, 6, 10, 14].includes(ch)) return { max: 7.5, weight: true };
  if (ch <= 24) return { max: 12.5, weight: true };
  return { max: 12.5, weight: false };
}

/** Reads and checks the input. Returns the tidy product and a list of problems that stop the check. */
export function readInput(input) {
  const problems = [];
  const hs = cleanHs(input.hs).slice(0, 6);
  if (hs.length < 6) problems.push('Enter at least six digits of the product code.');
  const exw = number(input.exWorks);
  const fob = number(input.fob);
  const values = { exWorks: exw > 0 ? exw : null, fob: fob > 0 ? fob : null };
  if (!values.exWorks && !values.fob) problems.push('Enter the factory price or the FOB price of one unit.');
  if (values.exWorks && values.fob && values.fob < values.exWorks) problems.push('The FOB price is lower than the factory price. FOB includes the cost of reaching the ship, so check both.');
  const materials = (input.materials ?? []).map((m, i) => {
    const value = number(m.value);
    const name = String(m.name || `Line ${i + 1}`).trim();
    if (!(value >= 0)) problems.push(`Enter a value for ${name}.`);
    if (m.origin && !ORIGINS[m.origin]) problems.push(`${name} has an origin this tool does not know: ${m.origin}.`);
    if (m.role && !ROLES[m.role]) problems.push(`${name} has a type this tool does not know: ${m.role}.`);
    const weight = number(m.weight);
    return { index: i, name, hs: cleanHs(m.hs), value: value >= 0 ? value : 0, weight: weight >= 0 ? weight : null, origin: m.origin || 'unknown', role: m.role || 'material', supplier: m.supplier || '' };
  });
  const top = Math.max(values.exWorks ?? 0, values.fob ?? 0);
  const total = sum(materials.filter((m) => ROLES[m.role]?.value), (m) => m.value);
  if (top && total > top) problems.push('The materials cost more than the product price. Use the same currency, for one unit.');
  const netWeight = number(input.netWeight);
  return { product: { hs, values, netWeight: netWeight > 0 ? netWeight : null, answers: input.answers ?? {}, name: input.name || 'Product' }, materials, problems };
}

const isOriginating = (m) => ORIGINS[m.origin].originating;

function applyTolerance(product, list) {
  const limit = toleranceFor(product.hs);
  const base = Math.max(product.values.exWorks ?? 0, product.values.fob ?? 0);
  const byValue = (sum(list, (m) => m.value) / base) * 100;
  if (byValue <= limit.max) return { ok: true, text: `These come to ${pct(byValue)} of the product value, inside the ${pct(limit.max)} allowance for small amounts.` };
  if (limit.weight && product.netWeight && list.every((m) => m.weight !== null)) {
    const byWeight = (sum(list, (m) => m.weight) / product.netWeight) * 100;
    if (byWeight <= limit.max) return { ok: true, text: `These come to ${pct(byWeight)} of the net weight, inside the ${pct(limit.max)} allowance for small amounts.` };
  }
  return { ok: false, text: `These come to ${pct(byValue)} of the product value, over the ${pct(limit.max)} allowance for small amounts.` };
}

function testShift(term, product, materials) {
  const [word, digits] = SHIFT_WORDS[term.level];
  const foreign = materials.filter((m) => ROLES[m.role].shift && !isOriginating(m));
  const title = `Change of ${word}`;
  const code = product.hs.slice(0, digits);
  const need = `Every material without proof of Indian or UK origin must have a ${word} code other than ${code}${term.exclude.length ? `, and must not come from ${term.exclude.join(', ')}` : ''}.`;
  const bad = [];
  const unclear = [];
  for (const m of foreign) {
    const longest = Math.max(digits, ...term.exclude.map((e) => e.length));
    const excluded = term.exclude.some((e) => m.hs.startsWith(e));
    const same = m.hs.length >= digits && m.hs.slice(0, digits) === code;
    if (excluded || same) bad.push(m);
    else if (m.hs.length < digits) {
      // A short code that already differs settles it; otherwise more digits are needed.
      if (!m.hs || code.startsWith(m.hs)) unclear.push(m);
      else if (term.exclude.some((e) => e.startsWith(m.hs))) unclear.push(m);
    } else if (term.exclude.some((e) => e.startsWith(m.hs) && m.hs.length < longest)) unclear.push(m);
  }
  const out = { title, need, materials: bad.map((m) => m.index) };
  if (!foreign.length) return { ...out, state: 'pass', found: 'All materials have proof of Indian or UK origin.' };
  if (bad.length) {
    const tol = applyTolerance(product, bad);
    const names = bad.map((m) => m.name).join(', ');
    if (!tol.ok) return { ...out, state: 'fail', found: `${names} did not change ${word}. ${tol.text}` };
    if (!unclear.length) return { ...out, state: 'pass', found: `${names} did not change ${word}. ${tol.text}`, tolerance: true };
    // Could the unclear ones push it over the allowance?
    const worst = applyTolerance(product, [...bad, ...unclear]);
    if (worst.ok) return { ...out, state: 'pass', found: worst.text, tolerance: true };
  }
  if (unclear.length && applyTolerance(product, unclear).ok) return { ...out, state: 'pass', found: applyTolerance(product, unclear).text, tolerance: true };
  if (unclear.length) return { ...out, state: 'unknown', ask: `Add at least ${digits} digits of the code for ${unclear.map((m) => m.name).join(', ')}.`, found: 'Some material codes are too short to tell.' };
  return { ...out, state: 'pass', found: `${foreign.length === 1 ? 'The one' : `All ${foreign.length}`} material${foreign.length === 1 ? '' : 's'} without proof changed ${word}.` };
}

export function valueContent(product, materials) {
  const counted = materials.filter((m) => ROLES[m.role].value);
  const vnm = sum(counted.filter((m) => !isOriginating(m)), (m) => m.value);
  const vom = sum(counted.filter(isOriginating), (m) => m.value);
  const { exWorks, fob } = product.values;
  return {
    vnm, vom,
    downExw: exWorks ? ((exWorks - vnm) / exWorks) * 100 : null,
    downFob: fob ? ((fob - vnm) / fob) * 100 : null,
    // Either price may be used for the build-up method; the lower one gives the higher share.
    up: (vom / Math.min(exWorks ?? Infinity, fob ?? Infinity)) * 100,
  };
}

function testValue(term, product, materials) {
  const v = valueContent(product, materials);
  const rows = [
    ['factory price, taking off foreign materials', v.downExw, term.min[0]],
    ['FOB price, taking off foreign materials', v.downFob, term.min[1]],
    ['adding up Indian and UK materials', v.up, term.min[2]],
  ].filter((r) => r[1] !== null).map(([method, got, need]) => ({ method, got, need, ok: got + 1e-9 >= need }));
  const won = rows.find((r) => r.ok);
  const best = rows.reduce((a, b) => (b.got - b.need > a.got - a.need ? b : a));
  const show = won ?? best;
  return {
    title: 'Local value', rows, state: won ? 'pass' : 'fail', materials: [],
    need: `Enough of the price must come from India or the UK. One method is enough: ${term.min[0]}% of the factory price, ${term.min[1]}% of the FOB price, or ${term.min[2]}% from adding up Indian and UK materials.`,
    found: `${pct(show.got)} by ${show.method}. The mark is ${pct(show.need)}.`,
  };
}

function testLimit(term, product, materials) {
  const list = materials.filter((m) => ROLES[m.role].shift && !isOriginating(m) && term.chapters.some((c) => m.hs.startsWith(c)));
  const noCode = materials.filter((m) => ROLES[m.role].shift && !isOriginating(m) && m.hs.length < 2);
  const base = Math.max(product.values.exWorks ?? 0, product.values.fob ?? 0);
  const byValue = (sum(list, (m) => m.value) / base) * 100;
  const byWeight = product.netWeight && list.every((m) => m.weight !== null) ? (sum(list, (m) => m.weight) / product.netWeight) * 100 : null;
  const out = { title: 'Cereal and flour limit', need: `Cereals and flour without proof of Indian or UK origin must stay within ${term.max}% of the value or the net weight.`, materials: list.map((m) => m.index) };
  if (byValue <= term.max || (byWeight !== null && byWeight <= term.max)) {
    if (noCode.length) return { ...out, state: 'unknown', found: 'Some material codes are missing.', ask: `Add the code for ${noCode.map((m) => m.name).join(', ')}.` };
    return { ...out, state: 'pass', found: `They come to ${pct(byValue)} of the value${byWeight === null ? '' : ` and ${pct(byWeight)} of the net weight`}.` };
  }
  return { ...out, state: 'fail', found: `They come to ${pct(byValue)} of the value${byWeight === null ? '' : ` and ${pct(byWeight)} of the net weight`}.` };
}

function testWhollyObtained(product, materials) {
  const foreign = materials.filter((m) => ROLES[m.role].shift && !isOriginating(m));
  const out = { wholly: true, title: 'Grown or made only here', need: 'The product must be grown, raised or made in India or the UK from start to finish.', materials: foreign.map((m) => m.index) };
  if (foreign.length) {
    const tol = applyTolerance(product, foreign);
    if (!tol.ok) return { ...out, state: 'fail', found: `${foreign.map((m) => m.name).join(', ')} ${foreign.length === 1 ? 'has' : 'have'} no proof of Indian or UK origin. ${tol.text}` };
  }
  return testAnswer('whollyObtained', product, { ...out, yes: 'You said it is.', no: 'You said it is not.' });
}

function testAnswer(key, product, t) {
  const a = product.answers[key];
  const { yes, no, ...out } = t;
  if (a === true) return { ...out, state: 'pass', found: yes };
  if (a === false) return { ...out, state: 'fail', found: no };
  return { ...out, state: 'unknown', found: 'Not answered yet.', ask: QUESTIONS[key], question: key };
}

function testTerm(term, product, materials) {
  switch (term.kind) {
    case 'SHIFT': return testShift(term, product, materials);
    case 'QVC': return testValue(term, product, materials);
    case 'LIMIT': return testLimit(term, product, materials);
    case 'WO': return testWhollyObtained(product, materials);
    default: return testAnswer(term.process, product, {
      title: 'Production step', need: `The rule asks that ${PROCESS_WORDS[term.process]}.`, materials: [],
      yes: 'You said this happens.', no: 'You said this does not happen.',
    });
  }
}

const all = (states) => (states.includes('fail') ? 'fail' : states.includes('unknown') ? 'unknown' : 'pass');
const any = (states) => (states.includes('pass') ? 'pass' : states.includes('unknown') ? 'unknown' : 'fail');

function evaluate(rule, product, materials) {
  const paths = rule.options.map((terms) => {
    const tests = terms.map((t) => testTerm(t, product, materials));
    return { tests, state: all(tests.map((t) => t.state)) };
  });
  const everyPartProven = materials.some((m) => m.role === 'material') && materials.every((m) => !ROLES[m.role].shift || isOriginating(m));
  const onlyLocal = everyPartProven && materials.every((m) => !ROLES[m.role].value || isOriginating(m) || m.role === 'retail');
  // Article 3.2(b): made only from materials that already qualify, whatever the product rule says.
  const state = onlyLocal ? 'pass' : any(paths.map((p) => p.state));
  return { paths, state, onlyLocal };
}

// Each extra material doubles the groups to try, so at most this many are tried.
const MOST_TRIED = 12;
/** Which missing supplier proofs would turn a no into a yes? Tries the smallest groups first. */
function proofsThatHelp(rule, product, materials, main) {
  // Keep first the materials that a failed test names, then the costliest, since a costlier proof moves more value.
  // Then put them back in list order.
  const named = new Set(main.paths.flatMap((p) => p.tests.filter((t) => t.state !== 'pass').flatMap((t) => t.materials)));
  const open = materials.filter((m) => ORIGINS[m.origin].provable && ROLES[m.role].value)
    .sort((a, b) => named.has(b.index) - named.has(a.index) || b.value - a.value || a.index - b.index)
    .slice(0, MOST_TRIED).sort((a, b) => a.index - b.index);
  const found = [];
  for (let size = 1; size <= open.length && !found.length; size++) {
    for (const group of combinations(open, size)) {
      const ids = new Set(group.map((m) => m.index));
      const next = materials.map((m) => (ids.has(m.index) ? { ...m, origin: `${m.origin}-proof` } : m));
      if (evaluate(rule, product, next).state === 'pass') found.push(group.map((m) => ({ index: m.index, name: m.name, supplier: m.supplier, value: m.value })));
    }
  }
  return found.sort((a, b) => sum(a, (m) => m.value) - sum(b, (m) => m.value)).slice(0, 3);
}
function* combinations(list, size, start = 0, picked = []) {
  if (picked.length === size) { yield picked; return; }
  for (let i = start; i <= list.length - (size - picked.length); i++) yield* combinations(list, size, i + 1, [...picked, list[i]]);
}

export function check(input) {
  const { product, materials, problems } = readInput(input);
  if (problems.length) return { verdict: 'incomplete', problems, product, materials };
  const rows = findRules(product.hs);
  if (!rows.length) return { verdict: 'incomplete', problems: [`No rule was found for ${product.hs}. Check the code.`], product, materials };
  if (rows.length > 1 && !(Number(input.variant) >= 0 && Number(input.variant) < rows.length && input.variant !== null && input.variant !== '')) {
    return { verdict: 'choose', variants: rows.map((r) => r.variant), problems: ['This code has more than one rule. Pick the line that describes the product.'], product, materials, rule: rows[0] };
  }
  const rule = rows.length > 1 ? rows[Number(input.variant)] : rows[0];
  const farm = rule.options.some((terms) => terms.some((t) => t.kind === 'WO'));
  if (!farm && !materials.some((m) => m.role === 'material')) return { verdict: 'incomplete', problems: ['Add the materials that go into one unit.'], product, materials, rule };
  const main = evaluate(rule, product, materials);
  const general = [
    testAnswer('realWork', product, {
      title: 'Real production', need: 'Packing, labelling, sorting, cleaning or simple assembly alone is not enough.', materials: [],
      yes: 'You said more than that is done here.', no: 'You said only simple work is done here.',
    }),
    testAnswer('directRoute', product, {
      title: 'Route', need: 'The goods must travel straight to the UK, or stay under customs control anywhere they stop.', materials: [],
      yes: 'You said they do.', no: 'You said they do not.',
    }),
  ];
  const state = all([main.state, ...general.map((t) => t.state)]);
  const verdict = { pass: 'qualifies', fail: 'no', unknown: 'unclear' }[state];
  const open = [...(main.state === 'unknown' ? main.paths.filter((p) => p.state === 'unknown').flatMap((p) => p.tests) : []), ...general].filter((t) => t.state === 'unknown');
  const criterion = state !== 'pass' ? null : main.onlyLocal ? 'PE' : main.paths.find((p) => p.state === 'pass').tests.some((t) => t.wholly) ? 'WO' : 'PSR';
  return {
    verdict, rule, criterion, paths: main.paths, general, onlyLocal: main.onlyLocal,
    questions: open.map((t) => ({ key: t.question ?? null, text: t.ask })),
    help: main.state === 'pass' ? [] : proofsThatHelp(rule, product, materials, main),
    value: valueContent(product, materials), product, materials,
    warnings: [
      ...(rule.unsure ? [`The layout of the official table is unclear for ${rule.code}. Read that row yourself before you rely on this.`] : []),
      ...(product.answers.MELT === true && materials.some((m) => m.role === 'material' && !isOriginating(m) && m.hs.startsWith('72')) ? ['You said the steel is melted and poured here, but the list has steel without proof of Indian or UK origin. Check which is right.'] : []),
      ...(materials.some((m) => m.origin === 'unknown') ? ['Materials with an unknown origin count as foreign.'] : []),
    ],
  };
}

/** The rule in plain words. */
export function ruleInWords(rule) {
  const term = (t) => {
    if (t.kind === 'SHIFT') return `foreign materials change ${SHIFT_WORDS[t.level][0]}${t.exclude.length ? `, and none come from ${t.exclude.join(', ')}` : ''}`;
    if (t.kind === 'QVC') return new Set(t.min).size === 1 ? `at least ${t.min[0]}% local value` : `at least ${t.min[0]}% local value on the factory price (or ${t.min[1]}% on FOB, or ${t.min[2]}% by adding up)`;
    if (t.kind === 'LIMIT') return `foreign cereals and flour stay within ${t.max}%`;
    if (t.kind === 'WO') return 'the product is grown or made only in India or the UK';
    return PROCESS_WORDS[t.process];
  };
  return rule.options.map((o) => o.map(term).join(', and ')).join('; or ');
}
