/* The little people talking. Worked out as numbers, no files: every letter group of a line becomes one short sound, so what you hear follows the words */
// f = pitch, size = mouth (small mouth = higher sound), pace = seconds per sound, air = breath, shake = [speed, how much], swing = how far the pitch moves, soft = how dark, end = where the pitch goes at the end of a line (falls far = sounds tired)
const WHO = {
  girl: {f: 415, size: 1.36, pace: .094, air: .05, swing: 1.25, soft: 1.25}, boy: {f: 335, size: 1.3, pace: .09, air: .03, swing: 1.1, soft: 1.05},
  woman: {f: 318, size: 1.24, pace: .099, air: .035, swing: 1.2, soft: 1.12, end: .95}, man: {f: 190, size: 1.12, pace: .1, air: .02, swing: 1.15, soft: 1, end: .94},
  granny: {f: 236, size: 1.13, pace: .142, air: .09, swing: .95, soft: 1.3, shake: [5.6, .03]}, grandpa: {f: 134, size: .99, pace: .152, air: .1, swing: .8, soft: 1.15, shake: [4.7, .035]}};
const babble = (() => {
  const SIN = Float32Array.from({length: 4097}, (_, i) => Math.sin(i / 4096 * 2 * Math.PI)), TURN = 4096 / (2 * Math.PI);      // a table instead of thousands of sines
  const VOWEL = {a: [760, 1250, 2500], e: [520, 1850, 2550], i: [330, 2250, 3000], o: [520, 900, 2450], u: [350, 1000, 2300], y: [330, 2250, 3000]}, WIDE = [90, 110, 170, 250, 300];
  // where the mouth starts, how loud it starts, how long the start takes, nose, breath
  const KIND = [['mn', {m: 1, t: .42, nose: 1}], ['bpvf', {m: 1, t: .2}], ['dtzscx', {m: 2, t: .22}], ['gkq', {m: 3, t: .22}], ['l', {m: 2, at: .6, t: .32}], ['wr', {m: 4, at: .5, t: .45}], ['j', {m: 5, at: .5, t: .4}], ['h', {m: 0, at: .25, t: .4, puff: 1}]], MOUTH = [, [260, 900, 2300], [280, 1750, 2700], [270, 2200, 2500], [330, 720, 2100], [280, 2300, 3000]];
  const split = text => (text.toLowerCase().replace(/[’']/g, '').match(/[a-z]+|[.,!?…]+/g) || []).flatMap(w => /[a-z]/.test(w) ? [(w.match(/[^aeiouy]*[aeiouy]+|[^aeiouy]+$/g) || [w]).filter((s, i) => /[aeiouy]/.test(s) || !i)] : [w[0]]);
  return (SR, who, text, {f = 1, size = 1, seed = 1, note = 0} = {}) => {
    const v = WHO[who], P = v.f * f, S = v.size * size; let r = seed * 7919 + 13; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 5; i++) rnd();
    // 1. the line as a row of sounds with a time and a pitch
    const words = split(text), all = [], N = words.filter(Array.isArray).flat().length; let t = .03, k = 0;
    words.forEach((w, i) => { if (!Array.isArray(w)) { t += w === ',' ? .1 : .2; return; } const end = words[i + 1], up = 1 + v.swing * (rnd() - .42) * .3; w.forEach((s, j) => { const last = j === w.length - 1 && (typeof end === 'string' || i === words.length - 1), ask = end === '?', wow = end === '!', c = s.match(/^[^aeiouy]/)?.[0], a = s.match(/[aeiouy]/)?.[0] || 'u', len = v.pace * (.9 + rnd() * .25) * (last ? 1.75 : 1);
      all.push({t, len, last, vow: VOWEL[a], k: c && KIND.find(q => q[0].includes(c))?.[1], p: note || P * up * (1.08 - .16 * k / N) * (1 + (rnd() - .5) * .09 * v.swing) * (wow ? 1.08 : 1), to: note ? 1 : last ? ask ? 1.34 : wow ? 1.1 : v.end || .84 : 1.03 }); t += len * .97; k++; }); t += v.pace * .28; });
    // 2. each sound: a row of overtones, made louder and quieter by the shape of the mouth
    const out = new Float32Array(Math.ceil((t + .12) * SR)), STEP = 48; let b0 = 0, b1 = 0;
    for (const s of all) { const n = Math.round(s.len * SR), i0 = Math.round(s.t * SR), H = Math.min(40, Math.floor(Math.min(SR * .45, 9000) / (s.p * 1.4))), amp = new Float32Array(H + 1), ph = Float32Array.from({length: H + 1}, (_, h) => h * h * .35), c = s.k, start = c?.m ? MOUTH[c.m] : s.vow, on = (c?.at ?? .3) * .35; let w = 0;
      for (let i = 0; i < n; i += STEP) { const u = i / n, T = c ? Math.min(1, u / c.t) : 1, g = T * T * (3 - 2 * T), wob = v.shake ? Math.sin(2 * Math.PI * v.shake[0] * (s.t + i / SR)) * v.shake[1] : 0, hz = s.p * (1 + (note ? 0 : .05) * v.swing * Math.sin(Math.PI * Math.min(1, u * 1.2)) + (s.to - 1) * u * u + wob);
        const F = [0, 1, 2].map(q => (start[q] + (s.vow[q] - start[q]) * g) * S); F[0] = Math.max(F[0], hz * 1.02); F.push(3600 * S, 4700 * S);
        const shut = c?.nose ? .42 + .58 * g : c ? c.at ?? .04 : 1, loud = (c ? shut + (1 - shut) * g : 1) * Math.min(1, u / (c ? .1 : .2)) * Math.min(1, (1 - u) / (s.last ? .55 : .3)) ** .8 * (1 + wob * 3), goal = new Float32Array(H + 1);
        for (let h = 1; h <= H; h++) { const x = h * hz; let a = h ** -(v.soft - .35); for (let q = 0; q < 5; q++) { const z = x / F[q], y = WIDE[q] * S * 1.25 / F[q]; a /= Math.sqrt((1 - z * z) ** 2 + (z * y) ** 2); } if (c?.nose) a *= g + (1 - g) * (h === 1 ? 1 : .18); goal[h] = Math.min(a, 7) * loud; }
        const m = Math.min(STEP, n - i), puff = v.air * loud * 1.6 + (c?.puff ? .5 * (1 - g) * Math.min(1, u / .08) : 0);
        for (let j = 0; j < m; j++) { const e = j / STEP; w += 2 * Math.PI * hz / SR; let y = 0; for (let h = 1; h <= H; h++) y += (amp[h] + (goal[h] - amp[h]) * e) * SIN[(h * w + ph[h]) * TURN & 4095]; const x = (rnd() * 2 - 1) * puff, k1 = 2 * Math.sin(Math.PI * Math.min(F[1], SR / 7) / SR), hi = x - b0 - .5 * b1; b1 += k1 * hi; b0 += k1 * b1; const at = i0 + i + j; if (at < out.length) out[at] += y + b1; }
        amp.set(goal); } }
    // 3. same loudness for everyone: by the loud parts, not by one peak
    let e = 1e-9, c = 0; for (const x of out) if (Math.abs(x) > .02) { e += x * x; c++; } const g = .16 / Math.sqrt(e / Math.max(1, c)); for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * g * 1.1); return out; };
})();

/* who sits there: heads from the cast in cabin.js. Everybody gets a slightly different pitch and mouth, so two girls don't sound the same */
const VOICE_OF = {bob: 'girl', pigtails: 'girl', bobble: 'girl', puffs: 'girl', cap: 'boy', spike: 'boy', long: 'woman', veil: 'woman', curls: 'woman', phones: 'woman', crew: 'woman', dad: 'man', nerd: 'man', granny: 'granny', grandpa: 'grandpa'};
const voiceOf = (head, k = 0) => ({who: VOICE_OF[head] || 'girl', f: [1, .92, 1.09, .96, 1.04][k % 5], size: [1, .96, 1.04, 1.02, .98][k % 5], seed: k + 1});
const CHAT = ['did you see that?', 'oh really', 'no way!', 'and then she said no', 'i like your book', 'how many beans do you have?', 'yeah me too', 'so sleepy today'], GIGGLE = {girl: 'hihihi!', boy: 'hehehe!', woman: 'hihihi!', man: 'hahaha!', granny: 'hehehe!', grandpa: 'hohoho!'};      // what they talk about with each other. You can't understand it anyway
