import { t, setLang, getLang, LANGS } from './i18n.js';
import { Listener, speechSupported, speak, beep, MicMeter, hasVoice } from './speech.js';
import {
  parseCheckin, checkinMissing, isYes, isNo, parseCommand, guessSpeaker, buildCaseSheet, caseSheetJSON,
  toothName, formatDate, addDays, VALID_FDI, LOW_CONF,
} from './parser.js';
import { patientMessage, reminderMessage, whatsappLink, wordCount, complaintLocal } from './message.js';
import { store, putAudio } from './store.js';
import { DEMOS } from './demo.js';
import { DRUGS } from './drugs.js';
import { aiCaseSheet } from './ai.js';

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const app = $('#app');
const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
const STOP = '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor"/></svg>';

function toast(msg, ms = 2600) {
  const el = $('#toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toast.tm); toast.tm = setTimeout(() => el.classList.remove('show'), ms);
}

const listener = new Listener();
const state = {
  view: 'home', visitId: null, checkin: null, speakerMode: 'auto', interim: '',
  demo: null, auto: false, speed: 1, meter: null, timer: null, startedAt: 0, camStream: null,
  pendingPhotoTooth: null, selTooth: null, msgLang: null, mute: false,
};
const visit = () => store.get(state.visitId);
const speechLang = () => LANGS[getLang()].speech;
async function say(text, lang) { if (state.mute || !text) return; await speak(text, lang); }

// ---------------------------------------------------------------------------
// routing
// ---------------------------------------------------------------------------
function go(view, visitId = state.visitId) {
  listener.stop();
  if (view !== 'visit') stopCamera();
  state.view = view; state.visitId = visitId; state.interim = '';
  render();
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}

function render() {
  $$('.lang-switch button').forEach(b => b.classList.toggle('on', b.dataset.lang === getLang()));
  document.documentElement.lang = getLang();
  ({ home: renderHome, checkin: renderCheckin, visit: renderVisit, review: renderReview, message: renderMessage })[state.view]();
}

function steps(active) {
  const names = [['checkin', t('checkin')], ['visit', t('visit')], ['review', t('review')], ['message', t('message')]];
  const idx = names.findIndex(n => n[0] === active);
  return `<div class="steps">${names.map(([k, n], i) => `<span class="${i < idx ? 'done' : i === idx ? 'on' : ''}">${i + 1}. ${esc(n)}</span>`).join('')}</div>`;
}

function micButton(id, on, label, small = false) {
  return `<div class="mic-wrap"><button class="mic ${on ? 'on' : ''} ${small ? 'small' : ''}" id="${id}" aria-pressed="${on}" aria-label="${esc(label)}">${on ? STOP : MIC}</button>
  <div class="mic-label">${esc(label)}</div></div>`;
}

// ---------------------------------------------------------------------------
// HOME: today's patients
// ---------------------------------------------------------------------------
function renderHome() {
  const list = store.todays();
  app.innerHTML = `
  <section class="hero">
    <div class="card hero-main">
      <span class="chip red" style="width:fit-content">Dentyaan · India Runs on Voice</span>
      <h1>${esc(t('appTag'))}<br><em>Bol ke Likho.</em></h1>
      <p class="muted">${esc(t('heroText'))}</p>
      ${speechSupported ? '' : `<div class="banner">${esc(t('unsupported'))}</div>`}
      <div class="demo-list">
        <div class="small muted" style="font-weight:600">${esc(t('playDemo'))}</div>
        ${Object.entries(DEMOS).map(([k, d]) => `<button class="demo-btn" data-act="demo" data-demo="${k}"><b>${esc(d.title)}</b><span class="chip">▶ Demo</span></button>`).join('')}
      </div>
    </div>
    <div class="card hero-mic">
      ${micButton('mic-new', false, t('newPatient'))}
      <p class="small muted" style="text-align:center;max-width:280px">${esc(t('handPhone'))}</p>
    </div>
  </section>
  <section style="margin-top:22px">
    <div class="row-between"><h2>${esc(t('today'))}</h2><span class="muted small">${list.length}</span></div>
    <div class="patients">
      ${list.length ? list.map(v => `
        <div class="patient-row" data-act="open" data-id="${v.id}">
          <div class="avatar">${esc((v.patient.name || '?').charAt(0))}</div>
          <div><div style="font-weight:600">${esc(v.patient.name || '-')} <span class="muted small">· ${esc(v.patient.age || '')} ${esc(t('years'))}</span> ${v.demo ? '<span class="chip">demo</span>' : ''}</div>
            <div class="small muted">${esc(v.patient.complaint || '')}</div></div>
          <span class="chip ${v.status === 'sent' || v.status === 'approved' ? 'green' : v.status === 'review' ? 'yellow' : ''}">${esc(t('status.' + v.status))}</span>
        </div>`).join('') : `<div class="card muted">${esc(t('noPatients'))}</div>`}
    </div>
  </section>`;
  $('#mic-new').onclick = () => { newCheckin(); go('checkin', null); setTimeout(checkinTurn, 150); };
}

// ---------------------------------------------------------------------------
// CHECK-IN: patient speaks name, age, phone, problem
// ---------------------------------------------------------------------------
function newCheckin() {
  state.checkin = { fields: { name: '', age: '', phone: '', complaint: '' }, parts: null, retries: {}, heard: [], phase: 'idle', confirmTries: 0 };
}

function renderCheckin() {
  const c = state.checkin || (newCheckin(), state.checkin);
  const miss = checkinMissing(asPatient(c.fields));
  const on = listener.active;
  const field = (k, label, type = 'text', full = false) => `
    <div class="field ${full ? 'full' : ''} ${c.fields[k] ? 'filled' : (c.heard.length && miss.includes(k) ? 'missing' : '')}">
      <label for="f-${k}">${esc(label)}</label>
      <input id="f-${k}" data-field="${k}" type="${type}" inputmode="${k === 'phone' || k === 'age' ? 'numeric' : 'text'}" value="${esc(c.fields[k])}">
    </div>`;
  app.innerHTML = `
  <div class="stack">
    <div class="row-between"><h1>${esc(t('checkin'))}</h1>${steps('checkin')}</div>
    <div class="card stack">
      <div class="prompt-bubble" id="ci-prompt">${esc(promptFor(c))}</div>
      ${micButton('mic-ci', on, on ? t('listening') : t('tapToSpeak'))}
      <div class="interim" id="interim">${esc(state.interim)}</div>
      ${c.heard.length ? `<div class="small muted"><b>${esc(t('patient'))}:</b> ${c.heard.map(esc).join(' · ')}</div>` : ''}
    </div>
    <div class="card">
      <div class="fields">
        ${field('name', t('name'))}
        ${field('age', t('age'), 'text')}
        ${field('phone', t('phone'), 'tel', true)}
        ${field('complaint', t('complaint'), 'text', true)}
      </div>
    </div>
    <div class="row-end">
      <button class="btn ghost" data-go="home">${esc(t('back'))}</button>
      <button class="btn primary big" id="btn-save-ci" ${miss.length ? 'disabled' : ''}>${esc(t('saveCheckin'))} →</button>
    </div>
  </div>`;
  $('#mic-ci').onclick = () => (listener.active ? listener.stop() : checkinTurn());
  $$('[data-field]').forEach(inp => inp.oninput = () => {
    c.fields[inp.dataset.field] = inp.value.trim();
    $('#btn-save-ci').disabled = checkinMissing(asPatient(c.fields)).length > 0;
  });
  $('#btn-save-ci').onclick = saveCheckin;
}

function asPatient(f) { return { name: f.name, age: f.age ? parseInt(f.age, 10) : null, phone: (f.phone || '').replace(/\D/g, ''), complaint: f.complaint }; }

function promptFor(c) {
  if (c.phase === 'confirm') return readback(c);
  if (c.ask) return t('askAgain.' + c.ask);
  return t('checkinAsk');
}

function readback(c) {
  const f = c.fields;
  const phone = (f.phone || '').replace(/\D/g, '').replace(/(\d{5})(\d{5})/, '$1 $2');
  const comp = complaintLocal(c.parts, getLang(), f.complaint) || f.complaint;
  return `${f.name}, ${f.age} ${t('years')}, ${phone}. ${comp}. ${t('correct')}`;
}

function mergeCheckin(c, text, override = false) {
  const p = parseCheckin(text);
  for (const k of ['name', 'age', 'phone', 'complaint']) {
    if (p[k] && (override || !c.fields[k])) c.fields[k] = String(p[k]);
  }
  if (p.complaintParts && (override || !c.parts)) c.parts = p.complaintParts;
  c.heard.push(text);
}

// One turn of the check-in conversation: speak a prompt, listen once, decide.
async function checkinTurn(simulated) {
  const c = state.checkin;
  const lang = speechLang();
  const prompt = promptFor(c);
  $('#ci-prompt') && ($('#ci-prompt').textContent = prompt);
  await say(prompt, lang);
  const text = simulated ?? await listenOnce(lang);
  if (!text) { render(); return; }
  await handleCheckinUtterance(text);
}

async function handleCheckinUtterance(text) {
  const c = state.checkin;
  if (c.phase === 'confirm') {
    if (isYes(text) && !isNo(text)) { saveCheckin(); return; }
    c.confirmTries++;
    mergeCheckin(c, text, true);  // "kaadu, age 45" corrects that field
    c.phase = 'idle';
  } else {
    mergeCheckin(c, text);
  }
  const miss = checkinMissing(asPatient(c.fields));
  if (miss.length) {
    const f = miss[0];
    c.retries[f] = (c.retries[f] || 0) + 1;
    if (c.retries[f] > 2) {               // two retries, then the assistant types
      c.ask = null; render(); toast(`${t(f === 'complaint' ? 'complaint' : f)}: ${t('typeInstead')}`);
      const el = $(`#f-${f}`); el && el.focus();
      return;
    }
    c.ask = f; render();
    if (!state.demo) await checkinTurn();
    return;
  }
  c.ask = null; c.phase = 'confirm'; render();
  if (state.demo) return;
  if (c.confirmTries < 3) await checkinTurn();
}

function listenOnce(lang) {
  return new Promise(resolve => {
    if (!speechSupported) { toast(t('unsupported'), 4000); resolve(null); return; }
    let got = null;
    listener.start({
      lang, continuous: false,
      onInterim: s => { state.interim = s; const el = $('#interim'); if (el) el.textContent = s; },
      onFinal: s => { got = got ? `${got} ${s}` : s; },
      onState: on => {
        const m = $('.mic'); if (m) { m.classList.toggle('on', on); m.innerHTML = on ? STOP : MIC; }
        const l = $('.mic-label'); if (l) l.textContent = on ? t('listening') : t('tapToSpeak');
        if (!on) { state.interim = ''; resolve(got); }
      },
      onError: e => { if (e === 'not-allowed') toast('Microphone permission is needed'); },
    });
  });
}

function saveCheckin() {
  const c = state.checkin;
  const v = store.newVisit(asPatient(c.fields), getLang());
  v.checkinText = c.heard.join(' | ');
  v.complaintParts = c.parts;
  if (state.demo) v.demo = state.demo;
  store.save();
  toast(`${v.patient.name}: ${t('status.checkedin')}`);
  go('visit', v.id);
}

// ---------------------------------------------------------------------------
// VISIT: record the conversation, voice commands
// ---------------------------------------------------------------------------
function renderVisit() {
  const v = visit();
  if (!v) return go('home');
  const on = listener.active || !!state.demoRunning;
  app.innerHTML = `
  <div class="stack">
    <div class="row-between"><h1>${esc(t('visit'))}</h1>${steps('visit')}</div>
    <div class="card stack">
      <div class="visit-head">
        <div><div style="font-weight:700;font-size:18px">${esc(v.patient.name)} <span class="muted small">· ${esc(v.patient.age)} ${esc(t('years'))}</span></div>
          <div class="small muted">${esc(v.patient.complaint)}</div></div>
        <div class="timer" id="timer">00:00</div>
      </div>
      <canvas class="wave" id="wave" height="64"></canvas>
      <div class="row-between">
        <div class="row"><span class="small muted" style="font-weight:600">${esc(t('speaking'))}</span>
          <div class="speaker-toggle" id="spk">
            ${['auto', 'dentist', 'patient'].map(s => `<button data-sp="${s}" class="${state.speakerMode === s ? 'on' : ''}">${s === 'auto' ? 'Auto' : esc(t(s))}</button>`).join('')}
          </div></div>
        <select id="visit-lang" class="btn" style="padding:8px 10px" aria-label="Speech language">
          ${['en-IN', 'te-IN', 'hi-IN'].map(l => `<option value="${l}" ${store.settings.visitLang === l ? 'selected' : ''}>${{ 'en-IN': 'English + mixed', 'te-IN': 'తెలుగు', 'hi-IN': 'हिंदी' }[l]}</option>`).join('')}
        </select>
      </div>
      ${micButton('mic-visit', on, on ? t('stopVisit') : t('startVisit'))}
      <div class="interim" id="interim"></div>
      <div id="drill" class="banner red" hidden>${esc(t('drill'))}</div>
      <div id="offline" class="banner" hidden>${esc(t('offline'))}</div>
      <p class="small muted" style="text-align:center;margin:0">${esc(t('commandsHint'))}</p>
      <div class="cmd-chips" id="chips"></div>
    </div>
    <div class="card stack">
      <div class="row-between"><h3>Transcript</h3>
        <div class="row"><button class="btn" id="btn-cam">📷 Camera</button><div class="cam-preview" id="cam" hidden><video autoplay playsinline muted></video></div></div></div>
      <div class="photos" id="photos"></div>
      <div class="transcript" id="transcript"></div>
      <form class="type-line" id="type-line"><input placeholder="${esc(t('typeInstead'))}: e.g. lower right six lo deep cavity undi" aria-label="Type a line"><button class="btn">Add</button></form>
    </div>
    <div class="row-end"><button class="btn ghost" data-go="home">${esc(t('back'))}</button>
      ${v.lines.length ? `<button class="btn primary" id="btn-to-review">${esc(t('review'))} →</button>` : ''}</div>
  </div>`;
  v.lines.forEach(appendLine);
  renderPhotos();
  drawWave(0);
  $('#mic-visit').onclick = () => (listener.active ? stopVisit() : startVisit());
  $$('#spk button').forEach(b => b.onclick = () => { state.speakerMode = b.dataset.sp; $$('#spk button').forEach(x => x.classList.toggle('on', x === b)); });
  $('#visit-lang').onchange = e => { store.settings.visitLang = e.target.value; store.saveSettings(); if (listener.active) { stopListeningOnly(); startVisit(); } };
  $('#type-line').onsubmit = e => { e.preventDefault(); const i = e.target.querySelector('input'); if (i.value.trim()) { heard(i.value.trim(), 1); i.value = ''; } };
  $('#btn-cam').onclick = toggleCamera;
  const tr = $('#btn-to-review'); if (tr) tr.onclick = () => finishVisit();
}

const LEVELS = new Array(90).fill(0);
function drawWave(level) {
  const cv = $('#wave'); if (!cv) return;
  const w = cv.width = cv.clientWidth * devicePixelRatio, hgt = cv.height = 64 * devicePixelRatio;
  LEVELS.push(level); LEVELS.shift();
  const g = cv.getContext('2d');
  g.clearRect(0, 0, w, hgt);
  const bw = w / LEVELS.length;
  LEVELS.forEach((l, i) => {
    const bh = Math.max(2 * devicePixelRatio, l * hgt * 0.9);
    g.fillStyle = i > LEVELS.length - 4 ? '#F53636' : `rgba(17,17,17,${0.25 + l * 0.6})`;
    g.fillRect(i * bw + bw * 0.2, (hgt - bh) / 2, bw * 0.6, bh);
  });
}

function tickTimer() {
  const s = Math.floor((Date.now() - state.startedAt) / 1000);
  const el = $('#timer'); if (el) el.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  if (s >= 15 * 60) stopVisit();   // visits are capped at 15 minutes
}

async function startVisit() {
  const v = visit();
  v.status = 'inchair'; store.save();
  state.startedAt = Date.now() - (v.elapsed || 0) * 1000;
  clearInterval(state.timer); state.timer = setInterval(tickTimer, 500);
  state.drill = false;
  if (store.settings.saveAudio || !navigator.onLine) {
    try {
      state.meter = new MicMeter();
      await state.meter.start((lvl, drill) => {
        drawWave(lvl);
        if (drill !== state.drill) { state.drill = drill; const d = $('#drill'); if (d) d.hidden = !drill; }
      });
    } catch { state.meter = null; }
  }
  if (!navigator.onLine) { $('#offline').hidden = false; setMic(true, t('stopVisit')); return; }
  if (!speechSupported) { toast(t('unsupported'), 4000); return; }
  listener.start({
    lang: store.settings.visitLang, continuous: true,
    onInterim: s => { const el = $('#interim'); if (el) el.textContent = s; if (!state.meter && s) drawWave(0.3 + Math.random() * 0.5); },
    onFinal: (s, conf) => heard(s, conf),
    onState: on => setMic(on || !!state.meter, on ? t('stopVisit') : t('startVisit')),
    onError: e => { if (e === 'not-allowed') toast('Microphone permission is needed'); else if (e === 'network') { $('#offline').hidden = false; } },
  });
  if (!state.meter) state.fakeWave = setInterval(() => drawWave(listener.active ? 0.05 + Math.random() * 0.08 : 0), 120);
}

function setMic(on, label) {
  const m = $('#mic-visit'); if (!m) return;
  m.classList.toggle('on', on); m.innerHTML = on ? STOP : MIC;
  const l = m.parentElement.querySelector('.mic-label'); if (l) l.textContent = label;
}

function stopListeningOnly() { listener.stop(); }

function heard(text, conf, speakerOverride) {
  const v = visit();
  let speaker = speakerOverride || (state.speakerMode === 'auto' ? guessSpeaker(text) : state.speakerMode);
  let cmd = parseCommand(text);
  if (cmd) speaker = 'dentist';
  const line = { id: `L${v.lines.length + 1}`, speaker, text, conf: typeof conf === 'number' ? Math.round(conf * 100) / 100 : null, at: Math.round((Date.now() - state.startedAt) / 1000) };
  if (cmd && state.drill) { line.note = 'command ignored: drill noise'; cmd = null; toast(t('drill')); }
  if (cmd && cmd.type !== 'unknown') line.command = cmd;
  v.lines.push(line);
  store.save();
  appendLine(line);
  if (!state.meter) { drawWave(0.6); setTimeout(() => drawWave(0.2), 120); }
  if (line.command) handleCommand(line.command, line);
  if (!$('#btn-to-review') && $('.row-end')) {
    const b = document.createElement('button'); b.className = 'btn primary'; b.id = 'btn-to-review'; b.textContent = `${t('review')} →`;
    b.onclick = () => finishVisit(); $$('.row-end').pop().appendChild(b);
  }
}

function appendLine(line) {
  const box = $('#transcript'); if (!box) return;
  const el = document.createElement('div');
  const low = typeof line.conf === 'number' && line.conf < LOW_CONF;
  el.className = `line ${line.speaker} ${low ? 'low' : ''} ${line.command ? 'cmd' : ''}`;
  el.id = `line-${line.id}`;
  el.innerHTML = `<div class="lid">${line.id}</div><div><span class="who">${esc(t(line.speaker))}</span>${line.conf ? `<span class="conf">${Math.round(line.conf * 100)}%</span>` : ''}
    ${line.command ? `<span class="chip blue" style="margin-left:6px">command</span>` : ''}${line.note ? `<span class="chip yellow" style="margin-left:6px">${esc(line.note)}</span>` : ''}
    <div class="txt">${esc(line.text)}</div></div>`;
  box.appendChild(el);
  box.scrollTop = box.scrollHeight;
}

function chip(html, cls = 'dark') {
  const box = $('#chips'); if (!box) return;
  const el = document.createElement('span'); el.className = `chip ${cls}`; el.innerHTML = html;
  box.prepend(el);
}

async function handleCommand(cmd, line) {
  const v = visit();
  beep(cmd.type === 'stop' ? 520 : 880);
  if (cmd.type === 'photo') {
    if (!cmd.tooth) { chip('Photo: which tooth?', 'yellow'); return; }
    await takePhoto(cmd.tooth);
  } else if (cmd.type === 'next') {
    if (cmd.days) chip(`Next visit: ${formatDate(addDays(new Date(v.createdAt), cmd.days))}`);
    else chip('Next visit: how many days?', 'yellow');
  } else if (cmd.type === 'mark') {
    chip(`${esc(cmd.condition)} → ${cmd.tooth}`);
  } else if (cmd.type === 'stop') {
    chip('Visit stopped');
    await sleep(400);
    stopVisit();
  }
}

// ---- photos ----------------------------------------------------------------
async function toggleCamera() {
  if (state.camStream) { stopCamera(); return; }
  try {
    state.camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const box = $('#cam'); box.hidden = false; box.querySelector('video').srcObject = state.camStream;
    $('#btn-cam').textContent = '📷 Camera on';
  } catch { $('#camera-input').click(); }
}
function stopCamera() { if (state.camStream) { state.camStream.getTracks().forEach(t => t.stop()); state.camStream = null; } }

function grabFrame() {
  const vid = $('#cam video'); if (!vid || !vid.videoWidth) return null;
  const c = document.createElement('canvas'); const s = 640 / vid.videoWidth;
  c.width = 640; c.height = Math.round(vid.videoHeight * s);
  c.getContext('2d').drawImage(vid, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.72);
}

function demoPhoto(tooth) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 240;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(160, 120, 20, 160, 120, 200); gr.addColorStop(0, '#f6c9c4'); gr.addColorStop(1, '#7a2b2b');
  g.fillStyle = gr; g.fillRect(0, 0, 320, 240);
  g.fillStyle = '#fbf6ee';
  for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(70 + i * 60, 120, 26, 34, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#5a3a1a'; g.beginPath(); g.ellipse(190, 112, 9, 7, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, 200, 320, 40);
  g.fillStyle = '#fff'; g.font = 'bold 16px Inter, sans-serif'; g.fillText(`Demo intraoral photo · ${tooth}`, 12, 226);
  return c.toDataURL('image/jpeg', 0.8);
}

async function takePhoto(tooth) {
  const v = visit();
  let img = grabFrame();
  if (!img && state.demo) img = demoPhoto(tooth);
  if (!img && v.unassigned && v.unassigned.length) img = v.unassigned.shift();
  if (!img) {
    state.pendingPhotoTooth = tooth;
    chip(`<button class="btn" style="padding:2px 8px" id="take-${tooth}">Tap to take photo for ${tooth}</button>`, 'yellow');
    const b = $(`#take-${tooth}`); if (b) b.onclick = () => $('#camera-input').click();
    return;
  }
  (v.photos[tooth] = v.photos[tooth] || []).push(img);
  store.save(); renderPhotos();
  chip(`📷 Photo added to ${tooth}`);
}

$('#camera-input').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  const img = await downscale(f);
  const v = visit(); if (!v) return;
  if (state.pendingPhotoTooth) { (v.photos[state.pendingPhotoTooth] = v.photos[state.pendingPhotoTooth] || []).push(img); chip(`📷 Photo added to ${state.pendingPhotoTooth}`); state.pendingPhotoTooth = null; }
  else (v.unassigned = v.unassigned || []).push(img);
  store.save(); renderPhotos(); e.target.value = '';
});

