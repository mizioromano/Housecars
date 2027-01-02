// Le musiche del gioco: titolo (una volta, poi passa da solo al menu), menu e gara in ciclo. I file nascono da tools/musica.py.
const PAD = .25, LOOP = { menu: 56.47413, gara: 83.20002 }; // secondi di margine prima del ciclo e sua durata
const VOL = { titolo: .62, menu: .42, gara: .17 }, FADE = { titolo: .05, menu: 1.2, gara: 1.6 }; // in gara la musica sta sotto il rumore delle auto
export class Music {
  /** c: AudioContext; out: dove suona. */
  constructor(c, out) { this.c = c; this.bus = c.createGain(); this.bus.gain.value = 1; this.bus.connect(out); this.B = {}; this.want = this.now = null; this.on = true; }
  load(n) { return this.B[n] ??= fetch(new URL(`../assets/musica/${n}.mp3`, import.meta.url)).then(r => { if (!r.ok) throw Error(n); return r.arrayBuffer(); }).then(a => this.c.decodeAudioData(a)).catch(e => { delete this.B[n]; throw e; }); }
  /** 'titolo' | 'menu' | 'gara' | null. Ripetere lo stesso nome non fa nulla. */
  play(n) { if (n === this.want) return; this.want = n; this.done = false; this.sync(); }
  set(on) { if (on === this.on) return; this.on = on; this.sync(); }
  async sync() {
    const n = !this.on ? null : this.want === 'titolo' && this.done ? 'menu' : this.want; if (n === this.going) return; this.going = n; if (!n) return this.stop(.6);
    let b; try { b = await this.load(n); } catch (e) { if (this.going === n) this.stop(.6); console.warn('Musica non disponibile:', n); return; }
    if (this.going !== n) return; // nel frattempo è stata chiesta un'altra musica
    const c = this.c, t = c.currentTime + .03, s = c.createBufferSource(), g = c.createGain(), L = LOOP[n]; this.stop(FADE[n]); s.buffer = b; s.connect(g).connect(this.bus); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(VOL[n], t + FADE[n]);
    if (L) { s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + L; s.start(t, PAD); } else { s.start(t); s.onended = () => { delete this.B[n]; if (this.now?.s === s) { this.now = null; this.done = true; this.sync(); } }; }
    this.now = { s, g, n };
  }
  stop(secs) { const q = this.now; this.now = null; if (!q) return; const t = this.c.currentTime; q.g.gain.cancelScheduledValues(t); q.g.gain.setTargetAtTime(0, t, secs / 3); q.s.stop(t + secs * 1.6); q.s.onended = () => q.g.disconnect(); }
}
