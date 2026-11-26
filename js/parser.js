// Bol ke Likho: rules-based understanding of spoken Telugu / Hindi / English
// (and code-mixed speech) for a dental visit. No network, no API keys.
//
// Everything here is pure logic so it runs in the browser and in Node tests.

import { DRUGS, closestDrugs } from './drugs.js';

// ---------------------------------------------------------------------------
// 1. Normalisation: native script keywords -> romanised tokens, digits -> ASCII
// ---------------------------------------------------------------------------

// Multi-word phrases first, then single words. Telugu is agglutinative, so a
// key also matches a word that starts with it (పన్నులో -> pannu lo).
const NATIVE_PHRASES = [
  ['రూట్ కెనాల్', 'root canal'], ['రూట్ కెనాల్‌', 'root canal'], ['రూట్ కానాల్', 'root canal'],
  ['ఎక్స్ రే', 'x ray'], ['ఎక్స్‌రే', 'x ray'], ['ఎక్స్-రే', 'x ray'],
  ['रूट कैनाल', 'root canal'], ['रूट केनाल', 'root canal'], ['एक्स रे', 'x ray'], ['एक्स-रे', 'x ray'], ['एक्सरे', 'x ray'],
  ['मेरा नाम', 'mera naam'], ['నా పేరు', 'naa peru'],
];

const NATIVE_WORDS = {
  // Telugu
  'పైన': 'paina', 'పై': 'pai', 'కింద': 'kinda', 'కింది': 'kindi', 'క్రింద': 'kinda', 'ఎడమ': 'edama', 'కుడి': 'kudi',
  'ఒకటి': 'okati', 'రెండు': 'rendu', 'మూడు': 'moodu', 'నాలుగు': 'nalugu', 'ఐదు': 'aidu', 'ఆరు': 'aaru', 'ఏడు': 'edu', 'ఎనిమిది': 'enimidi', 'పది': 'padi',
  'పన్ను': 'pannu', 'పళ్ళు': 'pallu', 'నొప్పి': 'noppi', 'వాపు': 'vapu', 'రోజులు': 'rojulu', 'రోజుల': 'rojula', 'రోజు': 'roju', 'వారం': 'vaaram',
  'సార్లు': 'saarlu', 'సారి': 'saari', 'పేరు': 'peru', 'సంవత్సరాలు': 'samvatsaralu', 'సంవత్సరం': 'samvatsaram', 'వయసు': 'vayasu',
  'ఫిల్లింగ్': 'filling', 'పుచ్చు': 'puchu', 'చీము': 'cheemu', 'రక్తం': 'raktham', 'అవును': 'avunu', 'కాదు': 'kaadu', 'సరే': 'sare',
  'ఆర్సిటి': 'rct', 'ఆర్‌సిటి': 'rct', 'ఫోటో': 'photo', 'డెంట్యాన్': 'dentyaan', 'డెంటియాన్': 'dentyaan', 'ఆపు': 'aapu',
  'తర్వాత': 'tarvata', 'తరువాత': 'tarvata', 'నుండి': 'nundi', 'నుంచి': 'nundi', 'ఉంది': 'undi', 'చల్లని': 'challani', 'నీళ్ళు': 'neellu',
  'పంటి': 'panti', 'చిగుళ్ళు': 'chigullu', 'చిగురు': 'chiguru', 'ఊడిపోయింది': 'oodipoyindi', 'కదులుతోంది': 'kadulutondi',
  // Hindi
  'ऊपर': 'upar', 'ऊपरी': 'upar', 'नीचे': 'neeche', 'निचला': 'neeche', 'बाएं': 'baayein', 'बाएँ': 'baayein', 'बायें': 'baayein', 'बाईं': 'baayein', 'बाया': 'baayein', 'बायां': 'baayein',
  'दाएं': 'daayein', 'दाएँ': 'daayein', 'दायें': 'daayein', 'दाईं': 'daayein', 'दाया': 'daayein', 'दायां': 'daayein',
  'एक': 'ek', 'दो': 'do', 'तीन': 'teen', 'चार': 'char', 'पांच': 'paanch', 'पाँच': 'paanch', 'छह': 'chhe', 'छः': 'chhe', 'छे': 'chhe', 'सात': 'saat', 'आठ': 'aath', 'दस': 'das',
  'दांत': 'daant', 'दाँत': 'daant', 'दर्द': 'dard', 'सूजन': 'sujan', 'दिन': 'din', 'हफ्ते': 'hafte', 'हफ़्ते': 'hafte', 'हफ्ता': 'hafta', 'हफ़्ता': 'hafta',
  'बार': 'baar', 'नाम': 'naam', 'मेरा': 'mera', 'साल': 'saal', 'उम्र': 'umr', 'खून': 'khoon', 'कीड़ा': 'keeda', 'कीड़े': 'keeda',
  'फिलिंग': 'filling', 'आरसीटी': 'rct', 'हाँ': 'haan', 'हां': 'haan', 'नहीं': 'nahi', 'सही': 'sahi', 'ठीक': 'theek', 'फोटो': 'photo', 'फ़ोटो': 'photo',
  'डेंट्यान': 'dentyaan', 'डेंटियान': 'dentyaan', 'बाद': 'baad', 'से': 'se', 'है': 'hai', 'ठंडा': 'thanda', 'पानी': 'paani', 'मसूड़े': 'masoode', 'मसूड़ों': 'masoode', 'हिल': 'hil',
};

const NATIVE_KEYS = Object.keys(NATIVE_WORDS).sort((a, b) => b.length - a.length);

