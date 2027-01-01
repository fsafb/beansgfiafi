/* All sound is made on the spot: flight noise, chimes, and small cabin sounds that come from where they happen. */
let ac, noise, hush, hushed = null;                // hushed: is the engine at its softer midnight level?
function wake() { try { ac ||= intro.ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume().catch(() => {}); } catch (e) {} }
/* iPhones cut the sound when you leave the browser, and sometimes in the middle of it too (a message, another app, headphones). It doesn't always come back by itself, even if it says it's running.
   So every second the clock of the sound is checked, and if it stands still the sound is woken up. A tap also starts a new one, because that always works. The old one only goes when the new one really plays */
let stale = false, stuck = 0, seen = 0, spare = null;
function adopt(c) { const old = ac; ac = c; stale = false; stuck = 0; noise = room = duck = tune = dong = null; pa = 0; old?.close().catch(() => {}); playSound(); planDong(); }
function renew() {
  if (spare || intro.on) return; const old = ac, was = old.currentTime, until = Date.now() + 1500; let c; try { c = spare = new (window.AudioContext || window.webkitAudioContext)(); c.resume().catch(() => {}); } catch (e) { return; }
  const look = () => { if (!stale && old.currentTime !== was) { spare = null; c.close().catch(() => {}); } else if (c.state === 'running' && c.currentTime > 0) { spare = null; adopt(c); } else if (Date.now() < until) setTimeout(look, 80); else { spare = null; c.close().catch(() => {}); } }; setTimeout(look, 80);
}
setInterval(() => { if (!ac || document.hidden || !ac.currentTime) return; const t = ac.currentTime; if (t !== seen) { seen = t; stuck = 0; return; } stuck++; wake(); if (stuck % 3 === 2) intro.revive(ac, 1); }, 1000);
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) stale = IPHONE; else intro.revive(ac); }); addEventListener('pageshow', e => { if (e.persisted && ac) intro.revive(ac); });
let windLoop = null;
function brownLoop(ctx, sec = 14, fade = 1) {      // random walk; the tail is blended into the start so the loop has no click
  const r = ctx.sampleRate, N = sec * r | 0, F = fade * r | 0, b = ctx.createBuffer(2, N, r);
  for (let c = 0; c < 2; c++) {
    const x = new Float32Array(N + F), d = b.getChannelData(c); let y = 0, top = 0;
    for (let i = -r; i < N + F; i++) { y = y * .996 + (Math.random() * 2 - 1) * .06; if (i >= 0) x[i] = y; }
    for (let i = 0; i < N; i++) { const k = i / F; d[i] = k < 1 ? x[i] * Math.sqrt(k) + x[N + i] * Math.sqrt(1 - k) : x[i]; top = Math.max(top, Math.abs(d[i])); }
    for (let i = 0; i < N; i++) d[i] *= .9 / top;
  }
  return b;
}
function flightNoise(ctx, out) {                   // two mixes from one loop: plain brown noise, or cabin rumble with a little air hiss
  const src = ctx.createBufferSource(); src.buffer = windLoop?.sampleRate === ctx.sampleRate ? windLoop : windLoop = brownLoop(ctx); src.loop = true;
  const f = (type, hz, q, gain) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = hz; if (q) n.Q.value = q; if (gain) n.gain.value = gain; return n; }, g = v => { const n = ctx.createGain(); n.gain.value = v; return n; };
  const master = g(0), brown = g(0), plane = g(0), rumble = f('lowpass', 320), hiss = f('bandpass', 1500, .5), air = g(1.1), side = ctx.createStereoPanner();
  src.connect(f('highpass', 28)).connect(brown).connect(master); src.connect(rumble).connect(f('peaking', 105, 1.1, 5)).connect(side); src.connect(hiss).connect(air).connect(side); side.connect(plane).connect(master); master.connect(out); src.start();
  return {src, master, brown, plane, side};
}
let duck = null; const quietBus = () => { if (!duck) { duck = ac.createGain(); duck.connect(ac.destination); } return duck; };      // flight noise and music go through here, so they can step back while the big dong rings
function playSound() {
  if (!ac || typeof S === 'undefined') return;      // a tap while app.js is still on its way
  noise ||= flightNoise(ac, quietBus()); const t = ac.currentTime, on = S.phase !== 'idle' && S.sound !== 'off' && !S.pausedAt && !cabin.away, v = (S.vol / 100) ** 2;
  noise.master.gain.setTargetAtTime(on ? v : 0, t, .6); noise.brown.gain.setTargetAtTime(S.sound === 'brown' ? .9 : 0, t, .3); const calm = bedtime(), slow = S.light === 'auto' && hushed !== calm && hushed !== null; hushed = calm; noise.plane.gain.setTargetAtTime(S.sound === 'plane' ? calm ? .5 : .8 : 0, t, slow ? 20 : .3); shopMusic();
}
let song = null, tune = null;                      // the guitar in the shop: loaded when you go in for the first time, then it goes round without a gap
async function shopMusic() {
  const want = () => !!cabin.away && S.music && !Net.away;      /* Net.away: the account is used on another device, this one is silent */ if (want() && !song) { song = load('song.js').then(() => ac.decodeAudioData(Uint8Array.from(atob(SONG.mp3), c => c.charCodeAt(0)).buffer)); song.catch(e => { console.warn(e.message); song = null; }); }
  if (want() && !tune) { const b = await song?.catch(() => null); if (b && want() && !tune) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopStart = SONG.from; s.loopEnd = SONG.to; g.gain.value = 0; s.connect(g).connect(quietBus()); s.start(); tune = {s, g}; } }
  if (!tune) return; tune.g.gain.setTargetAtTime(want() ? (S.vol / 100) ** 1.5 * .9 : 0, ac.currentTime, want() ? .7 : .25); if (!want()) { tune.s.stop(ac.currentTime + 1.6); tune = null; }
}
const engineSide = p => { if (ac && noise) noise.side.pan.setTargetAtTime(p, ac.currentTime, .4); };       // the engine is louder on the window side
function spoolUp() { if (ac && noise) { const p = noise.src.playbackRate, t = ac.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(.55, t); p.linearRampToValueAtTime(1.12, t + 4); p.linearRampToValueAtTime(1, t + 8); } }
function ding(n) {
  if (!ac) return;
  [659, 523].slice(0, n).forEach((f, i) => { const t = ac.currentTime + .05 + i * .55, o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.3, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + 1.4); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 1.5); });
}
/* The big dong: a break starts (going down) or is over (going up). It is a bit louder than the other chimes and doesn't care about the volume in the settings, because you have to hear it from another tab.
   It is planned on the clock of the sound card as soon as the end is known. Browsers slow the page down in the background, but not that clock */
