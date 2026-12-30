import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check, toleranceFor, valueContent, QUESTIONS } from '../src/check.js';
import { RULES, findRules, parseTerm } from '../src/rules-uk-india.js';

const yes = { realWork: true, directRoute: true };
const make = (hs, exWorks, materials, more = {}) => ({ hs, exWorks, materials, answers: yes, ...more });
const mat = (hs, value, origin = 'other', more = {}) => ({ name: `M${hs}`, hs, value, origin, ...more });
const example = (n) => JSON.parse(readFileSync(new URL(`../examples/${n}.json`, import.meta.url)));

test('every rule row parses and every chapter except the reserved 77 has one', () => {
  const chapters = new Set(RULES.filter((r) => r.code.length === 2).map((r) => r.code));
  for (let i = 1; i <= 97; i++) assert.equal(chapters.has(String(i).padStart(2, '0')), i !== 77, `chapter ${i}`);
  assert.ok(RULES.every((r) => r.options.length && /^\d{2}(\d{2}){0,2}$/.test(r.code)));
  assert.throws(() => parseTerm('CTX'));
});

test('the narrowest row wins', () => {
  assert.equal(findRules('841391')[0].rule, 'CTH/STD');
  assert.equal(findRules('841370')[0].rule, 'CTSH/STD');
  assert.equal(findRules('842230')[0].rule, 'CTSH+STD');
  assert.equal(findRules('090121')[0].rule, 'CTSH');
  assert.equal(findRules('090611')[0].rule, 'WO');
  assert.deepEqual(findRules('770000'), []);
});

test('shirt from foreign fabric qualifies: heading changes and value is above the mark', () => {
  const r = check(example('cotton-shirt'));
  assert.equal(r.verdict, 'qualifies');
  assert.equal(r.criterion, 'PSR');
  // 620 - (260 + 12 + 9) = 339; 339 / 620 = 54.68%. The carton is left out.
  assert.equal(r.value.vnm, 281);
  assert.equal(Math.round(r.value.downExw * 100) / 100, 54.68);
});

test('both parts of an "and" rule must hold', () => {
  const r = check(make('620520', 100, [mat('520832', 70)]));
  assert.equal(r.verdict, 'no');
  assert.deepEqual(r.paths[0].tests.map((t) => t.state), ['pass', 'fail']);
});

test('one side of an "or" rule is enough', () => {
  // 8501: CTH or standard value. A foreign motor part from 8501 fails CTH, but the value holds.
  const r = check(make('850140', 100, [mat('850120', 40)]));
  assert.equal(r.verdict, 'qualifies');
  assert.deepEqual(r.paths.map((p) => p.state), ['fail', 'pass']);
});

test('change of chapter, heading and subheading look at 2, 4 and 6 digits', () => {
  assert.equal(check(make('691110', 100, [mat('690721', 20)])).verdict, 'no'); // CC, same chapter
  assert.equal(check(make('691110', 100, [mat('250700', 20)])).verdict, 'qualifies');
  assert.equal(check(make('640399', 100, [mat('640610', 90)])).verdict, 'qualifies'); // CTH only, 6406 is another heading
  assert.equal(check(make('640399', 100, [mat('640391', 90)])).verdict, 'no');
  assert.equal(check(make('271019', 100, [mat('271012', 90)])).verdict, 'qualifies'); // CTSH
});

test('small amounts allowance is 12.5% of value for industrial goods', () => {
  assert.deepEqual(toleranceFor('640399'), { max: 12.5, weight: false });
  assert.deepEqual(toleranceFor('010121'), { max: 7.5, weight: true });
  assert.deepEqual(toleranceFor('200819'), { max: 12.5, weight: true });
  assert.equal(check(make('640399', 100, [mat('640391', 12.5)])).verdict, 'qualifies');
  assert.equal(check(make('640399', 100, [mat('640391', 12.6)])).verdict, 'no');
  // two small ones add up
  assert.equal(check(make('640399', 100, [mat('640391', 7), mat('640319', 7)])).verdict, 'no');
});

test('food may use weight for the allowance', () => {
  const input = make('190531', 100, [mat('190590', 20, 'other', { weight: 0.1 })], { netWeight: 1 });
  assert.equal(check(input).verdict, 'qualifies');
  assert.equal(check({ ...input, netWeight: 0.5 }).verdict, 'no');
});

test('excluded headings count as unchanged', () => {
  assert.equal(findRules('180631')[0].rule, 'CTH-1805');
  assert.equal(check(make('180631', 100, [mat('180500', 40)])).verdict, 'no');
  assert.equal(check(make('180631', 100, [mat('180400', 40)])).verdict, 'qualifies');
});

