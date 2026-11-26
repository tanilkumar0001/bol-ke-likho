// Visits live on the device only: JSON in localStorage, audio in IndexedDB.
// Nothing is uploaded anywhere.

const KEY = 'bkl.visits.v1';
const SKEY = 'bkl.settings.v1';

function safeGet(k, fallback) {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function safeSet(k, v) {
  try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; }
}

export const store = {
  visits: safeGet(KEY, []),
  settings: Object.assign({ lang: 'te', visitLang: 'en-IN', clinic: 'Dentyaan Demo Clinic', saveAudio: !/Android/i.test(navigator.userAgent), geminiKey: '', geminiModel: 'gemini-2.5-flash' }, safeGet(SKEY, {})),

  save() { if (!safeSet(KEY, this.visits)) { // storage full: drop photos from the oldest visits
      for (const v of this.visits) { v.photos = {}; if (safeSet(KEY, this.visits)) break; }
    } },
  saveSettings() { safeSet(SKEY, this.settings); },

  newVisit(patient, lang) {
    const v = {
      id: `V${Date.now().toString(36)}`,
      createdAt: new Date().toISOString(),
      status: 'checkedin',
      patient,
      lang,
      lines: [],
      photos: {},
      edits: {},
      approvedSheet: null,
      message: null,
    };
    this.visits.unshift(v);
    this.save();
    return v;
  },
  get(id) { return this.visits.find(v => v.id === id); },
  remove(id) { this.visits = this.visits.filter(v => v.id !== id); this.save(); },
  todays() {
    const d = new Date().toDateString();
    return this.visits.filter(v => new Date(v.createdAt).toDateString() === d);
  },
};

// ---- Audio (IndexedDB) -----------------------------------------------------

function db() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('bkl-audio', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('audio');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
export async function putAudio(id, blob) {
  try {
    const d = await db();
    await new Promise((res, rej) => { const tx = d.transaction('audio', 'readwrite'); tx.objectStore('audio').put(blob, id); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
    return true;
  } catch { return false; }
}
export async function getAudio(id) {
  try {
    const d = await db();
    return await new Promise((res) => { const r = d.transaction('audio').objectStore('audio').get(id); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); });
  } catch { return null; }
}