let dong = null; const DONG = 6.8;
function bigDong(at, up) {
  const out = ac.createGain(), limit = ac.createDynamicsCompressor(), all = [], notes = up ? [523.25, 659.25, 783.99] : [783.99, 659.25, 523.25]; limit.threshold.value = -5; limit.knee.value = 3; limit.ratio.value = 16; limit.attack.value = .002; limit.release.value = .12; out.gain.value = .53; /* half of what it was: it was too loud */ limit.connect(out).connect(ac.destination);
  for (let r = 0; r < 3; r++) notes.forEach((f, i) => { const t = at + r * 2.15 + i * .36, long = i === 2 ? 1.9 : 1.25; for (const [k, v, l] of [[1, .52, 1], [2, .26, .7], [3, .1, .45], [4.2, .05, .16], [.5, .12, 1]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + long * l); o.connect(g).connect(limit); o.start(t); o.stop(t + long * l + .05); all.push(o); } });
  const d = ac.createConstantSource(), t0 = Math.max(ac.currentTime, at - .25); d.offset.value = 0; d.offset.setValueAtTime(0, t0); d.offset.setTargetAtTime(-.9, t0, .08); d.offset.setTargetAtTime(0, at + DONG - .8, .7); d.connect(quietBus().gain); d.start(t0); d.stop(at + DONG + 5); all.push(d);      // takes the flight noise down for a moment
  return () => { for (const o of all) { try { o.stop(); } catch (e) {} o.disconnect(); } out.disconnect(); };
}
function planDong() {                              // called whenever something changed, and with every tick
  if (!ac || ac.state !== 'running') return; const on = S.phase !== 'idle' && !S.pausedAt, key = on ? S.phase + S.endAt : '', t = ac.currentTime, at = t + (S.endAt - Date.now()) / 1000;
  if (dong && dong.at > t + .3 && (dong.key !== key || Math.abs(dong.at - at) > .25)) { dong.stop(); dong = null; }      // paused, longer, skipped, or the two clocks drifted apart
  if (on && at > t + .3 && dong?.key !== key) dong = {key, at, stop: bigDong(at, S.phase === 'break')};
}
function dongNow(key, up) {                        // the timer just ran out. Did the planned one ring by itself?
  if (!ac) return; const t = ac.currentTime; if (dong?.key === key && dong.at < t + .3 && ac.state === 'running') return; dong?.stop(); dong = {key, at: t + .05, stop: bigDong(t + .05, up)};
}
const bell = f => { if (!ac) return; const t = ac.currentTime + .02, o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.22, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + 1.1); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 1.2); };