function downscale(file) {
  return new Promise(res => {
    const r = new FileReader();
    r.onload = () => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); const s = Math.min(1, 640 / im.width); c.width = im.width * s; c.height = im.height * s; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.72)); }; im.src = r.result; };
    r.readAsDataURL(file);
  });
}

function renderPhotos() {
  const box = $('#photos'); const v = visit(); if (!box || !v) return;
  const all = Object.entries(v.photos).flatMap(([tooth, arr]) => arr.map(src => ({ tooth, src })));
  box.innerHTML = all.map(p => `<div class="photo"><img src="${p.src}" alt="Photo of tooth ${p.tooth}"><span>${p.tooth}</span></div>`).join('');
}

async function stopVisit() {
  const v = visit(); if (!v) return;
  listener.stop();
  clearInterval(state.timer); clearInterval(state.fakeWave);
  v.elapsed = Math.round((Date.now() - state.startedAt) / 1000);
  if (state.meter) { const blob = await state.meter.stop(); state.meter = null; if (blob && blob.size) { await putAudio(v.id, blob); v.hasAudio = true; } }
  stopCamera();
  if (!navigator.onLine && !v.lines.length) { v.status = 'checkedin'; v.pendingOffline = true; store.save(); toast(t('offline'), 4000); go('home'); return; }
  finishVisit();
}

