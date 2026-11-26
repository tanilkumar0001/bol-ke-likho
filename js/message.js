// Plain-language patient summary (under 80 words) in Telugu, Hindi or English,
// built from the approved case sheet. Template-based, so it never invents
// anything the dentist did not say.

import { formatDate } from './parser.js';

const SIDE = {
  en: { 1: 'upper right', 2: 'upper left', 3: 'lower left', 4: 'lower right' },
  te: { 1: 'పై కుడి వైపు', 2: 'పై ఎడమ వైపు', 3: 'కింది ఎడమ వైపు', 4: 'కింది కుడి వైపు' },
  hi: { 1: 'ऊपर दाईं तरफ़', 2: 'ऊपर बाईं तरफ़', 3: 'नीचे बाईं तरफ़', 4: 'नीचे दाईं तरफ़' },
};
const TOOTH = { en: 'tooth', te: 'పన్ను', hi: 'दाँत' };

const CONDITION = {
  abscess: { en: 'an infection with pus', te: 'ఇన్ఫెక్షన్, చీము పట్టింది', hi: 'संक्रमण और पस (मवाद)' },
  irrev: { en: 'decay that has reached the nerve', te: 'పుచ్చు నరం వరకు వెళ్ళింది', hi: 'सड़न नस तक पहुँच गई है' },
  pulpitis: { en: 'inflammation of the nerve', te: 'నరం వాపు', hi: 'नस में सूजन' },
  fracture: { en: 'a broken tooth', te: 'పన్ను విరిగింది', hi: 'दाँत टूटा है' },
  deepcaries: { en: 'deep decay', te: 'లోతైన పుచ్చు', hi: 'गहरी सड़न' },
  caries: { en: 'decay (cavity)', te: 'పుచ్చు', hi: 'सड़न (कीड़ा)' },
  impacted: { en: 'a tooth stuck in the jaw', te: 'దవడలో ఇరుక్కున్న పన్ను', hi: 'जबड़े में फँसा दाँत' },
  mobility: { en: 'a loose tooth', te: 'పన్ను కదులుతోంది', hi: 'दाँत हिल रहा है' },
  sensitivity: { en: 'sensitivity', te: 'జివ్వుమనడం', hi: 'झनझनाहट' },
  gingivitis: { en: 'gum inflammation', te: 'చిగుళ్ళ వాపు', hi: 'मसूड़ों में सूजन' },
};

const PROC = {
  rct: { en: 'root canal treatment', te: 'రూట్ కెనాల్ చికిత్స', hi: 'रूट कैनाल इलाज' },
  pulpotomy: { en: 'nerve treatment', te: 'నరం చికిత్స', hi: 'नस का इलाज' },
  extraction: { en: 'removing the tooth', te: 'పన్ను తీయడం', hi: 'दाँत निकालना' },
  filling: { en: 'filling', te: 'ఫిల్లింగ్', hi: 'फिलिंग' },
  crown: { en: 'a cap', te: 'క్యాప్', hi: 'कैप' },
  scaling: { en: 'teeth cleaning', te: 'పళ్ళు శుభ్రం చేయడం', hi: 'दाँतों की सफ़ाई' },
  iopa: { en: 'X-ray', te: 'ఎక్స్-రే', hi: 'एक्स-रे' },
  opg: { en: 'full mouth X-ray', te: 'పూర్తి నోటి ఎక్స్-రే', hi: 'पूरे मुँह का एक्स-रे' },
  implant: { en: 'implant', te: 'ఇంప్లాంట్', hi: 'इम्प्लांट' },
  bridge: { en: 'bridge', te: 'బ్రిడ్జ్', hi: 'ब्रिज' },
};

const FREQ = {
  OD: { en: 'once a day', te: 'రోజుకు ఒకసారి', hi: 'दिन में एक बार' },
  BD: { en: 'twice a day', te: 'రోజుకు రెండుసార్లు', hi: 'दिन में दो बार' },
  TDS: { en: '3 times a day', te: 'రోజుకు మూడుసార్లు', hi: 'दिन में तीन बार' },
  SOS: { en: 'only when in pain', te: 'నొప్పి ఉంటేనే', hi: 'दर्द होने पर ही' },
};

const DAYS = { en: n => `${n} days`, te: n => `${n} రోజులు`, hi: n => `${n} दिन` };