/* ---- little sounds ---- */
const littleOn = () => ac && ac.state === 'running' && S.little && S.sound !== 'off' && !document.hidden, loud = () => .25 + S.vol / 100, talkLoud = () => .3 + 2.8 * (S.vol / 100) ** 2;      // talking has to stay over the engine, and that one grows with the square of the volume
let room = null;
function spot(pos) {                               // an output that sits at a place in the cabin, heard from the camera; nothing if it is too far away
  if (!pos) return ac.destination; const e = cabin.ear?.(pos), d = e && Math.hypot(...e); if (!e || d > 9) return null;
  if (!room) { const n = ac.sampleRate * .45 | 0, b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const x = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) x[i] = y += (Math.random() * 2 - 1 - y) * .22 * (1 - i / n); for (let i = 0; i < n; i++) x[i] *= Math.exp(-i / n * 6); } room = ac.createConvolver(); room.buffer = b; room.connect(ac.destination); }      // the soft echo of the cabin
  const back = Math.max(0, e[2] / Math.max(d, .01)), f = ac.createBiquadFilter(), p = ac.createPanner(), wet = ac.createGain(); f.type = 'lowpass'; f.Q.value = .4; f.frequency.value = 14000 * .11 ** back;      // ears point forward: what is behind you sounds duller and comes more from the room
  p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = .9; p.rolloffFactor = 1.25; [p.positionX, p.positionY, p.positionZ].forEach((a, i) => a.value = e[i]); wet.gain.value = .15 + .45 * back; f.connect(p).connect(ac.destination); p.connect(wet).connect(room); setTimeout(() => { for (const n of [f, p, wet]) n.disconnect(); }, 9000); return f;      // tidied up when the sound is long over, so they don't pile up in hours of studying
}
function burst(out, at, len, type, hz, q, gain, to, peak = .25) {     // a puff of filtered noise
  if (!hush) { hush = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = hush.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ac.currentTime + .01 + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = hush; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(hz, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(gain, t + len * peak); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len + .02);
}
function tone(out, at, hz, len, gain, to) { const t = ac.currentTime + .01 + at, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(hz, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02); }
/* somebody says a line. Lines that were said before are kept, that is all the work there is. Gives back the sound that plays, or nothing if it can't be heard */
const spoken = new Map(); function speech(v, line, note = 0) {
  const key = [v.who, v.f, v.size, v.seed, note, line].join('|'); let b = spoken.get(key); spoken.delete(key);
  if (!b) { const x = babble(22050, v.who, line, {...v, note}); b = ac.createBuffer(1, x.length, 22050); b.copyToChannel(x, 0); } spoken.set(key, b); if (spoken.size > 40) spoken.delete(spoken.keys().next().value); return b;
}
function say(v, line, vol, pos, note) {
  if (!littleOn() || !line) return null; const out = spot(pos); if (!out) return null;
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = speech(v, line, note); g.gain.value = .28 * vol * talkLoud(); s.connect(g).connect(out); s.start(); return s;
}
function sfx(kind, vol, pos, hz) {
  if (!ac || (kind === 'nope' ? 0 : !littleOn())) return;
  const out = spot(pos); if (!out) return; const v = vol * loud() * (pos ? .35 : 1);      // sounds of the cabin stay in the background
  switch (kind) {
    case 'belt': burst(out, 0, .02, 'bandpass', 2400, 3, .8 * v); return burst(out, .07, .03, 'bandpass', 1500, 4, 1 * v);
    case 'cart': return burst(out, 0, .05, 'bandpass', 700 + Math.random() * 900, 5, .3 * v);
    case 'bell': tone(out, 0, 1865, 1.3, .09 * v); tone(out, 0, 3730, .6, .03 * v); return tone(out, 0, 5595, .25, .012 * v);      // the bell on the shop counter
    case 'clink': tone(out, 0, 2350, .22, .07 * v); return tone(out, 0, 3720, .14, .04 * v);
    case 'fork': return tone(out, 0, 3100 + Math.random() * 900, .09, .022 * v);
    case 'latch': burst(out, 0, .03, 'bandpass', 1100, 3, .8 * v); return tone(out, .02, 170, .09, .16 * v);
    case 'door': tone(out, 0, 130, .12, .22 * v, 80); return burst(out, .02, .05, 'bandpass', 900, 2, .5 * v);
    case 'flush': tone(out, 0, 95, .14, .3 * v, 60); burst(out, .1, 1.1, 'bandpass', 1500, .6, 1.1 * v, 520, .12); return burst(out, .35, 1.9, 'lowpass', 620, .7, .7 * v, 190, .2);
    case 'tap': return burst(out, 0, 1.3, 'highpass', 2600, .5, .09 * v, 0, .15);
    case 'cough': for (const d of [0, .27]) { burst(out, d, .16, 'bandpass', 760, 1.1, .5 * v, 420, .1); tone(out, d, hz * .8, .1, .08 * v, hz * .55); } return;
    case 'rattle': for (let i = 0; i < 7; i++) burst(out, i * .11 + Math.random() * .07, .035, 'bandpass', 1300 + Math.random() * 1500, 6, .1 * v); return;
    case 'creak': { const n = 5 + Math.floor(Math.random() * 4), f = 150 + Math.random() * 60; let at = 0; for (let i = 0; i < n; i++) { tone(out, at, f * (1 + i * .03), .05, .05 * v, f * .8); burst(out, at, .03, 'bandpass', 620 + i * 25, 5, .16 * v); at += .045 + .02 * Math.sin(i / n * Math.PI) + Math.random() * .012; } return; }
    case 'tick': burst(out, 0, .014, 'bandpass', 1250, 3, .34 * v); return tone(out, 0, 240, .05, .06 * v, 170);
    case 'soft': tone(out, 0, 620, .11, .09 * v, 540); return tone(out, .012, 1240, .05, .02 * v);
    case 'bought': [523, 659, 784, 1047].forEach((f, i) => { tone(out, i * .085, f, .55, .1 * v); tone(out, i * .085, f * 4, .09, .014 * v); }); return;
    case 'roll': return burst(out, 0, .09, 'lowpass', 420, 1, .3 * v, 260, .4);
    case 'boing': return tone(out, 0, 210, .16, .16 * v, 340);
    case 'pop': tone(out, 0, 420, .07, .3 * v, 150); return burst(out, 0, .05, 'bandpass', 1500, 1, .7 * v, 700, .05);
    case 'crinkle': for (let i = 0; i < 5; i++) burst(out, Math.random() * .2, .025, 'highpass', 2600 + Math.random() * 2500, 1, .09 * v); return;
    case 'puff': return burst(out, 0, .5, 'bandpass', 900, .7, .3 * v, 500, .2);
    case 'tune': tone(out, 0, hz * 2, .5, .05 * v); return tone(out, 0, hz * 4, .3, .02 * v);
    default: return tone(out, 0, 190, .16, .12 * v);
  }
}
let pa = 0;
const PILOT = {who: 'man', f: .72, size: .94, seed: 4}, PA = ['hello everybody, this is your captain. we have a nice flight today, so sit back and enjoy your book.', 'good day, this is your captain speaking. the weather is good, the coffee is hot. have a nice flight.', 'hello from the cockpit. everything looks good up here, we wish you a calm flight.'];
function captain(sec, wait = 1.7) {                            // a few seconds of muffled speaker voice after the chime
  if (!sec || !littleOn() || ac.currentTime < pa) return; const t0 = wait;
  const hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), g = ac.createGain(), sh = ac.createWaveShaper(); hp.type = 'highpass'; hp.frequency.value = 480; lp.type = 'lowpass'; lp.frequency.value = 1900; sh.curve = Float32Array.from({length: 65}, (_, i) => Math.tanh((i / 32 - 1) * 3)); g.gain.value = .02 * talkLoud(); /* just over the engine, he comes on by himself */ sh.connect(hp).connect(lp).connect(g).connect(ac.destination);
  burst(sh, t0 - .15, sec + .4, 'bandpass', 1500, .6, .05, 0, .1); const s = ac.createBufferSource(); s.buffer = speech(PILOT, PA[Math.floor(Math.random() * PA.length)]); s.connect(sh); s.start(ac.currentTime + t0); pa = ac.currentTime + t0 + s.buffer.duration + 1;
}
for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, () => { const had = ac; wake(); if (!had) playSound(); else if ((stale || stuck) && e !== 'pointerdown') renew(); }, true);   // browsers only allow sound after a tap