test('cereal limit has no small amounts allowance', () => {
  assert.equal(check(make('190230', 100, [mat('100119', 30)])).verdict, 'qualifies');
  assert.equal(check(make('190230', 100, [mat('100119', 31)])).verdict, 'no');
  assert.equal(check(make('190410', 100, [mat('100610', 60)])).verdict, 'qualifies');
});

test('value methods: build-down on either price and build-up', () => {
  const v = valueContent({ values: { exWorks: 100, fob: 110 } }, [
    { value: 58, origin: 'other', role: 'material' }, { value: 36, origin: 'IN-proof', role: 'material' }]);
  assert.equal(v.downExw, 42);
  assert.equal(Math.round(v.downFob * 100) / 100, 47.27);
  assert.equal(v.up, 36);
  // Build-down fails (39 and none), build-up saves it.
  const r = check(make('620520', 100, [mat('520832', 61), mat('960621', 35, 'IN-proof')]));
  assert.equal(r.verdict, 'qualifies');
  assert.ok(r.paths[0].tests[1].rows[1].ok);
});

test('jewellery needs a choice, then uses its own low mark', () => {
  const base = make('711319', 1000, [mat('710813', 960)]);
  const ask = check(base);
  assert.equal(ask.verdict, 'choose');
  assert.equal(ask.variants.length, 5);
  assert.equal(check({ ...base, variant: 0 }).verdict, 'qualifies'); // plain, 3.5%
  assert.equal(check({ ...base, variant: 1 }).verdict, 'no'); // gemstones, 6%
  assert.equal(check({ ...base, variant: 9 }).verdict, 'choose');
});

test('retail packing counts in value but not in the code change; cartons never count', () => {
  const r = check(make('640399', 100, [mat('410712', 20), mat('640399', 60, 'other', { role: 'shipping' }), mat('640391', 40, 'other', { role: 'retail' })]));
  assert.equal(r.verdict, 'qualifies');
  assert.equal(r.value.vnm, 60);
});

test('Indian material without proof counts as foreign, and the fix list names it', () => {
  const r = check(make('620520', 100, [mat('520832', 50, 'other'), mat('960621', 20, 'IN'), mat('580710', 5, 'IN')]));
  assert.equal(r.verdict, 'no'); // 25% local
  // 100 - 50 - 5 = 45% once the buttons are proven
  assert.deepEqual(r.help[0].map((m) => m.name), ['M960621']);
  const fixed = check(make('620520', 100, [mat('520832', 50), mat('960621', 20, 'IN-proof'), mat('580710', 5, 'IN')]));
  assert.equal(fixed.verdict, 'qualifies');
});

test('the fix list needs a group when no single proof is enough, and stays empty when nothing helps', () => {
  const r = check(make('620520', 100, [mat('520832', 55), mat('960621', 10, 'IN'), mat('580710', 10, 'IN')]));
  assert.equal(r.verdict, 'no');
  assert.equal(r.help[0].length, 2);
  assert.deepEqual(check(make('620520', 100, [mat('520832', 90), mat('960621', 1, 'IN')])).help, []);
});

test('with more than 12 materials that could get proof, the fix list tries those that break the rule, then the costliest', () => {
  // Value rule: 12 small Indian parts come first in the list, and the engine that fixes it comes last.
  const small = Array.from({ length: 12 }, (_, i) => mat('8708', 1, 'IN', { name: `Part ${i + 1}` }));
  const car = check(make('870323', 100, [mat('7208', 50), ...small, mat('840734', 30, 'IN', { name: 'Engine' })]));
  assert.equal(car.verdict, 'no'); // 100 - 92 = 8% local, the mark is 35%
  // 100 - 62 = 38% once the engine is proven
  assert.deepEqual(car.help[0].map((m) => m.name), ['Engine']);
  // Change of chapter: 12 costlier grains change chapter, and the 3 cheap flours listed last don't.
  const grain = Array.from({ length: 12 }, (_, i) => mat('100199', 6, 'IN', { name: `Grain ${i + 1}` }));
  const flour = Array.from({ length: 3 }, (_, i) => mat('110100', 5, 'IN', { name: `Flour ${i + 1}` }));
  const r = check(make('110100', 100, [...grain, ...flour]));
  assert.equal(r.verdict, 'no'); // flour is 15% of the value, over the 12.5% allowance
  // Proof for one flour leaves 10%, inside the allowance
  assert.deepEqual(r.help.map((g) => g.map((m) => m.name)), [['Flour 1'], ['Flour 2'], ['Flour 3']]);
});