const T = {
  en: { hello: n => `Hello ${n},`, problem: 'Problem', treatment: 'Treatment', medicines: 'Medicines', next: 'Next visit', sittings: n => `${n} visits`, care: 'Care', from: c => `From ${c}` },
  te: { hello: n => `నమస్తే ${n} గారు,`, problem: 'సమస్య', treatment: 'చికిత్స', medicines: 'మందులు', next: 'తదుపరి విజిట్', sittings: n => `${n} సిట్టింగ్స్`, care: 'జాగ్రత్తలు', from: c => `${c} నుండి` },
  hi: { hello: n => `नमस्ते ${n} जी,`, problem: 'समस्या', treatment: 'इलाज', medicines: 'दवाइयाँ', next: 'अगली विज़िट', sittings: n => `${n} सिटिंग`, care: 'सावधानी', from: c => `${c} की ओर से` },
};

const ADVICE = {
  'Warm saline rinses, 3 times a day': { en: 'warm salt water rinse 3 times a day', te: 'రోజుకు 3 సార్లు గోరువెచ్చని ఉప్పు నీళ్ళతో పుక్కిలించండి', hi: 'दिन में 3 बार गुनगुने नमक पानी से कुल्ला करें' },
  'Avoid chewing on the treated side': { en: "don't chew on that side", te: 'ఆ వైపు నమలకండి', hi: 'उस तरफ़ से न चबाएँ' },
  'Soft diet for 2 days': { en: 'soft food for 2 days', te: '2 రోజులు మెత్తటి ఆహారం', hi: '2 दिन नरम खाना' },
  'Avoid very hot and cold food': { en: 'avoid very hot and cold food', te: 'మరీ వేడి, చల్లటివి వద్దు', hi: 'बहुत गरम और ठंडा न खाएँ' },
  'Brush twice daily, soft brush': { en: 'brush twice a day', te: 'రోజుకు రెండుసార్లు బ్రష్ చేయండి', hi: 'दिन में दो बार ब्रश करें' },
  'Stop tobacco and smoking': { en: 'stop tobacco', te: 'పొగాకు మానేయండి', hi: 'तंबाकू छोड़ें' },
  'Complete the full antibiotic course': { en: 'finish all antibiotic tablets', te: 'యాంటీబయాటిక్ కోర్సు పూర్తి చేయండి', hi: 'एंटीबायोटिक का पूरा कोर्स करें' },
  'No food for 1 hour after the procedure': { en: 'no food for 1 hour', te: '1 గంట ఏమీ తినకండి', hi: '1 घंटे कुछ न खाएँ' },
};

const LOCALE = { en: 'en-IN', te: 'te-IN', hi: 'hi-IN' };

function toothPhrase(t, lang) {
  if (!t) return '';
  return `${SIDE[lang][t[0]]} ${TOOTH[lang]} (${t})`;
}

function drugShort(label) {
  return label.replace(' + Clavulanic acid', '-Clav').replace(' 0.2% mouthwash', ' mouthwash');
}

export function patientMessage(sheet, patient, lang = 'te', clinic = 'Dentyaan Clinic') {
  const t = T[lang] || T.en;
  const L = T[lang] ? lang : 'en';
  const parts = [t.hello(patient.name || '')];

  const probs = sheet.diagnosis.slice(0, 2).map(d => {
    const c = CONDITION[d.key] || (/gingivitis/i.test(d.text) ? CONDITION.gingivitis : null);
    if (!c) return null;
    return d.tooth ? `${toothPhrase(d.tooth, L)}: ${c[L]}` : c[L];
  }).filter(Boolean);
  if (probs.length) parts.push(`${t.problem}: ${probs.join('; ')}.`);

  const procs = sheet.plan.filter(p => PROC[p.key] && p.key !== 'iopa' && p.key !== 'opg');
  const seen = new Set();
  const procText = procs.filter(p => !seen.has(p.key) && seen.add(p.key)).map(p => {
    let s = PROC[p.key][L];
    if (p.sittings) s += ` (${t.sittings(p.sittings)})`;
    return s;
  });
  if (procText.length) parts.push(`${t.treatment}: ${procText.join(', ')}.`);

  if (sheet.prescription.length) {
    const meds = sheet.prescription.map(r => {
      const bits = [drugShort(r.drug)];
      if (r.freq && FREQ[r.freq]) bits.push(FREQ[r.freq][L]);
      if (r.days) bits.push(DAYS[L](r.days));
      return bits.join(', ');
    });
    parts.push(`${t.medicines}: ${meds.join('; ')}.`);
  }

  const care = sheet.advice.slice(0, 2).map(a => (ADVICE[a.text] || {})[L]).filter(Boolean);
  if (care.length) parts.push(`${t.care}: ${care.join(', ')}.`);

  if (sheet.nextVisit) parts.push(`${t.next}: ${formatDate(new Date(sheet.nextVisit.date), LOCALE[L])}.`);
  parts.push(`- ${t.from(clinic)}`);
  let out = parts.join('\n');
  if (L === 'hi') out = out.replace(/\.(?=\n|$)/g, '।');
  return out;
}