async function finishVisit() {
  const v = visit();
  listener.stop(); clearInterval(state.timer); clearInterval(state.fakeWave);
  v.status = 'review'; store.save();
  if (store.settings.geminiKey && navigator.onLine) {
    toast('Drafting with AI…');
    try { v.aiSheet = await aiCaseSheet(v.lines, v.patient, { key: store.settings.geminiKey, model: store.settings.geminiModel, visitDate: new Date(v.createdAt) }); store.save(); }
    catch (err) { toast(`${err.message}. Using the built-in engine.`, 4000); v.aiSheet = null; }
  }
  go('review', v.id);
}

// ---------------------------------------------------------------------------
// REVIEW: case sheet, tooth chart, questions, approve
// ---------------------------------------------------------------------------
function itemKey(section, it) { return `${section}|${it.src || ''}|${it.text}`; }

function resolveSheet(v) {
  const s = v.aiSheet && !v.useRules ? structuredClone(v.aiSheet) : buildCaseSheet(v.lines, v.patient, { visitDate: new Date(v.createdAt) });
  const ans = v.answers || {};
  // tooth questions ("Did you say 27 or 17?")
  s.questions = s.questions.filter(q => {
    if (q.tooth) {
      const k = `tooth|${q.src}|${q.tooth}`;
      if (!(k in ans)) return true;
      const to = ans[k];
      if (to !== q.tooth) remapTooth(s, q.src, q.tooth, to);
      return false;
    }
    if (q.drugId) {
      const k = `freq|${q.drugId}`;
      if (!(k in ans)) return true;
      const rx = s.prescription.find(r => r.drugId === q.drugId); if (rx) rx.freq = ans[k];
      return false;
    }
    return true;
  });
  s.unknownDrugs = s.unknownDrugs.filter(u => {
    const k = `drug|${u.heard}`;
    if (!(k in ans)) return true;
    const d = DRUGS.find(x => x.label === ans[k]);
    if (d && !s.prescription.some(r => r.drugId === d.id)) {
      s.prescription.push({ drug: d.label, drugId: d.id, dose: d.dose, freq: '', days: null, src: u.src });
      s.questions.push({ text: `How often should the patient take ${d.label}?`, options: ['OD', 'BD', 'TDS', 'SOS'], drugId: d.id, src: u.src });
    }
    return false;
  });
  // free-text edits and deletions
  const E = v.edits || {};
  const apply = (section, arr) => arr.filter(it => {
    it._k = itemKey(section, it);
    const e = E[it._k];
    if (e && e.deleted) return false;
    if (e && e.text != null) it.text = e.text;
    return true;
  });
  for (const sec of ['history', 'medicalHistory', 'general', 'diagnosis', 'plan', 'advice']) s[sec] = apply(sec, s[sec]);
  for (const tooth of Object.keys(s.findings)) { s.findings[tooth] = apply(`findings:${tooth}`, s.findings[tooth]); if (!s.findings[tooth].length) delete s.findings[tooth]; }
  if (s.chiefComplaint) { const e = E['cc']; if (e && e.text != null) s.chiefComplaint.text = e.text; }
  s.prescription = s.prescription.filter(rx => {
    const e = E[`rx|${rx.drugId}`] || {};
    if (e.deleted) return false;
    for (const f of ['dose', 'freq', 'days']) if (e[f] != null) rx[f] = f === 'days' ? (parseInt(e[f], 10) || null) : e[f];
    return true;
  });
  // questions about frequency that the dentist answered by editing the table
  s.questions = s.questions.filter(q => !q.drugId || !(s.prescription.find(r => r.drugId === q.drugId) || {}).freq);
  if (E.nextVisit && E.nextVisit.days) s.nextVisit = { days: E.nextVisit.days, date: addDays(new Date(v.createdAt), E.nextVisit.days).toISOString(), src: s.nextVisit && s.nextVisit.src };
  return s;
}

