// Optional AI mode: one structured-output call to Gemini that turns the
// transcript into the case sheet JSON. Off by default. The key is typed by the
// user in Settings and kept only in this browser. Without a key the app uses
// the rules engine in parser.js, so the prototype needs no secrets.

import { DRUGS } from './drugs.js';
import { addDays } from './parser.js';

const item = (props, req) => ({ type: 'OBJECT', properties: props, required: req });
const SCHEMA = item({
  chief_complaint: { type: 'STRING' },
  history: { type: 'ARRAY', items: item({ text: { type: 'STRING' }, line: { type: 'INTEGER' } }, ['text']) },
  medical_history: { type: 'ARRAY', items: item({ text: { type: 'STRING' }, line: { type: 'INTEGER' } }, ['text']) },
  findings: { type: 'ARRAY', items: item({ tooth: { type: 'STRING' }, finding: { type: 'STRING' }, line: { type: 'INTEGER' } }, ['finding']) },
  diagnosis: { type: 'ARRAY', items: item({ tooth: { type: 'STRING' }, text: { type: 'STRING' }, line: { type: 'INTEGER' } }, ['text']) },
  treatment_plan: { type: 'ARRAY', items: item({ procedure: { type: 'STRING' }, tooth: { type: 'STRING' }, sittings: { type: 'INTEGER' }, line: { type: 'INTEGER' } }, ['procedure']) },
  prescription: { type: 'ARRAY', items: item({ drug: { type: 'STRING' }, dose: { type: 'STRING' }, frequency: { type: 'STRING', enum: ['OD', 'BD', 'TDS', 'SOS', ''] }, days: { type: 'INTEGER' }, line: { type: 'INTEGER' } }, ['drug']) },
  advice: { type: 'ARRAY', items: item({ text: { type: 'STRING' }, line: { type: 'INTEGER' } }, ['text']) },
  next_visit_days: { type: 'INTEGER' },
}, ['diagnosis', 'treatment_plan', 'prescription']);

export async function aiCaseSheet(lines, checkin, { key, model = 'gemini-2.5-flash', visitDate = new Date() }) {
  const transcript = lines.filter(l => !l.command).map((l, i) => `${i + 1}. [${l.speaker}] ${l.text}`).join('\n');
  const used = lines.filter(l => !l.command);
  const prompt = `You write dental case sheets for small Indian clinics. Below is a transcript of a dentist-patient conversation in Telugu, Hindi and English (often mixed, possibly in native script). Return the case sheet in English.
Rules:
- Use only what was said. If something was not said, leave it out. Never invent findings, doses or dates.
- Only [dentist] lines may fill findings, diagnosis, treatment plan and prescription. [patient] lines give history and medical history.
- Teeth use FDI numbering (upper right 1x, upper left 2x, lower left 3x, lower right 4x; "lower right six" = 46).
- Medicines must be one of: ${DRUGS.map(d => d.label).join('; ')}. Map brand names to these.
- Frequency is OD, BD, TDS or SOS. "line" is the transcript line number the item came from.
Chief complaint from check-in: ${checkin.complaint || 'not given'}.
Transcript:
${transcript}`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0 },
    }),
  });
  if (!res.ok) throw new Error(`AI call failed (${res.status})`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('AI returned no case sheet');
  const j = JSON.parse(text);
  const src = n => (n && used[n - 1] ? used[n - 1].id : null);

  const sheet = {
    chiefComplaint: checkin.complaint ? { text: checkin.complaint, src: 'checkin' } : (j.chief_complaint ? { text: j.chief_complaint, src: null } : null),
    history: (j.history || []).map(h => ({ text: h.text, src: src(h.line) })),
    medicalHistory: (j.medical_history || []).map(h => ({ text: h.text, src: src(h.line), alert: /allerg/i.test(h.text) })),
    findings: {}, general: [],
    diagnosis: (j.diagnosis || []).map(d => ({ text: d.tooth ? `${d.text} wrt ${d.tooth}` : d.text, tooth: d.tooth || null, key: keyFor(d.text), src: src(d.line) })),
    plan: (j.treatment_plan || []).map(p => ({ key: procKey(p.procedure), text: p.procedure, tooth: p.tooth || null, sittings: p.sittings || null, src: src(p.line) })),
    prescription: (j.prescription || []).map(r => {
      const d = DRUGS.find(x => x.label.toLowerCase() === String(r.drug).toLowerCase());
      return { drug: d ? d.label : r.drug, drugId: d ? d.id : r.drug, dose: r.dose || (d && d.dose) || '', freq: r.frequency || '', days: r.days || null, src: src(r.line), low: !d };
    }),
    unknownDrugs: [],
    advice: (j.advice || []).map(a => ({ text: a.text, src: src(a.line) })),
    nextVisit: j.next_visit_days ? { days: j.next_visit_days, date: addDays(visitDate, j.next_visit_days).toISOString(), src: null } : null,
    questions: [],
    ai: true,
  };
  for (const f of j.findings || []) {
    if (f.tooth) (sheet.findings[f.tooth] = sheet.findings[f.tooth] || []).push({ key: keyFor(f.finding), text: f.finding, rank: 0, src: src(f.line) });
    else sheet.general.push({ text: f.finding, src: src(f.line) });
  }
  return sheet;
}

function keyFor(t) {
  t = String(t).toLowerCase();
  if (/abscess|pus/.test(t)) return 'abscess';
  if (/irreversible/.test(t)) return 'irrev';
  if (/pulpitis/.test(t)) return 'pulpitis';
  if (/fractur|broken/.test(t)) return 'fracture';
  if (/deep/.test(t)) return 'deepcaries';
  if (/caries|cavity|decay/.test(t)) return 'caries';
  if (/impact/.test(t)) return 'impacted';
  if (/mobil|loose/.test(t)) return 'mobility';
  if (/gingiv/.test(t)) return 'gingivitis';
  return 'other';
}
function procKey(t) {
  t = String(t).toLowerCase();
  for (const [k, re] of [['rct', /root canal|rct/], ['extraction', /extract/], ['filling', /fill|restor/], ['crown', /crown|cap/], ['scaling', /scal|clean/], ['opg', /opg/], ['iopa', /x-?ray|iopa|rvg/], ['implant', /implant/], ['bridge', /bridge/], ['pulpotomy', /pulpotomy/]]) if (re.test(t)) return k;
  return 'other';
}