test('all proven materials give the "produced exclusively" code, even where the value rule would fail', () => {
  const r = check(make('620520', 100, [mat('520832', 30, 'IN-proof')]));
  assert.equal(r.verdict, 'qualifies');
  assert.equal(r.criterion, 'PE');
});

test('farm goods ask whether they are wholly local', () => {
  // Fertiliser is used up, so it does not count, but the tool must still ask where the fruit was grown.
  for (const list of [[mat('310210', 5, 'other', { role: 'indirect' })], []]) {
    const r = check(make('080450', 100, list));
    assert.equal(r.verdict, 'unclear');
    assert.equal(r.questions[0].key, 'whollyObtained');
    assert.equal(check({ ...make('080450', 100, list), answers: { ...yes, whollyObtained: true } }).criterion, 'WO');
  }
  assert.equal(check(make('091030', 100, [mat('091030', 60, 'IN-proof')])).criterion, 'PE');
  const nuts = make('080132', 100, [mat('080131', 60)]);
  assert.equal(check(nuts).verdict, 'no'); // foreign raw cashew
  const mixed = make('080450', 100, [mat('080450', 5)]);
  const r = check(mixed);
  assert.equal(r.verdict, 'unclear');
  assert.equal(r.questions[0].key, 'whollyObtained');
  assert.equal(check({ ...mixed, answers: { ...yes, whollyObtained: true } }).criterion, 'WO');
});

test('production steps are asked for, and an unmet rule elsewhere does not block them', () => {
  const steel = make('721049', 100, [mat('720839', 60)]);
  assert.deepEqual(check(steel).questions[0], { key: 'MELT', text: QUESTIONS.MELT });
  assert.equal(check({ ...steel, answers: { ...yes, MELT: false } }).verdict, 'no');
  const claimed = check({ ...steel, answers: { ...yes, MELT: true } });
  assert.equal(claimed.verdict, 'qualifies');
  assert.match(claimed.warnings[0], /melted and poured/);
  const soap = make('340111', 100, [mat('340120', 50)]);
  assert.equal(check(soap).verdict, 'unclear');
  assert.equal(check({ ...soap, answers: { ...yes, REACTION: true } }).verdict, 'qualifies');
});

test('simple packing or a broken route stops the claim', () => {
  const ok = make('640399', 100, [mat('410712', 20)]);
  assert.equal(check({ ...ok, answers: { ...yes, realWork: false } }).verdict, 'no');
  assert.equal(check({ ...ok, answers: { ...yes, directRoute: false } }).verdict, 'no');
  assert.equal(check({ ...ok, answers: {} }).verdict, 'unclear');
  assert.equal(check({ ...ok, answers: {} }).questions.length, 2);
});

test('short material codes are only a problem when they could matter', () => {
  assert.equal(check(make('640399', 100, [mat('41', 20)])).verdict, 'qualifies');
  const r = check(make('640399', 100, [mat('64', 50)]));
  assert.equal(r.verdict, 'unclear');
  assert.match(r.questions[0].text, /4 digits/);
  assert.equal(check(make('640399', 100, [mat('', 50)])).verdict, 'unclear');
  assert.equal(check(make('640399', 100, [mat('', 5)])).verdict, 'qualifies'); // too small to matter
  assert.equal(check(make('640399', 100, [mat('410712', 5, 'other', { role: 'retail' })])).verdict, 'incomplete');
});

test('bad input is refused with a reason, never guessed', () => {
  for (const bad of [
    make('6403', 100, [mat('41', 1)]), make('640399', '', [mat('41', 1)]), make('640399', 100, []),
    make('640399', 100, [mat('410712', 'abc')]), make('640399', 100, [mat('410712', -5)]),
    make('640399', 100, [mat('410712', 160)]), make('640399', 100, [mat('410712', 5, 'Mars')]),
    make('640399', 100, [mat('410712', 5)], { fob: 90 }), make('770000', 100, [mat('410712', 5)]),
  ]) {
    const r = check(bad);
    assert.equal(r.verdict, 'incomplete');
    assert.ok(r.problems.length && r.problems.every((p) => p.endsWith('.')));
  }
});

test('rows with an unclear layout in the source carry a warning', () => {
  assert.match(check(make('870899', 100, [mat('730890', 20)])).warnings[0], /8708/);
  assert.equal(check(make('640399', 100, [mat('410712', 20)])).warnings.length, 0);
});

test('tap example passes on the change of code alone', () => {
  const r = check(example('brass-tap'));
  // 8481 is CTSH or standard value; the casting is 848190 and the tap 848180, so the subheading changes.
  assert.equal(r.verdict, 'qualifies');
});