function remapTooth(s, src, from, to) {
  if (s.findings[from]) {
    const move = s.findings[from].filter(f => f.src === src);
    s.findings[from] = s.findings[from].filter(f => f.src !== src);
    if (!s.findings[from].length) delete s.findings[from];
    s.findings[to] = (s.findings[to] || []).concat(move);
  }
  for (const arr of [s.diagnosis, s.plan]) for (const it of arr) if (it.tooth === from) { it.tooth = to; it.text = it.text.replace(from, to); }
}

function toothChart(s, photos) {
  const dx = new Set(Object.keys(s.findings).filter(k => s.findings[k].length));
  const plan = new Set(s.plan.map(p => p.tooth).filter(Boolean));
  const rows = [[18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28], [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38]];
  const wOf = n => ({ 1: 26, 2: 24, 3: 26, 4: 28, 5: 28, 6: 36, 7: 34, 8: 32 }[n % 10]);
  let svg = `<svg class="teeth" viewBox="0 0 560 140" role="img" aria-label="Tooth chart, FDI numbering">`;
  rows.forEach((row, r) => {
    const total = row.reduce((a, n) => a + wOf(n) + 4, 0) + 12;
    let x = (560 - total) / 2;
    row.forEach((n, i) => {
      if (i === 8) x += 12;
      const w = wOf(n), y = r === 0 ? 18 : 80, t = String(n);
      const cls = `t ${dx.has(t) ? 'dx' : ''} ${plan.has(t) ? 'plan' : ''} ${state.selTooth === t ? 'sel' : ''}`;
      svg += `<g class="${cls}" data-tooth="${t}"><title>${t} · ${toothName(t)}</title><rect x="${x}" y="${y}" width="${w}" height="40" rx="${w / 3}"/>
        <text x="${x + w / 2}" y="${r === 0 ? y - 5 : y + 53}">${t}</text>${photos[t] && photos[t].length ? `<circle class="cam" cx="${x + w - 5}" cy="${y + 5}" r="4"/>` : ''}</g>`;
      x += w + 4;
    });
  });
  svg += `<line x1="280" y1="4" x2="280" y2="136" stroke="#e1ddd8" stroke-dasharray="3 3"/><line x1="20" y1="69" x2="540" y2="69" stroke="#e1ddd8" stroke-dasharray="3 3"/></svg>`;
  return svg;
}