function nativeDigitsToAscii(s) {
  return s
    .replace(/[०-९]/g, d => String(d.charCodeAt(0) - 0x0966))
    .replace(/[౦-౯]/g, d => String(d.charCodeAt(0) - 0x0C66));
}

export function normalize(text) {
  let s = nativeDigitsToAscii(String(text || '')).replace(/‌|‍/g, '');
  for (const [k, v] of NATIVE_PHRASES) s = s.split(k).join(` ${v} `);
  const tokens = s.split(/\s+/).map(tok => {
    if (!/[ऀ-ॿఀ-౿]/.test(tok)) return tok;
    const clean = tok.replace(/[।,.!?]/g, '');
    if (NATIVE_WORDS[clean]) return NATIVE_WORDS[clean];
    for (const k of NATIVE_KEYS) {
      if (k.length >= 3 && clean.startsWith(k)) return `${NATIVE_WORDS[k]} ${clean.slice(k.length)}`;
    }
    return tok;
  });
  return tokens.join(' ')
    .toLowerCase()
    .replace(/(\d)\s*-\s*(\d)\s*-\s*(\d)/g, '$1-$2-$3')     // keep 1-0-1 dosing
    .replace(/[“”"(),!?;:]/g, ' ')
    .replace(/(?<!\d)\.(?!\d)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// ---------------------------------------------------------------------------
// 2. Numbers
// ---------------------------------------------------------------------------

const NUM_WORDS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30,
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8,
  // Telugu (romanised)
  okati: 1, okka: 1, okkati: 1, oka: 1, rendu: 2, moodu: 3, mudu: 3, nalugu: 4, naalugu: 4, aidu: 5, ayidu: 5,
  aaru: 6, aru: 6, edu: 7, yedu: 7, enimidi: 8, enmidi: 8, padi: 10,
  // Hindi (romanised)
  ek: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, che: 6, chhah: 6, chah: 6,
  saat: 7, sat: 7, aath: 8, aat: 8, das: 10,
};

export function wordToNum(w) {
  if (w == null) return null;
  if (/^\d+$/.test(w)) return parseInt(w, 10);
  return Object.prototype.hasOwnProperty.call(NUM_WORDS, w) ? NUM_WORDS[w] : null;
}

const NUM_ALT = Object.keys(NUM_WORDS).sort((a, b) => b.length - a.length).join('|');
const NUM_RE = `(\\d+|${NUM_ALT})`;

// ---------------------------------------------------------------------------
// 3. Teeth (FDI numbering)
// ---------------------------------------------------------------------------

const UPPER = 'upper|top|maxillary|upar|oopar|pai|paina|paiki|pai vaipu';
const LOWER = 'lower|bottom|mandibular|neeche|niche|kinda|kindi|kindha|krinda';
const LEFT = 'left|edama|edam|baayein|baaye|bayen|baayan|baya';
const RIGHT = 'right|kudi|daayein|daaye|dayen|daayan|daya';
const TOOTH_WORD = '(?:side\\s+|vaipu\\s+|taraf\\s+)?(?:tooth\\s+|teeth\\s+|molar\\s+|premolar\\s+|canine\\s+|pannu\\s+|panti\\s+|daant\\s+|ka\\s+|ki\\s+|ke\\s+|number\\s+|no\\s+)*';

const RE_VH = new RegExp(`\\b(${UPPER}|${LOWER})\\s+(${LEFT}|${RIGHT})\\s+${TOOTH_WORD}${NUM_RE}\\b`, 'g');
const RE_HV = new RegExp(`\\b(${LEFT}|${RIGHT})\\s+(${UPPER}|${LOWER})\\s+${TOOTH_WORD}${NUM_RE}\\b`, 'g');
const RE_FDI_CTX = /\b(?:tooth|teeth|number|no|fdi|pannu|daant)\s+(?:number\s+)?([1-4])\s?([1-8])\b/g;
const RE_FDI_SUFFIX = /\b([1-4][1-8])\s+(?:lo|loni|mein|me|pe|par|ki|ka|ke|tooth|pannu|daant|ku|ni)\b/g;
const RE_FDI_WORDS = new RegExp(`\\b(?:tooth|teeth|number|photo|picture)\\s+(one|two|three|four)\\s+(${['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'].join('|')})\\b`, 'g');
const RE_FDI_TENS = /\b(?:tooth|teeth|number|photo|picture)\s+(eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|twenty|thirty|forty)(?:\s+(one|two|three|four|five|six|seven|eight))?\b/g;
const TENS = { twenty: 2, thirty: 3, forty: 4 };
const TEENS = { eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18 };

const isUpper = w => new RegExp(`^(${UPPER})$`).test(w);
const isLeft = w => new RegExp(`^(${LEFT})$`).test(w);

export function quadrantOf(vert, horiz) {
  const up = isUpper(vert), left = isLeft(horiz);
  if (up && !left) return 1;
  if (up && left) return 2;
  if (!up && left) return 3;
  return 4;
}

export const VALID_FDI = new Set();
for (let q = 1; q <= 4; q++) for (let p = 1; p <= 8; p++) VALID_FDI.add(`${q}${p}`);

// Returns [{tooth:'46', index}] in order of appearance.
const TOOTH_TYPES = [
  [/\b(?:first|1st) molar\b/g, '6'], [/\b(?:second|2nd) molar\b/g, '7'], [/\b(?:third|3rd) molar\b/g, '8'], [/\bwisdom tooth\b/g, '8'],
  [/\b(?:first|1st) premolar\b/g, '4'], [/\b(?:second|2nd) premolar\b/g, '5'], [/\bcentral incisor\b/g, '1'], [/\blateral incisor\b/g, '2'], [/\bcanine\b/g, '3'],
];

export function findTeeth(norm) {
  for (const [re, d] of TOOTH_TYPES) norm = norm.replace(re, m => d + ' '.repeat(m.length - 1));
  const out = [];
  const add = (t, i) => { if (VALID_FDI.has(t) && !out.some(o => o.index === i)) out.push({ tooth: t, index: i }); };
  for (const m of norm.matchAll(RE_VH)) { const n = wordToNum(m[3]); if (n >= 1 && n <= 8) add(`${quadrantOf(m[1], m[2])}${n}`, m.index); }
  for (const m of norm.matchAll(RE_HV)) { const n = wordToNum(m[3]); if (n >= 1 && n <= 8) add(`${quadrantOf(m[2], m[1])}${n}`, m.index); }
  for (const m of norm.matchAll(RE_FDI_CTX)) add(`${m[1]}${m[2]}`, m.index);
  for (const m of norm.matchAll(RE_FDI_SUFFIX)) add(m[1], m.index);
  for (const m of norm.matchAll(RE_FDI_WORDS)) add(`${wordToNum(m[1])}${wordToNum(m[2])}`, m.index);
  for (const m of norm.matchAll(RE_FDI_TENS)) {
    if (TEENS[m[1]]) add(String(TEENS[m[1]]), m.index);
    else if (TENS[m[1]] && m[2]) add(`${TENS[m[1]]}${wordToNum(m[2])}`, m.index);
  }
  // "wisdom tooth" with a side, e.g. "lower left wisdom tooth"
  const wis = new RegExp(`\\b(${UPPER}|${LOWER})\\s+(${LEFT}|${RIGHT})\\s+wisdom`, 'g');
  for (const m of norm.matchAll(wis)) add(`${quadrantOf(m[1], m[2])}8`, m.index);
  return out.sort((a, b) => a.index - b.index);
}

// A region without a tooth number ("lower right"), used in complaints.
export function findRegion(norm) {
  const m = norm.match(new RegExp(`\\b(${UPPER}|${LOWER})\\s+(${LEFT}|${RIGHT})\\b`)) ||
            norm.match(new RegExp(`\\b(${LEFT}|${RIGHT})\\s+(${UPPER}|${LOWER})\\b`));
  if (m) {
    const [v, h] = isUpper(m[1]) || new RegExp(`^(${LOWER})$`).test(m[1]) ? [m[1], m[2]] : [m[2], m[1]];
    return `${isUpper(v) ? 'upper' : 'lower'} ${isLeft(h) ? 'left' : 'right'}`;
  }
  if (/\b(front|mundu|aage|samne)\b/.test(norm)) return 'front';
  return null;
}

export function toothName(fdi) {
  const q = +fdi[0], p = +fdi[1];
  const side = { 1: 'upper right', 2: 'upper left', 3: 'lower left', 4: 'lower right' }[q];
  const type = { 1: 'central incisor', 2: 'lateral incisor', 3: 'canine', 4: 'first premolar', 5: 'second premolar', 6: 'first molar', 7: 'second molar', 8: 'third molar' }[p];
  return `${side} ${type}`;
}

// ---------------------------------------------------------------------------
// 4. Clinical vocabulary
// ---------------------------------------------------------------------------

// Order matters: more specific first. `rank` decides the main diagnosis per tooth.
const CONDITIONS = [
  { key: 'abscess', label: 'Periapical abscess', rank: 10, re: /\b(abscess|pus|cheemu|mavaad|mawad|periapical lesion|sinus tract)\b/ },
  { key: 'irrev', label: 'Symptomatic irreversible pulpitis', rank: 9, re: /\b(irreversible pulpitis|pulp (?:is )?(?:exposed|involved|exposure)|nerve (?:is )?(?:involved|affected|damaged|inflamed)|naram (?:debba|vapu))\b/ },
  { key: 'pulpitis', label: 'Pulpitis', rank: 8, re: /\b(pulpitis|reversible pulpitis)\b/ },
  { key: 'fracture', label: 'Fractured tooth', rank: 7, re: /\b(fracture|fractured|broken|cracked|crack|virigindi|toot gaya|tuta)\b/ },
  { key: 'deepcaries', label: 'Deep dental caries', rank: 6, re: /\b(deep (?:cavity|caries|decay)|deep carious)\b/ },
  { key: 'caries', label: 'Dental caries', rank: 5, re: /\b(cavity|cavities|caries|carious|decay|decayed|keeda|keede|puchu|puppi|sadan)\b/ },
  { key: 'impacted', label: 'Impacted tooth', rank: 5, re: /\b(impacted|impaction)\b/ },
  { key: 'mobility', label: 'Mobility', rank: 4, re: /\b(mobile|mobility|loose|kadulutondi|kadulu|hil raha|hilta)\b/ },
  { key: 'top', label: 'Tender on percussion', rank: 3, re: /\b(tender on percussion|top positive|percussion positive|tenderness|tender)\b/ },
  { key: 'sensitivity', label: 'Dentine hypersensitivity', rank: 2, re: /\b(sensitivity|sensitive|hypersensitivity|jivvu|jhanjhanahat|thanda lagta)\b/ },
  { key: 'missing', label: 'Missing', rank: 1, re: /\b(missing|oodipoyindi)\b/ },
];

const GENERAL_FINDINGS = [
  { label: 'Calculus and stains', re: /\b(calculus|tartar|stains|staining|deposits)\b/ },
  { label: 'Generalised gingivitis', re: /\b(gingivitis|gums? (?:are )?(?:bleeding|swollen|inflamed)|bleeding gums|chigullu (?:vapu|raktham)|masoode)\b/ },
  { label: 'Poor oral hygiene', re: /\b(poor (?:oral )?hygiene|oral hygiene (?:is )?poor)\b/ },
];

const PROCEDURES = [
  { key: 'rct', label: 'Root canal treatment (RCT)', re: /\b(rct|root canal|r c t|endodontic treatment)\b/ },
  { key: 'pulpotomy', label: 'Pulpotomy', re: /\b(pulpotomy)\b/ },
  { key: 'extraction', label: 'Extraction', re: /\b(extraction|extract|remove (?:the|this|that) tooth|teeseyali|teeyali|tiyyali|nikalna|nikaalna|nikal)\b/ },
  { key: 'filling', label: 'Restoration (filling)', re: /\b(filling|restoration|composite|gic|cement)\b/ },
  { key: 'crown', label: 'Crown (cap)', re: /\b(crown|cap)\b/ },
  { key: 'scaling', label: 'Scaling and polishing', re: /\b(scaling|cleaning|polishing|clean(?:ing)? (?:the )?teeth)\b/ },
  { key: 'iopa', label: 'IOPA X-ray', re: /\b(iopa|rvg|x ray|xray|x-ray)\b/ },
  { key: 'opg', label: 'OPG X-ray', re: /\b(opg)\b/ },
  { key: 'implant', label: 'Implant', re: /\b(implant)\b/ },
  { key: 'bridge', label: 'Bridge', re: /\b(bridge)\b/ },
];

const ADVICE = [
  { label: 'Warm saline rinses, 3 times a day', re: /\b(warm (?:salt|saline) water|salt water|saline (?:rinse|gargle)|gargle|uppu neellu|namak paani)\b/ },
  { label: 'Avoid chewing on the treated side', re: /\b(don'?t chew|do not chew|avoid chewing|namala?kandi|mat chabana|mat chabao|chew on the other side)\b/ },
  { label: 'Soft diet for 2 days', re: /\b(soft (?:food|diet)|methati|naram khana)\b/ },
  { label: 'Avoid very hot and cold food', re: /\b(avoid (?:hot|cold|ice|very hot)|no (?:ice|cold drinks)|challani (?:neellu|vaddu)|thanda (?:mat|nahi))\b/ },
  { label: 'Brush twice daily, soft brush', re: /\b(brush (?:twice|two times|morning and night|daily)|rendu saarlu brush|do baar brush)\b/ },
  { label: 'Stop tobacco and smoking', re: /\b(stop smoking|no smoking|quit smoking|tobacco|gutka|gutkha|khaini|beedi)\b/ },
  { label: 'Complete the full antibiotic course', re: /\b(complete (?:the )?(?:full )?course|full course|course complete)\b/ },
  { label: 'No food for 1 hour after the procedure', re: /\b(no food (?:for )?(?:one|1) hour|one hour (?:no|don'?t) eat|okka ganta)\b/ },
];

const MEDICAL_HISTORY = [
  { label: 'Diabetes', re: /\b(diabetes|diabetic|sugar (?:undi|hai|patient|problem)|sugar)\b/ },
  { label: 'Hypertension', re: /\b(hypertension|bp (?:undi|hai|patient|problem)|blood pressure|high bp)\b/ },
  { label: 'Thyroid disorder', re: /\b(thyroid)\b/ },
  { label: 'Asthma', re: /\b(asthma)\b/ },
  { label: 'Heart disease', re: /\b(heart (?:problem|disease|patient)|cardiac)\b/ },
  { label: 'Pregnant', re: /\b(pregnant|pregnancy|garbhavati)\b/ },
  { label: 'On blood thinners', re: /\b(blood thinner|aspirin daily|ecosprin|clopidogrel)\b/ },
];

const SYMPTOMS = [
  { en: 'pain', re: /\b(pain|paining|ache|aching|noppi|dard|painful|hurts?)\b/ },
  { en: 'swelling', re: /\b(swelling|swollen|vapu|sujan)\b/ },
  { en: 'bleeding gums', re: /\b(bleeding|blood|raktham|khoon)\b/ },
  { en: 'sensitivity to cold', re: /\b(sensitivity|sensitive|jivvu|jhanjhanahat|cold water|challani neellu|thanda paani)\b/ },
  { en: 'broken tooth', re: /\b(broken|virigindi|toot gaya|tuta)\b/ },
  { en: 'loose tooth', re: /\b(loose|kadulutondi|hil raha|hilta)\b/ },
  { en: 'bad breath', re: /\b(bad breath|smell|vaasana|badbu)\b/ },
  { en: 'cleaning', re: /\b(cleaning|safai|shubhram)\b/ },
  { en: 'check-up', re: /\b(check ?up|checkup|routine)\b/ },
];

// ---------------------------------------------------------------------------
// 5. Durations, frequency, follow-up
// ---------------------------------------------------------------------------

const DAY_UNITS = 'days?|rojulu|rojula|roju|din|dino|dinon';
const WEEK_UNITS = 'weeks?|vaaram|vaaralu|varam|hafte|hafta|haftey';
const MONTH_UNITS = 'months?|nelalu|nela|mahine|mahina';

export function findDuration(norm) {
  let m = norm.match(new RegExp(`\\b${NUM_RE}\\s+(${DAY_UNITS}|${WEEK_UNITS}|${MONTH_UNITS})\\b`));
  if (!m) return null;
  const n = wordToNum(m[1]);
  if (n == null) return null;
  const unit = new RegExp(`^(${DAY_UNITS})$`).test(m[2]) ? 'day' : new RegExp(`^(${WEEK_UNITS})$`).test(m[2]) ? 'week' : 'month';
  return { n, unit, text: `${n} ${unit}${n === 1 ? '' : 's'}` };
}

function daysFrom(n, unit) { return unit === 'week' ? n * 7 : unit === 'month' ? n * 30 : n; }

const FREQ = [
  { code: 'TDS', en: 'three times a day', re: /\b(tds|tid|thrice|three times|1-1-1|moodu saarlu|moodu sarlu|teen baar|teen times)\b/ },
  { code: 'BD', en: 'twice a day', re: /\b(bd|bid|twice|two times|1-0-1|rendu saarlu|rendu sarlu|do baar|morning (?:and|night) night|morning and evening)\b/ },
  { code: 'OD', en: 'once a day', re: /\b(od|once(?: a day| daily)?|one time|1-0-0|0-0-1|okasari|oka saari|okka saari|ek baar|daily once|at night only)\b/ },
  { code: 'SOS', en: 'only when in pain', re: /\b(sos|when (?:there is )?pain|if pain|as needed|noppi unte|noppi untene|dard ho to|dard hone par)\b/ },
];

export function findNextVisit(norm) {
  const unitAlt = `${DAY_UNITS}|${WEEK_UNITS}|${MONTH_UNITS}`;
  const patterns = [
    new RegExp(`\\b(?:next visit|next appointment|review|come (?:back|again)|follow ?up|recall|malli raavali|malli randi|phir aana|dobara aana|fir aana)\\b[^.]*?\\b(?:after\\s+|in\\s+)?${NUM_RE}\\s+(${unitAlt})\\b`),
    new RegExp(`\\b${NUM_RE}\\s+(${unitAlt})\\s+(?:tarvata|taruvata|baad|later|after)\\b`),
    new RegExp(`\\bafter\\s+${NUM_RE}\\s+(${unitAlt})\\b`),
  ];
  for (const re of patterns) {
    const m = norm.match(re);
    if (m) {
      const n = wordToNum(m[1]);
      if (n != null && n > 0 && n <= 180) {
        const unit = new RegExp(`^(${WEEK_UNITS})$`).test(m[2]) ? 'week' : new RegExp(`^(${MONTH_UNITS})$`).test(m[2]) ? 'month' : 'day';
        return { days: daysFrom(n, unit) };
      }
    }
  }
  if (/\b(next week|vachhe vaaram|vache varam|agle hafte)\b/.test(norm)) return { days: 7 };
  if (/\b(tomorrow|repu|kal aana)\b/.test(norm) && /\b(come|visit|raavali|randi|aana|appointment)\b/.test(norm)) return { days: 1 };
  return null;
}

// ---------------------------------------------------------------------------
// 6. Medicines
// ---------------------------------------------------------------------------

const DRUG_NAMES = DRUGS.flatMap(d => d.names.map(n => ({ n, d }))).sort((a, b) => b.n.length - a.n.length);
const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function findDrugs(norm) {
  const found = [];
  let rest = ` ${norm} `;
  for (const { n, d } of DRUG_NAMES) {
    const re = new RegExp(`(?<![a-z])${escapeRe(n)}(?![a-z])`);
    const m = rest.match(re);
    if (m && !found.some(f => f.drug.id === d.id)) {
      found.push({ drug: d, index: m.index });
      rest = rest.slice(0, m.index) + ' '.repeat(n.length) + rest.slice(m.index + n.length);
    }
  }
  return found.sort((a, b) => a.index - b.index);
}

function prescriptionFrom(norm, segment, drug) {
  const doseM = segment.match(/\b(\d{2,4})\s?(mg|ml)\b/);
  const dose = doseM ? `${doseM[1]} ${doseM[2]}` : drug.dose;
  const f = FREQ.find(x => x.re.test(segment));
  const dur = findDuration(segment);
  return {
    drug: drug.label,
    drugId: drug.id,
    dose,
    freq: f ? f.code : '',
    freqText: f ? f.en : '',
    days: dur ? daysFrom(dur.n, dur.unit) : null,
  };
}

// ---------------------------------------------------------------------------
// 7. Check-in (patient speaks name, age, phone, problem)
// ---------------------------------------------------------------------------

const NAME_STOP = new Set(['hai', 'he', 'andi', 'and', 'age', 'naa', 'na', 'my', 'is', 'years', 'year', 'saal', 'vayasu', 'umr', 'phone', 'number',
  'pannu', 'daant', 'tooth', 'teeth', 'pallu', 'nundi', 'se', 'mera', 'meri', 'i', 'am', 'im', 'from', 'nenu', 'main', 'hoon', 'hu', 'ji', 'garu', 'sir', 'doctor', 'problem', 'the', 'naaku', 'mujhe', 'undi']);

const DIGIT_WORDS = { zero: '0', oh: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9' };

export function extractPhone(norm) {
  // Spoken digit words: "nine eight four double eight ..."
  let s = norm.replace(/\b(double|triple)\s+(\w+)\b/g, (all, k, w) => {
    const d = DIGIT_WORDS[w] ?? (/^\d$/.test(w) ? w : null);
    return d ? d.repeat(k === 'double' ? 2 : 3) : all;
  }).replace(/\b(zero|oh|one|two|three|four|five|six|seven|eight|nine)\b/g, w => DIGIT_WORDS[w]);
  const groups = s.match(/(?:\+?\d[\d\s-]{8,}\d)/g) || [];
  for (const g of groups) {
    let digits = g.replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
    if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
    if (digits.length === 10 && /^[6-9]/.test(digits)) return digits;
  }
  return null;
}

export function parseCheckin(text) {
  const norm = normalize(text);
  const out = { name: null, age: null, phone: null, complaint: null, raw: text };

  const nm = norm.match(/\b(?:my name is|name is|naa peru|na peru|naa pyaru|mera naam|naam|i am|i'm|this is|nenu)\s+([^\s]+(?:\s+[^\s]+)?)/);
  if (nm) {
    const words = [];
    for (const w of nm[1].split(' ')) { if (NAME_STOP.has(w) || /\d/.test(w) || SYMPTOMS.some(x => x.re.test(w))) break; words.push(w); }
    if (words.length) {
      const name = words.join(' ');
      out.name = name.replace(/\b[a-z]/g, c => c.toUpperCase());
    }
  }

  const phone = extractPhone(norm);
  if (phone) out.phone = phone;
  const normNoPhone = phone ? norm.replace(/(?:\+?\d[\d\s-]{8,}\d)/g, ' ') : norm;

  const ageM = normNoPhone.match(/\b(\d{1,3})\s*(?:years?|yrs?|year old|saal|sal|samvatsaralu|samvatsaram|varsh|ella)\b/) ||
               normNoPhone.match(/\b(?:age|vayasu|umr|umar|aayu)\s*(?:is\s*|hai\s*)?(\d{1,3})\b/);
  if (ageM) { const a = parseInt(ageM[1], 10); if (a >= 1 && a <= 110) out.age = a; }

  const syms = SYMPTOMS.filter(s => s.re.test(normNoPhone)).map(s => s.en);
  if (syms.length) {
    const region = findRegion(normNoPhone);
    const dur = findDuration(normNoPhone.replace(/\b\d{1,3}\s*(?:years?|saal|samvatsaralu)\b/, ''));
    out.complaintParts = { syms: syms.slice(0, 2), region, dur };
    let c = syms.slice(0, 2).join(' and ');
    c = c.charAt(0).toUpperCase() + c.slice(1);
    if (region) c += region === 'front' ? ' in front teeth' : ` in ${region} tooth`;
    if (dur) c += ` for ${dur.text}`;
    out.complaint = c;
  }
  return out;
}

export function checkinMissing(c) {
  const miss = [];
  if (!c.name) miss.push('name');
  if (!c.age || c.age < 1 || c.age > 110) miss.push('age');
  if (!c.phone || !/^[6-9]\d{9}$/.test(c.phone)) miss.push('phone');
  if (!c.complaint) miss.push('complaint');
  return miss;
}

export function isYes(text) { return /\b(yes|yeah|haan|ha|han|avunu|aunu|correct|sari|sare|right|theek|thik|ok|okay|sahi|ji)\b/.test(normalize(text)); }
export function isNo(text) { return /\b(no|nope|kaadu|kadu|nahi|nahin|wrong|tappu|galat)\b/.test(normalize(text)); }

// ---------------------------------------------------------------------------
// 8. Voice commands after the wake word "Dentyaan"
// ---------------------------------------------------------------------------

const WAKE_RE = /\b(dentyaan|dentyan|dentian|dentiyan|dentiyaan|dent yaan|dent yan|denty an|dantyaan|dentaan|dentyaan's)\b/;

export function parseCommand(text) {
  const norm = normalize(text);
  const w = norm.match(WAKE_RE);
  if (!w) return null;
  const after = norm.slice(w.index + w[0].length).trim();
  if (/\b(photo|picture|pic|image|camera|foto|snap)\b/.test(after)) {
    const t = findTeeth(after.replace(/\b(photo|picture|pic|image|camera|foto|snap)\b/, 'photo'));
    return { type: 'photo', tooth: t.length ? t[0].tooth : null };
  }
  if (/\b(next visit|next appointment|appointment|come back|follow ?up|review|recall)\b/.test(after) || findNextVisit(after)) {
    const nv = findNextVisit(`next visit ${after}`) || findNextVisit(after);
    return { type: 'next', days: nv ? nv.days : null };
  }
  if (/\b(stop|end|finish|done|aapu|aapandi|band|ruko|khatam)\b/.test(after)) return { type: 'stop' };
  if (/\b(mark|note)\b/.test(after)) {
    const t = findTeeth(after);
    const c = CONDITIONS.find(x => x.re.test(after));
    if (t.length && c) return { type: 'mark', tooth: t[0].tooth, condition: c.label };
  }
  return { type: 'unknown', text: after };
}

// Guess who is talking when the dentist has not tapped the speaker chip.
export function guessSpeaker(text) {
  const n = normalize(text);
  if (/\b(naaku|naku|na pannu|naa pannu|mujhe|mera daant|meri|i have|i am having|my tooth|my teeth|doctor garu|doctor sahab|doctor ji|sir|madam|nenu|main)\b/.test(n)) return 'patient';
  return 'dentist';
}

// ---------------------------------------------------------------------------
// 9. Transcript -> case sheet
// ---------------------------------------------------------------------------

export const LOW_CONF = 0.6;

const ALLERGY_SKIP = new Set(['hai', 'undi', 'is', 'to', 'the', 'a', 'se', 'ki', 'ka', 'no', 'any', 'koi', 'emi', 'em', 'unda', 'there']);
export function allergyOf(norm) {
  let m = norm.match(/\ballerg(?:y|ic)\s+(?:to\s+)?([a-z]+)/);
  if (m && !ALLERGY_SKIP.has(m[1])) return m[1].charAt(0).toUpperCase() + m[1].slice(1);
  m = norm.match(/\b([a-z]+)\s+(?:se\s+|ki\s+|tho\s+|valla\s+)?allerg/);
  if (m && !ALLERGY_SKIP.has(m[1])) return m[1].charAt(0).toUpperCase() + m[1].slice(1);
  return null;
}

function siblingTooth(t) {
  // The tooth most often confused with t by speech-to-text: same position, other side.
  const swap = { 1: 2, 2: 1, 3: 4, 4: 3 };
  return `${swap[t[0]]}${t[1]}`;
}

export function addDays(date, days) {
  const d = new Date(date.getTime());
  d.setDate(d.getDate() + days);
  return d;
}

export function formatDate(d, locale = 'en-IN') {
  return new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(d);
}

/**
 * lines: [{id, speaker:'dentist'|'patient', text, conf}]
 * checkin: {name, age, phone, complaint}
 */
export function buildCaseSheet(lines, checkin = {}, { visitDate = new Date() } = {}) {
  const sheet = {
    chiefComplaint: checkin.complaint ? { text: checkin.complaint, src: 'checkin' } : null,
    history: [],
    medicalHistory: [],
    findings: {},
    general: [],
    diagnosis: [],
    plan: [],
    prescription: [],
    unknownDrugs: [],
    advice: [],
    nextVisit: null,
    questions: [],
  };
  let lastTooth = null;
  const seen = new Set();
  const once = (key) => { if (seen.has(key)) return false; seen.add(key); return true; };

  for (const line of lines) {
    if (line.command) {
      if (line.command.type === 'next' && line.command.days) sheet.nextVisit = { days: line.command.days, date: addDays(visitDate, line.command.days).toISOString(), src: line.id };
      if (line.command.type === 'mark' && line.command.tooth) {
        const t = line.command.tooth; sheet.findings[t] = sheet.findings[t] || [];
        const c = CONDITIONS.find(x => x.label === line.command.condition);
        if (c && !sheet.findings[t].some(f => f.key === c.key)) sheet.findings[t].push({ key: c.key, text: c.label, rank: c.rank, src: line.id });
      }
      if (line.command.type === 'photo' && line.command.tooth) lastTooth = line.command.tooth;
      continue;
    }
    const norm = normalize(line.text);
    const low = typeof line.conf === 'number' && line.conf < LOW_CONF;
    const src = line.id;

    if (line.speaker === 'patient') {
      if (!sheet.chiefComplaint) {
        const c = parseCheckin(line.text);
        if (c.complaint) sheet.chiefComplaint = { text: c.complaint, src };
      }
      const dur = findDuration(norm);
      const syms = SYMPTOMS.filter(s => s.re.test(norm)).map(s => s.en);
      if (dur && syms.length && once(`h:${syms[0]}`)) sheet.history.push({ text: `${syms[0].charAt(0).toUpperCase() + syms[0].slice(1)} for ${dur.text}`, src, low });
      if (/\b(night|raatri|raat|rathri)\b/.test(norm) && syms.includes('pain') && once('h:night')) sheet.history.push({ text: 'Pain worse at night', src, low });
      if (/\b(cold|hot|challani|thanda|vedi|garam)\b/.test(norm) && once('h:thermal')) sheet.history.push({ text: 'Pain on hot or cold food', src, low });
      for (const mh of MEDICAL_HISTORY) if (mh.re.test(norm) && once(`m:${mh.label}`)) sheet.medicalHistory.push({ text: mh.label, src, low });
      const allergy = allergyOf(norm);
      if (allergy && once('m:allergy')) sheet.medicalHistory.push({ text: `Allergy: ${allergy}`, src, low, alert: true });
      continue;
    }

    // Dentist speech fills the clinical fields.
    for (const mh of MEDICAL_HISTORY) if (mh.re.test(norm) && /\b(history|patient|known|case)\b/.test(norm) && once(`m:${mh.label}`)) sheet.medicalHistory.push({ text: mh.label, src, low });
    const allergy = allergyOf(norm);
    if (allergy && once('m:allergy')) sheet.medicalHistory.push({ text: `Allergy: ${allergy}`, src, low, alert: true });

    const teeth = findTeeth(norm);
    const toothAt = (idx) => {
      // nearest tooth mention before idx in this line, else first in line, else last line's tooth
      let best = null;
      for (const t of teeth) if (t.index <= idx) best = t.tooth;
      return best || (teeth[0] && teeth[0].tooth) || lastTooth;
    };

    for (const c of CONDITIONS) {
      for (const m of norm.matchAll(new RegExp(c.re.source, 'g'))) {
        const before = norm.slice(Math.max(0, m.index - 14), m.index);
        if (c.key === 'caries' && /deep\s*$/.test(before)) continue;
        if (c.key === 'pulpitis' && /irreversible\s*$/.test(before)) continue;
        if (c.key === 'top' && /\b(?:on|percussion)\b/.test(norm.slice(m.index, m.index + 20)) && m[0] === 'tender') continue;
        const tooth = toothAt(m.index);
        if (tooth) {
          sheet.findings[tooth] = sheet.findings[tooth] || [];
          if (!sheet.findings[tooth].some(f => f.key === c.key)) sheet.findings[tooth].push({ key: c.key, text: c.label, rank: c.rank, src, low });
        } else if (once(`g:${c.key}`)) {
          sheet.general.push({ text: c.label, src, low });
        }
      }
    }
    for (const g of GENERAL_FINDINGS) if (g.re.test(norm) && once(`g:${g.label}`)) sheet.general.push({ text: g.label, src, low });

    // Procedures: English puts the teeth after ("filling on 15 and 16"),
    // Telugu and Hindi before ("46 ki RCT"). Take the teeth after the word,
    // up to the next procedure word; if none, the nearest tooth before.
    const procMatches = [];
    for (const p of PROCEDURES) for (const m of norm.matchAll(new RegExp(p.re.source, 'g'))) {
      if (p.key === 'crown' && /\bcapsule\b/.test(norm)) continue;
      procMatches.push({ p, index: m.index });
    }
    procMatches.sort((a, b) => a.index - b.index);
    const sit = norm.match(new RegExp(`\\b${NUM_RE}\\s+(?:sittings?|visits?|appointments?)\\b`));
    procMatches.forEach(({ p, index }, i) => {
      const next = i + 1 < procMatches.length ? procMatches[i + 1].index : Infinity;
      let targets = teeth.filter(t => t.index > index && t.index < next).map(t => t.tooth);
      if (!targets.length) targets = [toothAt(index)];
      if (['scaling', 'opg'].includes(p.key)) targets = [null];
      for (const tooth of targets) {
        const key = `p:${p.key}:${tooth || ''}`;
        if (once(key)) sheet.plan.push({ key: p.key, text: p.label, tooth, sittings: p.key === 'rct' && sit ? wordToNum(sit[1]) : null, src, low });
      }
    });

    const drugs = findDrugs(norm);
    drugs.forEach((f, i) => {
      const end = i + 1 < drugs.length ? drugs[i + 1].index : norm.length + 2;
      const seg = norm.slice(Math.max(0, f.index - 1), end);
      const rx = prescriptionFrom(norm, seg, f.drug);
      const existing = sheet.prescription.find(r => r.drugId === rx.drugId);
      if (existing) {
        if (!existing.freq && rx.freq) Object.assign(existing, { freq: rx.freq, freqText: rx.freqText });
        if (!existing.days && rx.days) existing.days = rx.days;
      } else sheet.prescription.push({ ...rx, src, low });
    });
    // "tablet xyz" where xyz is not a medicine we know: offer the 3 closest.
    for (const m of norm.matchAll(/\b(?:tablet|tab|capsule|syrup|gel)\s+([a-z]{3,})/g)) {
      const heard = m[1];
      const known = findDrugs(heard).length > 0;
      if (!known && once(`u:${heard}`)) sheet.unknownDrugs.push({ heard, options: closestDrugs(heard).map(d => d.label), src });
    }

    for (const a of ADVICE) if (a.re.test(norm) && once(`a:${a.label}`)) sheet.advice.push({ text: a.label, src, low });

    const nv = findNextVisit(norm);
    if (nv) sheet.nextVisit = { days: nv.days, date: addDays(visitDate, nv.days).toISOString(), src, low };

    if (low && teeth.length) {
      for (const t of teeth) {
        if (once(`q:${t.tooth}`)) sheet.questions.push({ text: `Did you say tooth ${t.tooth} or ${siblingTooth(t.tooth)}?`, options: [t.tooth, siblingTooth(t.tooth)], tooth: t.tooth, src });
      }
    }
    if (teeth.length) lastTooth = teeth[teeth.length - 1].tooth;
  }

  // Diagnosis: the most serious condition on each tooth, then general findings that are diagnoses.
  for (const [tooth, fs] of Object.entries(sheet.findings)) {
    const top = [...fs].filter(f => f.key !== 'top' && f.key !== 'mobility').sort((a, b) => b.rank - a.rank)[0] || fs[0];
    sheet.diagnosis.push({ text: `${top.text} wrt ${tooth}`, tooth, key: top.key, src: top.src, low: top.low });
  }
  for (const g of sheet.general) if (/gingivitis|caries|pulpitis|abscess/i.test(g.text)) sheet.diagnosis.push({ text: g.text, src: g.src, low: g.low });

  // Medicines need a frequency and days; keep them visible as gaps for the dentist.
  for (const rx of sheet.prescription) {
    if (!rx.freq) sheet.questions.push({ text: `How often should the patient take ${rx.drug}?`, options: ['OD', 'BD', 'TDS', 'SOS'], drugId: rx.drugId, src: rx.src });
  }
  return sheet;
}

export const SECTIONS = ['chiefComplaint', 'history', 'medicalHistory', 'findings', 'diagnosis', 'plan', 'prescription', 'advice', 'nextVisit'];

const localISODate = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Flatten to the JSON shape described in the build prompt.
export function caseSheetJSON(sheet, patient) {
  const val = x => (x == null || (Array.isArray(x) && !x.length) ? 'Not mentioned' : x);
  return {
    patient: { name: patient.name, age: patient.age, phone: patient.phone },
    chief_complaint: val(sheet.chiefComplaint && sheet.chiefComplaint.text),
    history: val(sheet.history.map(h => h.text)),
    medical_history: val(sheet.medicalHistory.map(h => h.text)),
    findings_per_tooth: Object.keys(sheet.findings).length
      ? Object.fromEntries(Object.entries(sheet.findings).map(([t, fs]) => [t, fs.map(f => f.text)]))
      : 'Not mentioned',
    general_findings: val(sheet.general.map(g => g.text)),
    diagnosis: val(sheet.diagnosis.map(d => d.text)),
    treatment_plan: val(sheet.plan.map(p => ({ procedure: p.text, tooth: p.tooth, sittings: p.sittings }))),
    prescription: val(sheet.prescription.map(r => ({ drug: r.drug, dose: r.dose, frequency: r.freq || 'Not mentioned', days: r.days || 'Not mentioned' }))),
    advice: val(sheet.advice.map(a => a.text)),
    next_visit: sheet.nextVisit ? localISODate(new Date(sheet.nextVisit.date)) : 'Not mentioned',
  };
}
