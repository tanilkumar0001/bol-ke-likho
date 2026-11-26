// Run with: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, findTeeth, parseCheckin, checkinMissing, parseCommand, buildCaseSheet, findNextVisit, isYes, isNo, caseSheetJSON } from '../js/parser.js';
import { closestDrugs } from '../js/drugs.js';
import { DEMOS } from '../js/demo.js';

const teeth = s => findTeeth(normalize(s)).map(t => t.tooth);

test('tooth numbers from spoken English, Telugu and Hindi', () => {
  assert.deepEqual(teeth('lower right six lo deep cavity undi'), ['46']);
  assert.deepEqual(teeth('upper left seven mein abscess hai'), ['27']);
  assert.deepEqual(teeth('కింద కుడి ఆరు'), ['46']);
  assert.deepEqual(teeth('नीचे बाएं छह'), ['36']);
  assert.deepEqual(teeth('tooth 36 has caries'), ['36']);
  assert.deepEqual(teeth('tooth number four six'), ['46']);
  assert.deepEqual(teeth('photo forty six'), ['46']);
  assert.deepEqual(teeth('right lower first molar'), ['46']);
  assert.deepEqual(teeth('lower right'), []);              // no number: no guess
  assert.deepEqual(teeth('42 years old'), []);              // ages are not teeth
});

test('check-in in Telugu script with English words', () => {
  const c = parseCheckin(DEMOS.te.checkin);
  assert.equal(c.name, 'Ramesh');
  assert.equal(c.age, 42);
  assert.equal(c.phone, '9000012345');
  assert.equal(c.complaint, 'Pain in lower right tooth for 3 days');
  assert.deepEqual(checkinMissing(c), []);
});

test('check-in in Hindi script', () => {
  const c = parseCheckin(DEMOS.hi.checkin);
  assert.equal(c.name, 'Sunita');
  assert.equal(c.age, 35);
  assert.equal(c.phone, '9123456780');
  assert.equal(c.complaint, 'Pain and swelling in upper left tooth for 2 days');
});

test('check-in asks again only for what is missing', () => {
  const c = parseCheckin('naa peru Lakshmi, pannu noppi');
  assert.equal(c.name, 'Lakshmi');
  assert.deepEqual(checkinMissing(c), ['age', 'phone']);
  assert.equal(parseCheckin('my number is nine eight four double eight one two three four five').phone, '9848812345');
});

test('yes / no in three languages', () => {
  assert.ok(isYes('అవును')); assert.ok(isYes('haan ji')); assert.ok(isYes('yes correct'));
  assert.ok(isNo('కాదు')); assert.ok(isNo('नहीं'));
});

test('voice commands after the wake word', () => {
  assert.deepEqual(parseCommand('Dentyaan, photo lower right six'), { type: 'photo', tooth: '46' });
  assert.deepEqual(parseCommand('dentyan next visit one week'), { type: 'next', days: 7 });
  assert.deepEqual(parseCommand('Dentyaan next visit after 3 days'), { type: 'next', days: 3 });
  assert.deepEqual(parseCommand('Dentyaan, stop visit'), { type: 'stop' });
  assert.equal(parseCommand('lower right six photo'), null); // no wake word, no command
  assert.deepEqual(findNextVisit(normalize('rendu vaaralu tarvata randi')), { days: 14 });
});

const run = (demo) => {
  const lines = demo.lines.map((l, i) => ({ id: `L${i + 1}`, ...l, command: parseCommand(l.text) }));
  return buildCaseSheet(lines, parseCheckin(demo.checkin), { visitDate: new Date('2026-11-28T10:00:00+05:30') });
};

test('Telugu visit becomes a full case sheet', () => {
  const s = run(DEMOS.te);
  assert.deepEqual(s.findings['46'].map(f => f.key).sort(), ['deepcaries', 'irrev', 'top']);
  assert.equal(s.diagnosis[0].text, 'Symptomatic irreversible pulpitis wrt 46');
  assert.deepEqual(s.plan.map(p => p.key), ['iopa', 'rct', 'crown']);
  assert.equal(s.plan.find(p => p.key === 'rct').sittings, 3);
  assert.deepEqual(s.prescription.map(r => [r.drug, r.dose, r.freq, r.days]), [
    ['Amoxicillin + Clavulanic acid', '625 mg', 'BD', 5],
    ['Aceclofenac + Paracetamol', '100/325 mg', 'BD', 3],
    ['Pantoprazole', '40 mg', 'OD', 5],
  ]);
  assert.ok(s.medicalHistory.some(m => m.text === 'Diabetes'));
  assert.equal(s.nextVisit.days, 7);
  assert.equal(s.advice.length, 3);
  assert.ok(s.history.some(h => /night/.test(h.text)));
});

test('Hindi visit: allergy, extraction, low-confidence question', () => {
  const s = run(DEMOS.hi);
  assert.equal(s.diagnosis[0].text, 'Periapical abscess wrt 27');
  assert.ok(s.plan.some(p => p.key === 'extraction' && p.tooth === '27'));
  assert.ok(s.plan.some(p => p.key === 'opg'));
  assert.ok(s.medicalHistory.some(m => m.text === 'Allergy: Penicillin' && m.alert));
  assert.deepEqual(s.prescription.map(r => [r.drug, r.freq, r.days]), [
    ['Azithromycin', 'OD', 3], ['Metronidazole', 'TDS', 5], ['Paracetamol', 'SOS', null],
  ]);
  assert.equal(s.questions[0].text, 'Did you say tooth 27 or 17?');
  assert.equal(s.nextVisit.days, 3);
});

test('English visit and "Not mentioned" for anything not said', () => {
  const s = run(DEMOS.en);
  assert.ok(s.findings['15'] && s.findings['16']);
  assert.ok(s.plan.some(p => p.key === 'scaling'));
  assert.equal(s.plan.filter(p => p.key === 'filling').length, 2);
  const j = caseSheetJSON(s, { name: 'Arjun', age: 28, phone: '9876543210' });
  assert.equal(j.medical_history, 'Not mentioned');
  assert.equal(s.nextVisit.days, 14);
});

test('unknown medicine names get the three closest options', () => {
  const opts = closestDrugs('augmenten').map(d => d.label);
  assert.equal(opts.length, 3);
  assert.equal(opts[0], 'Amoxicillin + Clavulanic acid');
  const s = buildCaseSheet([{ id: 'L1', speaker: 'dentist', text: 'tablet metrogil 400 twice a day', conf: 0.9 }], {});
  assert.ok(s.prescription.length === 0 && s.unknownDrugs[0].options.includes('Metronidazole'));
});