function srcBtn(src) { return src && src !== 'checkin' ? `<button class="src" data-act="src" data-src="${src}" title="Show where this came from">${src}</button>` : (src === 'checkin' ? '<span class="src">check-in</span>' : ''); }

function itemsHtml(section, arr, { tooth = false } = {}) {
  if (!arr.length) return '<div class="not-mentioned">Not mentioned</div>';
  return `<div class="items">${arr.map(it => `
    <div class="item ${it.low ? 'low' : ''} ${it.alert ? 'alert' : ''}" data-k="${esc(it._k)}">
      ${tooth && it.tooth ? `<span class="tooth">${it.tooth}</span>` : ''}
      <span class="text" contenteditable="true" spellcheck="false" data-edit="${esc(it._k)}">${esc(it.text)}${it.sittings ? ` · ${it.sittings} sittings` : ''}</span>
      ${srcBtn(it.src)}<button class="del" data-act="del" data-k="${esc(it._k)}" aria-label="Remove">×</button>
    </div>`).join('')}</div>`;
}

function renderReview() {
  const v = visit(); if (!v) return go('home');
  const s = resolveSheet(v);
  state.sheet = s;
  const findingsRows = Object.entries(s.findings).sort(([a], [b]) => a.localeCompare(b));
  const allPhotos = v.photos || {};
  const sel = state.selTooth;
  app.innerHTML = `
  <div class="stack">
    <div class="row-between"><h1>${esc(t('review'))}</h1>${steps('review')}</div>
    <div class="card"><div class="row-between">
      <div><div style="font-weight:700;font-size:18px">${esc(v.patient.name)} <span class="muted small">· ${esc(v.patient.age)} ${esc(t('years'))} · ${esc(v.patient.phone)}</span></div>
        <div class="small muted">${formatDate(new Date(v.createdAt))} · ${v.lines.length} lines · ${s.ai ? '<span class="chip blue ai-badge">AI draft</span>' : '<span class="chip ai-badge">Rules engine, no AI key</span>'}</div></div>
      ${v.status === 'approved' || v.status === 'sent' ? `<span class="chip green">✓ ${esc(t('approved'))}</span>` : `<span class="chip yellow">${esc(t('status.review'))}</span>`}
    </div></div>
    ${s.questions.length || s.unknownDrugs.length ? `<div class="questions">
      ${s.questions.map(q => `<div class="q"><span>${esc(q.text)}</span><span class="opts">${q.options.map(o => `<button data-act="answer" data-q="${esc(q.tooth ? `tooth|${q.src}|${q.tooth}` : `freq|${q.drugId}`)}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</span></div>`).join('')}
      ${s.unknownDrugs.map(u => `<div class="q"><span>Heard "${esc(u.heard)}". Which medicine?</span><span class="opts">${u.options.map(o => `<button data-act="answer" data-q="drug|${esc(u.heard)}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}<button data-act="answer" data-q="drug|${esc(u.heard)}" data-v="">None</button></span></div>`).join('')}
    </div>` : ''}
    <div class="review-grid">
      <div class="card">
        <div class="chart-wrap">${toothChart(s, allPhotos)}</div>
        <div class="row-between" style="margin-top:6px"><div class="legend"><span><i class="l-dx"></i>Finding</span><span><i class="l-plan"></i>Planned treatment</span><span>● Photo</span></div><span class="small muted">FDI numbering · tap a tooth</span></div>
        ${sel ? toothDetail(sel, s, allPhotos) : ''}
        <div class="section"><h3>Chief complaint</h3>${s.chiefComplaint ? `<div class="items"><div class="item"><span class="text" contenteditable="true" data-edit="cc">${esc(s.chiefComplaint.text)}</span>${srcBtn(s.chiefComplaint.src)}</div></div>` : '<div class="not-mentioned">Not mentioned</div>'}</div>
        <div class="section"><h3>History</h3>${itemsHtml('history', s.history)}</div>
        <div class="section"><h3>Medical history</h3>${itemsHtml('medicalHistory', s.medicalHistory)}</div>
        <div class="section"><h3>Findings per tooth</h3>${findingsRows.length ? findingsRows.map(([tooth, fs]) => `<div style="margin-bottom:6px"><div class="small" style="font-weight:700;margin:2px 0 4px">${tooth} <span class="muted" style="font-weight:500">${toothName(tooth)}</span></div>${itemsHtml(`findings:${tooth}`, fs)}</div>`).join('') : ''}
          ${s.general.length ? `<div class="small" style="font-weight:700;margin:6px 0 4px">General</div>${itemsHtml('general', s.general)}` : ''}${!findingsRows.length && !s.general.length ? '<div class="not-mentioned">Not mentioned</div>' : ''}</div>
        <div class="section"><h3>Diagnosis</h3>${itemsHtml('diagnosis', s.diagnosis)}</div>
        <div class="section"><h3>Treatment plan</h3>${itemsHtml('plan', s.plan, { tooth: true })}</div>
        <div class="section"><h3>Prescription</h3>${s.prescription.length ? `<table class="rx"><thead><tr><th>Drug</th><th>Dose</th><th>Frequency</th><th>Days</th><th></th></tr></thead><tbody>
          ${s.prescription.map(r => `<tr class="${r.low ? 'low' : ''}"><td style="font-weight:600">${esc(r.drug)}</td>
            <td><input data-rx="${r.drugId}" data-f="dose" value="${esc(r.dose)}"></td>
            <td><select data-rx="${r.drugId}" data-f="freq" class="${r.freq ? '' : 'empty'}"><option value="">Not mentioned</option>${['OD', 'BD', 'TDS', 'SOS'].map(f => `<option ${r.freq === f ? 'selected' : ''}>${f}</option>`).join('')}</select></td>
            <td><input data-rx="${r.drugId}" data-f="days" value="${esc(r.days || '')}" placeholder="-" inputmode="numeric" style="width:60px"></td>
            <td style="white-space:nowrap">${srcBtn(r.src)}<button class="del" data-act="delrx" data-id="${r.drugId}">×</button></td></tr>`).join('')}
        </tbody></table>` : '<div class="not-mentioned">Not mentioned</div>'}</div>
        <div class="section"><h3>Advice</h3>${itemsHtml('advice', s.advice)}</div>
        <div class="section"><h3>Next visit</h3>${s.nextVisit ? `<div class="items"><div class="item"><span class="text">${formatDate(new Date(s.nextVisit.date))} <span class="muted">(after ${s.nextVisit.days} days)</span></span>${srcBtn(s.nextVisit.src)}</div></div>` : '<div class="not-mentioned">Not mentioned</div>'}</div>
      </div>
      <div class="stack">
        <div class="card stack">
          <h3>${esc(t('speakToEdit'))}</h3>
          ${micButton('mic-review', false, t('tapToSpeak'), true)}
          <div class="interim" id="interim"></div>
          <p class="small muted" style="margin:0">Example: “add tablet Ketorol DT SOS”, “mark lower left six missing”, “next visit after 10 days”. Text fields are also editable.</p>
        </div>
        ${Object.keys(allPhotos).length ? `<div class="card stack"><h3>Photos</h3><div class="photos">${Object.entries(allPhotos).flatMap(([tooth, arr]) => arr.map(src => `<div class="photo"><img src="${src}" alt="Tooth ${tooth}"><span>${tooth}</span></div>`)).join('')}</div></div>` : ''}
        <div class="card stack"><h3>Transcript</h3><div class="transcript" id="transcript"></div></div>
      </div>
    </div>
  </div>
  <div class="sticky-actions"><div class="inner">
    <button class="btn ghost" data-act="back-visit">← ${esc(t('visit'))}</button>
    <div class="row">${v.aiSheet ? `<button class="btn" data-act="toggle-ai">${v.useRules ? 'Use AI draft' : 'Use rules engine'}</button>` : ''}
    <button class="btn red big" id="btn-approve" ${s.questions.length ? 'title="Answer the questions first"' : ''}>✓ ${esc(t('approve'))}</button></div>
  </div></div>`;
  v.lines.forEach(appendLine);
  $('#mic-review').onclick = reviewVoice;
  $('#btn-approve').onclick = approve;
  $$('[data-edit]').forEach(el => el.addEventListener('blur', () => {
    const k = el.dataset.edit; const val = el.textContent.replace(/ · \d+ sittings$/, '').trim();
    v.edits = v.edits || {};
    if (k === 'cc') v.edits.cc = { text: val }; else v.edits[k] = { ...(v.edits[k] || {}), text: val };
    store.save();
  }));
  $$('[data-rx]').forEach(el => el.addEventListener('change', () => {
    v.edits = v.edits || {}; const k = `rx|${el.dataset.rx}`;
    v.edits[k] = { ...(v.edits[k] || {}), [el.dataset.f]: el.value };
    store.save(); renderReview();
  }));
  $$('svg.teeth .t').forEach(g => g.addEventListener('click', () => { state.selTooth = state.selTooth === g.dataset.tooth ? null : g.dataset.tooth; renderReview(); }));
}

function toothDetail(tooth, s, photos) {
  const fs = s.findings[tooth] || [], pl = s.plan.filter(p => p.tooth === tooth), ph = photos[tooth] || [];
  return `<div class="card tooth-detail" style="margin-top:10px;box-shadow:none;background:#fbfaf8">
    <div style="font-weight:700">${tooth} · ${toothName(tooth)}</div>
    <div>${fs.length ? fs.map(f => esc(f.text)).join(', ') : '<span class="muted">No findings</span>'}</div>
    ${pl.length ? `<div>Plan: ${pl.map(p => esc(p.text)).join(', ')}</div>` : ''}
    ${ph.length ? `<div class="photos" style="margin-top:6px">${ph.map(src => `<div class="photo"><img src="${src}" alt=""><span>${tooth}</span></div>`).join('')}</div>` : ''}
  </div>`;
}

async function reviewVoice() {
  if (listener.active) { listener.stop(); return; }
  const text = await listenOnce(store.settings.visitLang);
  if (!text) return;
  applyReviewUtterance(text);
}

function applyReviewUtterance(text) {
  const v = visit();
  if (/\b(approve|approved|ఆమోదించు|ఆమోదం|अप्रूव|ok final|final)\b/i.test(text) && text.split(/\s+/).length <= 4) { approve(); return; }
  const cmd = parseCommand(`dentyaan ${text}`);
  const line = { id: `L${v.lines.length + 1}`, speaker: 'dentist', text, conf: null, at: null, review: true };
  if (cmd && ['next', 'mark'].includes(cmd.type)) line.command = cmd;
  v.lines.push(line); store.save();
  toast(`Added: ${text}`);
  renderReview();
}

function approve() {
  const v = visit();
  const s = state.sheet || resolveSheet(v);
  if (s.questions.length) { toast('Please answer the yellow questions first'); $('.questions')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  v.approvedSheet = JSON.parse(JSON.stringify(s));
  v.approvedJSON = caseSheetJSON(s, v.patient);
  v.approvedAt = new Date().toISOString();
  v.status = 'approved'; store.save();
  beep(1040, 160);
  toast(`✓ ${t('approved')}`);
  state.msgLang = v.lang;
  go('message', v.id);
}

// ---------------------------------------------------------------------------
// MESSAGE: patient summary in their language, voice note, WhatsApp
// ---------------------------------------------------------------------------
function renderMessage() {
  const v = visit(); if (!v) return go('home');
  if (!v.approvedSheet) return go('review', v.id);
  const lang = state.msgLang || v.lang;
  v.messages = v.messages || {};
  const text = v.messages[lang] ?? patientMessage(v.approvedSheet, v.patient, lang, store.settings.clinic);
  const words = wordCount(text);
  const voiceOk = hasVoice(LANGS[lang].speech);
  const rem = v.approvedSheet.nextVisit ? reminderMessage(v.patient, v.approvedSheet.nextVisit.date, lang, store.settings.clinic) : '';
  app.innerHTML = `
  <div class="stack">
    <div class="row-between"><h1>${esc(t('message'))}</h1>${steps('message')}</div>
    <div class="msg-grid">
      <div class="card stack">
        <div class="row-between"><div class="tabs">${Object.entries(LANGS).map(([k, l]) => `<button data-act="msglang" data-l="${k}" class="${k === lang ? 'on' : ''}">${l.label}</button>`).join('')}</div>
          <span class="chip ${words <= 80 ? 'green' : 'yellow'}">${words} words</span></div>
        <textarea class="msg" id="msg" lang="${lang}">${esc(text)}</textarea>
        <div class="row">
          <button class="btn" id="btn-play">🔊 ${esc(t('play'))}</button>
          <a class="btn green" id="btn-wa" href="${whatsappLink(v.patient.phone, text)}" target="_blank" rel="noopener">${esc(t('sendWa'))}</a>
        </div>
        ${voiceOk ? '' : `<p class="small muted" style="margin:0">This device has no ${LANGS[lang].label} voice installed. Chrome on Android includes Telugu and Hindi voices.</p>`}
        ${micButton('mic-msg', false, 'Say “play” or “send”', true)}
        <div class="interim" id="interim"></div>
      </div>
      <div class="stack">
        <div class="wa">
          <div class="wa-voice">▶ <span class="bars">${Array.from({ length: 26 }, (_, i) => `<i style="height:${4 + Math.round(Math.abs(Math.sin(i * 1.7)) * 14)}px"></i>`).join('')}</span> <span class="small">0:${String(Math.min(59, Math.round(words / 2.2))).padStart(2, '0')}</span></div>
          <div class="wa-bubble" id="wa-preview" lang="${lang}">${esc(text)}</div>
        </div>
        ${rem ? `<div class="card stack"><h3>${esc(t('reminder'))}</h3><div lang="${lang}">${esc(rem)}</div><div class="small muted">${formatDate(addDays(new Date(v.approvedSheet.nextVisit.date), -1))}</div></div>` : ''}
        <div class="card stack"><h3>Case sheet</h3>
          <div class="row"><button class="btn" id="btn-print">🖨 Print / PDF</button><button class="btn" id="btn-json">⬇ JSON</button><button class="btn ghost" data-act="back-review">Edit</button></div>
          <p class="small muted" style="margin:0">Approved ${formatDate(new Date(v.approvedAt))}. Stored on this device only.</p></div>
      </div>
    </div>
    <div class="row-end"><button class="btn primary big" data-go="home">${esc(t('today'))} →</button></div>
  </div>`;
  $('#msg').oninput = e => { v.messages[lang] = e.target.value; store.save(); $('#wa-preview').textContent = e.target.value; $('#btn-wa').href = whatsappLink(v.patient.phone, e.target.value); };
  $('#btn-play').onclick = () => speak($('#msg').value, LANGS[lang].speech);
  $('#btn-wa').onclick = () => { v.status = 'sent'; v.sentAt = new Date().toISOString(); v.sentLang = lang; store.save(); toast(t('status.sent')); };
  $('#btn-print').onclick = () => { renderPrint(v); window.print(); };
  $('#btn-json').onclick = () => download(`case-sheet-${v.patient.name || v.id}.json`, JSON.stringify({ ...v.approvedJSON, visit_date: v.createdAt.slice(0, 10), photos_per_tooth: Object.fromEntries(Object.entries(v.photos).map(([k, a]) => [k, a.length])), transcript: v.lines.map(l => ({ id: l.id, speaker: l.speaker, text: l.text, confidence: l.conf })) }, null, 2));
  $('#mic-msg').onclick = async () => {
    const said = await listenOnce(LANGS[lang].speech); if (!said) return;
    if (/\b(send|pampu|pampandi|bhejo|bhej|पंपु|भेजो|భేజో|పంపు|పంపండి|भेज)\b/i.test(said)) $('#btn-wa').click(), window.open($('#btn-wa').href, '_blank');
    else if (/\b(play|vinipinchu|sunao|వినిపించు|सुनाओ|सुनाइए)\b/i.test(said)) $('#btn-play').click();
    else toast(`Heard: ${said}`);
  };
}

function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function renderPrint(v) {
  const s = v.approvedSheet;
  const list = arr => arr && arr.length ? arr.map(x => esc(x.text)).join('<br>') : 'Not mentioned';
  $('#print-sheet').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center"><img src="assets/dentyaan-logo.svg" style="height:22px"><div>${esc(store.settings.clinic)}</div></div>
    <h1>Dental case sheet</h1>
    <p><b>${esc(v.patient.name)}</b>, ${esc(v.patient.age)} years · ${esc(v.patient.phone)} · ${formatDate(new Date(v.createdAt))}</p>
    <table>
      <tr><th>Chief complaint</th><td>${esc(s.chiefComplaint ? s.chiefComplaint.text : 'Not mentioned')}</td></tr>
      <tr><th>History</th><td>${list(s.history)}</td></tr>
      <tr><th>Medical history</th><td>${list(s.medicalHistory)}</td></tr>
      <tr><th>Findings</th><td>${Object.entries(s.findings).map(([k, fs]) => `${k}: ${fs.map(f => esc(f.text)).join(', ')}`).join('<br>') || ''}${s.general.length ? '<br>' + list(s.general) : ''}</td></tr>
      <tr><th>Diagnosis</th><td>${list(s.diagnosis)}</td></tr>
      <tr><th>Treatment plan</th><td>${s.plan.map(p => `${esc(p.text)}${p.tooth ? ` (${p.tooth})` : ''}${p.sittings ? `, ${p.sittings} sittings` : ''}`).join('<br>') || 'Not mentioned'}</td></tr>
      <tr><th>Prescription</th><td>${s.prescription.map(r => `${esc(r.drug)} ${esc(r.dose)} · ${r.freq || '?'} · ${r.days ? r.days + ' days' : ''}`).join('<br>') || 'Not mentioned'}</td></tr>
      <tr><th>Advice</th><td>${list(s.advice)}</td></tr>
      <tr><th>Next visit</th><td>${s.nextVisit ? formatDate(new Date(s.nextVisit.date)) : 'Not mentioned'}</td></tr>
    </table>
    <p style="margin-top:24px">Approved by the dentist on ${formatDate(new Date(v.approvedAt))}. Generated by Bol ke Likho (Dentyaan) from the recorded conversation.</p>`;
}

// ---------------------------------------------------------------------------
// DEMO: plays a recorded-style visit through the real pipeline
// ---------------------------------------------------------------------------
async function typeInterim(text) {
  const el = () => $('#interim');
  const step = Math.max(1, Math.round(text.length / 40));
  for (let i = 0; i <= text.length; i += step) { if (el()) el().textContent = text.slice(0, i); await sleep(28 / state.speed); }
  if (el()) el().textContent = '';
}

async function runDemo(key) {
  const d = DEMOS[key];
  state.demo = key;
  setLang(d.uiLang); store.settings.lang = d.uiLang; store.saveSettings();
  newCheckin();
  go('checkin', null);
  await sleep(500 / state.speed);
  const lang = speechLang();
  setMicVisual(true);
  await say(t('checkinAsk'), lang);
  await typeInterim(d.checkin);
  setMicVisual(false);
  await handleCheckinUtterance(d.checkin);
  await sleep(600 / state.speed);
  await say(readback(state.checkin), lang);
  await sleep(700 / state.speed);
  const yes = { te: 'అవును', hi: 'हाँ', en: 'Yes' }[d.uiLang];
  state.checkin.heard.push(yes); render();
  await sleep(700 / state.speed);
  saveCheckin();
  // the visit
  await sleep(500 / state.speed);
  state.demoRunning = true; state.startedAt = Date.now();
  clearInterval(state.timer); state.timer = setInterval(tickTimer, 500);
  visit().status = 'inchair';
  setMic(true, t('stopVisit'));
  const wave = setInterval(() => drawWave(0.15 + Math.random() * 0.7), 90);
  for (const l of d.lines) {
    if (state.view !== 'visit') break;
    if (l.speaker === 'patient' || l.speaker === 'dentist') { state.speakerMode = l.speaker; $$('#spk button').forEach(x => x.classList.toggle('on', x.dataset.sp === l.speaker)); }
    await typeInterim(l.text);
    if (/stop visit/i.test(l.text)) { clearInterval(wave); drawWave(0); }
    heard(l.text, l.conf, l.speaker);
    await sleep(650 / state.speed);
  }
  clearInterval(wave);
  state.demoRunning = false; state.speakerMode = 'auto';
  if (state.auto) {
    await sleep(2500 / state.speed);
    const v = visit();
    if (state.view === 'review') {
      const s = resolveSheet(v);
      for (const q of s.questions) { v.answers = { ...(v.answers || {}), [q.tooth ? `tooth|${q.src}|${q.tooth}` : `freq|${q.drugId}`]: q.options[0] }; store.save(); renderReview(); await sleep(1500 / state.speed); }
      await sleep(2000 / state.speed);
      approve();
      await sleep(1500 / state.speed);
      if (state.view === 'message') await say($('#msg').value, LANGS[v.lang].speech);
    }
  }
  state.demo = null;
}

function setMicVisual(on) {
  const m = $('.mic'); if (!m) return;
  m.classList.toggle('on', on); m.innerHTML = on ? STOP : MIC;
  const l = $('.mic-label'); if (l) l.textContent = on ? t('listening') : t('tapToSpeak');
}

// ---------------------------------------------------------------------------
// global events
// ---------------------------------------------------------------------------
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]');
  if (g) { e.preventDefault(); state.demo = null; go(g.dataset.go); return; }
  const a = e.target.closest('[data-act]'); if (!a) return;
  const v = visit();
  switch (a.dataset.act) {
    case 'demo': runDemo(a.dataset.demo); break;
    case 'open': {
      state.visitId = a.dataset.id; const vv = visit();
      go({ checkedin: 'visit', inchair: 'visit', review: 'review', approved: 'message', sent: 'message' }[vv.status] || 'review', vv.id); break;
    }
    case 'src': {
      const el = $(`#line-${a.dataset.src}`); if (!el) break;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); break;
    }
    case 'del': v.edits = v.edits || {}; v.edits[a.dataset.k] = { deleted: true }; store.save(); renderReview(); break;
    case 'delrx': v.edits = v.edits || {}; v.edits[`rx|${a.dataset.id}`] = { deleted: true }; store.save(); renderReview(); break;
    case 'answer': v.answers = { ...(v.answers || {}), [a.dataset.q]: a.dataset.v }; store.save(); renderReview(); break;
    case 'toggle-ai': v.useRules = !v.useRules; store.save(); renderReview(); break;
    case 'back-visit': go('visit'); break;
    case 'back-review': v.status = 'review'; store.save(); go('review'); break;
    case 'msglang': state.msgLang = a.dataset.l; renderMessage(); break;
  }
});

$$('.lang-switch button').forEach(b => b.onclick = () => { setLang(b.dataset.lang); store.settings.lang = b.dataset.lang; store.saveSettings(); render(); });

const dlg = $('#settings');
$('#btn-settings').onclick = () => {
  const f = dlg.querySelector('form');
  f.clinic.value = store.settings.clinic; f.visitLang.value = store.settings.visitLang; f.saveAudio.checked = store.settings.saveAudio;
  f.geminiKey.value = store.settings.geminiKey; f.geminiModel.value = store.settings.geminiModel;
  dlg.showModal();
};
dlg.addEventListener('close', () => {
  const f = dlg.querySelector('form');
  if (dlg.returnValue === 'save') {
    Object.assign(store.settings, { clinic: f.clinic.value.trim() || 'Dentyaan Clinic', visitLang: f.visitLang.value, saveAudio: f.saveAudio.checked, geminiKey: f.geminiKey.value.trim(), geminiModel: f.geminiModel.value.trim() || 'gemini-2.5-flash' });
    store.saveSettings(); toast('Saved'); render();
  } else if (dlg.returnValue === 'clear') {
    if (confirm('Delete all visits on this device?')) { store.visits = []; store.save(); go('home'); }
  }
});

window.addEventListener('online', () => { const o = $('#offline'); if (o) o.hidden = true; });

// ---------------------------------------------------------------------------
// start
// ---------------------------------------------------------------------------
const params = new URLSearchParams(location.search);
setLang(params.get('lang') || store.settings.lang || 'te');
state.speed = parseFloat(params.get('speed')) || 1;
state.mute = params.has('mute');
if (params.has('reset')) { store.visits = []; store.save(); }
render();
if (params.get('demo') && DEMOS[params.get('demo')]) { state.auto = params.has('auto'); runDemo(params.get('demo')); }
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });

// Exposed for tests and for the recorded demo.
window.bkl = { store, state, runDemo, go, resolveSheet };