export function reminderMessage(patient, nextVisitISO, lang = 'te', clinic = 'Dentyaan Clinic') {
  const d = formatDate(new Date(nextVisitISO), LOCALE[lang] || 'en-IN');
  return {
    en: `Hello ${patient.name}, a reminder: your dental visit at ${clinic} is tomorrow, ${d}.`,
    te: `నమస్తే ${patient.name} గారు, రేపు ${d} న ${clinic} లో మీ డెంటల్ విజిట్ ఉంది.`,
    hi: `नमस्ते ${patient.name} जी, याद दिला दें: कल ${d} को ${clinic} में आपकी डेंटल विज़िट है।`,
  }[lang] || '';
}

export function wordCount(s) { return s.split(/\s+/).filter(Boolean).length; }

export function whatsappLink(phone, text) {
  const p = (phone || '').replace(/\D/g, '');
  const num = p.length === 10 ? `91${p}` : p;
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
}

// The patient's complaint read back in their own language at check-in.
const SYM = {
  pain: { te: 'నొప్పి', hi: 'दर्द', en: 'pain' },
  swelling: { te: 'వాపు', hi: 'सूजन', en: 'swelling' },
  'bleeding gums': { te: 'చిగుళ్ళ నుండి రక్తం', hi: 'मसूड़ों से खून', en: 'bleeding gums' },
  'sensitivity to cold': { te: 'చల్లటివి తాగితే జివ్వు', hi: 'ठंडा लगने पर झनझनाहट', en: 'sensitivity to cold' },
  'broken tooth': { te: 'పన్ను విరిగింది', hi: 'दाँत टूटा है', en: 'broken tooth' },
  'loose tooth': { te: 'పన్ను కదులుతోంది', hi: 'दाँत हिल रहा है', en: 'loose tooth' },
  'bad breath': { te: 'నోటి దుర్వాసన', hi: 'मुँह से बदबू', en: 'bad breath' },
  cleaning: { te: 'పళ్ళు శుభ్రం', hi: 'दाँतों की सफ़ाई', en: 'cleaning' },
  'check-up': { te: 'చెకప్', hi: 'चेकअप', en: 'check-up' },
};
const REGION = {
  'upper right': { te: 'పై కుడి వైపు పన్ను', hi: 'ऊपर दाईं तरफ़ के दाँत में' },
  'upper left': { te: 'పై ఎడమ వైపు పన్ను', hi: 'ऊपर बाईं तरफ़ के दाँत में' },
  'lower right': { te: 'కింది కుడి వైపు పన్ను', hi: 'नीचे दाईं तरफ़ के दाँत में' },
  'lower left': { te: 'కింది ఎడమ వైపు పన్ను', hi: 'नीचे बाईं तरफ़ के दाँत में' },
  front: { te: 'ముందు పళ్ళు', hi: 'आगे के दाँतों में' },
};
const SINCE = {
  te: { day: n => `${n} రోజులుగా`, week: n => `${n} వారాలుగా`, month: n => `${n} నెలలుగా` },
  hi: { day: n => `${n} दिन से`, week: n => `${n} हफ़्ते से`, month: n => `${n} महीने से` },
};
export function complaintLocal(parts, lang, fallback) {
  if (!parts || lang === 'en' || !SYM) return fallback || '';
  const sy = parts.syms.map(s => (SYM[s] || {})[lang]).filter(Boolean).join(lang === 'te' ? ', ' : ' और ');
  const rg = parts.region && REGION[parts.region] ? REGION[parts.region][lang] : '';
  const du = parts.dur ? SINCE[lang][parts.dur.unit](parts.dur.n) : '';
  return [rg, sy, du].filter(Boolean).join(' ');
}
