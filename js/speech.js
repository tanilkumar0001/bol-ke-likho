// Browser speech: recognition (Web Speech API, works in Chrome on Android and
// desktop for te-IN, hi-IN and en-IN), text-to-speech, and a mic level meter
// used for the waveform and for pausing commands while the drill runs.

const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const speechSupported = !!SR;

export class Listener {
  constructor() { this.rec = null; this.keepAlive = false; }

  /**
   * opts: { lang, continuous, onInterim(text), onFinal(text, conf), onState(bool), onError(msg) }
   * Chrome ends a session after silence; with continuous=true we restart it
   * until stop() is called.
   */
  start(opts) {
    if (!SR) { opts.onError && opts.onError('unsupported'); return; }
    this.stop();
    this.opts = opts;
    this.keepAlive = !!opts.continuous;
    const rec = new SR();
    rec.lang = opts.lang || 'en-IN';
    rec.interimResults = true;
    rec.continuous = !!opts.continuous;
    rec.maxAlternatives = 1;
    rec.onstart = () => opts.onState && opts.onState(true);
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) {
          const text = r[0].transcript.trim();
          // Chrome reports 0 when it has no score; treat that as unknown.
          const conf = r[0].confidence || null;
          if (text) opts.onFinal && opts.onFinal(text, conf);
        } else interim += r[0].transcript;
      }
      opts.onInterim && opts.onInterim(interim);
    };
    rec.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') this.keepAlive = false;
      opts.onError && opts.onError(e.error);
    };
    rec.onend = () => {
      if (this.keepAlive && this.rec === rec) {
        try { rec.start(); return; } catch { /* fall through */ }
      }
      if (this.rec === rec) this.rec = null;
      opts.onState && opts.onState(false);
    };
    this.rec = rec;
    try { rec.start(); } catch (err) { opts.onError && opts.onError(String(err)); }
  }

  stop() {
    this.keepAlive = false;
    if (this.rec) { const r = this.rec; this.rec = null; try { r.stop(); } catch { } this.opts && this.opts.onState && this.opts.onState(false); }
  }

  get active() { return !!this.rec; }
}

// ---- Text to speech -------------------------------------------------------

function pickVoice(lang) {
  const voices = speechSynthesis.getVoices();
  return voices.find(v => v.lang === lang) ||
         voices.find(v => v.lang && v.lang.startsWith(lang.slice(0, 2))) ||
         null;
}

export function hasVoice(lang) {
  if (typeof speechSynthesis === 'undefined') return false;
  return !!pickVoice(lang);
}

export function speak(text, lang = 'en-IN', { rate = 0.95 } = {}) {
  return new Promise(resolve => {
    if (typeof speechSynthesis === 'undefined' || !text) return resolve(false);
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    const v = pickVoice(lang);
    if (v) u.voice = v;
    u.rate = rate;
    u.onend = () => resolve(true);
    u.onerror = () => resolve(false);
    speechSynthesis.speak(u);
    // Some Android builds never fire onend; do not hang the flow.
    setTimeout(() => resolve(true), Math.min(30000, 1500 + text.length * 90));
  });
}

if (typeof speechSynthesis !== 'undefined') speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices();

export function beep(freq = 880, ms = 120) {
  try {
    const ctx = beep.ctx || (beep.ctx = new (window.AudioContext || window.webkitAudioContext)());
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = freq; g.gain.value = 0.08;
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + ms / 1000);
  } catch { }
}

// ---- Mic meter + recorder ---------------------------------------------------

export class MicMeter {
  // onLevel(level 0..1, drillLikely bool)
  async start(onLevel, { record = true } = {}) {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { noiseSuppression: true, echoCancellation: true } });
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    const src = ctx.createMediaStreamSource(this.stream);
    const an = ctx.createAnalyser();
    an.fftSize = 1024;
    src.connect(an);
    const buf = new Uint8Array(an.frequencyBinCount);
    const time = new Uint8Array(an.fftSize);
    const binHz = ctx.sampleRate / an.fftSize;
    let loudHigh = 0;
    const tick = () => {
      an.getByteTimeDomainData(time);
      let sum = 0;
      for (const v of time) { const x = (v - 128) / 128; sum += x * x; }
      const rms = Math.sqrt(sum / time.length);
      an.getByteFrequencyData(buf);
      // Drill and suction: strong, steady energy above 3 kHz where speech is weak.
      let hi = 0, lo = 0;
      buf.forEach((v, i) => { const f = i * binHz; if (f > 3000 && f < 9000) hi += v; else if (f > 200 && f < 3000) lo += v; });
      const ratio = hi / (lo + 1);
      loudHigh = ratio > 0.9 && rms > 0.08 ? Math.min(loudHigh + 1, 40) : Math.max(loudHigh - 2, 0);
      onLevel(Math.min(1, rms * 4), loudHigh > 15);
      this.raf = requestAnimationFrame(tick);
    };
    tick();
    if (record && typeof MediaRecorder !== 'undefined') {
      this.chunks = [];
      this.recorder = new MediaRecorder(this.stream);
      this.recorder.ondataavailable = e => e.data.size && this.chunks.push(e.data);
      this.recorder.start(1000);
    }
  }

  async stop() {
    cancelAnimationFrame(this.raf);
    let blob = null;
    if (this.recorder && this.recorder.state !== 'inactive') {
      await new Promise(r => { this.recorder.onstop = r; this.recorder.stop(); });
      blob = new Blob(this.chunks, { type: this.recorder.mimeType || 'audio/webm' });
    }
    this.stream && this.stream.getTracks().forEach(t => t.stop());
    this.ctx && this.ctx.close();
    return blob;
  }
}
