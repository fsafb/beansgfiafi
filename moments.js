/* Rare little funny moments, only on breaks: at most one per break, and no repeat until every one had its turn.
   K is what cabin.js lends out. Each moment returns a function that runs every frame until it returns true. */
function makeMoments(K) {
  const {T, V, piece, one, scene, guys, mats, sound, hidden} = K, {plane: planeMat, shiny, cloth} = mats, PI = Math.PI, k01 = v => Math.max(0, Math.min(1, v)), mix = (a, b, k) => a + (b - a) * k, pick = a => a[Math.floor(Math.random() * a.length)], ease = k => k * k * (3 - 2 * k);
  let now = 0, run = null, name = '', want = 0, at = Infinity, made = [], keep = [];           // keep: things that stay a while after the moment
  const add = (g, m, x = 0, y = 0, z = 0, parent = scene) => { const o = one(g, m, x, y, z, parent, true); made.push(o); return o; }, drop = o => { o.removeFromParent(); made = made.filter(q => q !== o); };
  const head = g => V(g.seat.position.x, 1.03 + (g.walk ? .3 : 0), g.seat.position.z), free = g => g !== K.me() && !g.peer && !g.you && !g.walk && !g.reach && !g.mealAt && !g.play && !g.sleepy && g.act !== 'shoulder' && g.p.lod === 'near';
  const seen = p => { const q = p.clone().project(K.cam), w = $('stage').clientWidth, h = $('stage').clientHeight, x = (q.x + 1) / 2 * w, y = (1 - q.y) / 2 * h, c = document.querySelector('.deck').getBoundingClientRect(); return q.z < 1 && x > w * .06 && x < w * .94 && y > h * .1 && y < h * .86 && !(x > c.left - 25 && x < c.right && y > c.top - 45 && y < c.bottom); };      // in the picture and not behind the timer card
  const near = p => (a, b) => head(a).distanceTo(p) - head(b).distanceTo(p), around = (p, r) => guys.filter(g => free(g) && head(g).distanceTo(p) < r).sort(near(p));
  const look = (list, p, sec = .4, happy) => { for (const g of list) g.watch = {p, till: now + sec, happy}; };
  const PLAIN = ['cap', 'bobble', 'veil', 'phones'], hatG = [['#ffcf59', '#f07f6e'], ['#62c3b0', '#fff4dc'], ['#8c9cec', '#ffcf59']].map(([hat, stripe]) => () => piece('partyhat', 'near', {hat, stripe}));
  const arms = (L, R, Ly = 0, Ry = 0) => [0, 0, 0, L, R, Ly, Ry, false, 'mouth', 0];

  const KINDS = {
    /* a bean with a face rolls down the aisle */
    bean() {
      const v = K.view(); if (v === 'me' || v === 'window' || !K.aisleFree()) return null; const z0 = v === 'back' ? -9.6 : v === 'buddy' ? .4 : .9, m = add(piece('bigbean'), shiny, .05, .08, z0), t0 = now; m.scale.setScalar(1.25); let z = z0, hop = 0, vy = 0, y = 0;
      return dt => { const t = now - t0, sp = 1.05 * (1 - .25 * Math.sin(t * .9)); z -= sp * dt; m.rotation.x -= sp * dt / .08; m.rotation.z = Math.sin(t * 2.1) * .16; m.position.set(Math.sin(t * 1.35) * .17, .08 + y, z); vy -= 5 * dt; y = Math.max(0, y + vy * dt); if (!y) { if (now > hop) { hop = now + 1.3 + Math.random(); vy = .75; sound('boing', .5, m.position.clone()); } else vy = 0; }
        look(guys.filter(g => free(g) && (g.col === 2 || g.col === 3) && Math.abs(g.z - z - .3) < 1.5), m.position, .5, true); if (Math.random() < dt * 7) sound('roll', .4, m.position.clone()); return z < -15.6 || t > 22; };
    },
    /* a bag of peanuts that won't open. Until it does */
    peanuts() {
      const g = pick(around(K.eye, 4.2).filter(g => seen(head(g))).slice(0, 3)); if (!g) return null; const bag = add(piece('snack'), shiny, 0, .72, .34, g.seat), nutG = piece('peanut'), t0 = now, nuts = [], by = around(head(g), 1.5).filter(q => q !== g); let popped = 0;
      return dt => { const t = now - t0;
        if (t < 3.6) { const pull = t > 1 ? Math.sin(t * 17) * .09 * k01((t - 1) / 2) : 0; g.play = [.16, 0, pull * .5, -.62 + pull, -.62 - pull, -.12 - pull, -.12 - pull, false, 'mouth', -.02]; bag.position.set(pull * .1, .75, .33); bag.scale.x = 1 + pull * .7; bag.rotation.z = pull * .6; if (Math.random() < dt * 5) sound('crinkle', .6, head(g)); if (t > 2) look(by.slice(0, 3), head(g)); return false; }
        if (!popped) { popped = 1; sound('pop', 1, head(g)); drop(bag); const flat = add(piece('snack'), shiny, 0, .73, .33, g.seat); flat.scale.set(1.1, .55, .5); flat.rotation.x = -.7; keep.push([flat, now + 14]); for (let i = 0; i < 22; i++) { const n = add(nutG, planeMat); n.scale.setScalar(1.5); n.position.copy(head(g)).add(V((Math.random() - .5) * .1, -.18, .34)); n.v = V((Math.random() - .5) * 1.7, 1.5 + Math.random() * 1.5, (Math.random() - .3) * 1.5); n.w = Math.random() * 9 - 4; n.rotation.set(Math.random() * 6, Math.random() * 6, 0); nuts.push(n); } }
        for (const n of nuts) { if (n.rest) continue; n.v.y -= 3.1 * dt; n.position.addScaledVector(n.v, dt); n.rotation.x += n.w * dt; n.rotation.z += n.w * dt * .7; if (n.position.y > 2.05) { n.position.y = 2.05; n.v.y = -.2; }
          const on = [g, ...by].find(q => n.v.y < 0 && Math.hypot(n.position.x - q.x, n.position.z - q.z) < .13 && Math.abs(n.position.y - 1.24) < .05); if (on && Math.random() < .6) { n.rest = true; n.position.y = 1.225; } else if (n.position.y < .02) { n.position.y = .016; n.rest = true; } }
        g.play = t < 6 ? [-.05, 0, 0, -.35, -.35, 0, 0, false, 'yawn', .06] : null; look(by, head(g), .4, true); return t > 8; };
    },
    /* the attendant brings somebody a birthday cake */
    birthday() {
      if (!K.crewFree()) return null; const g = around(K.eye, K.view() === 'me' ? 7 : 4.3).filter(g => (g.col === 2 || g.col === 3) && !PLAIN.includes(g.head) && seen(head(g)))[0]; if (!g) return null;
      const pals = around(head(g), 1.35).filter(q => q !== g && !PLAIN.includes(q.head)).slice(0, 3), cake = new T.Group(), fire = one(piece('flame'), K.glow('#ffd98a'), 0, .141, 0, cake), light = K.flare('#ffb45a', 0, .165, 0, .34, cake); one(piece('cake'), shiny, 0, 0, 0, cake, true); made.push(cake); K.crewBody.add(cake); cake.scale.setScalar(.92);
      const hats = [], t0 = now; let step = 0, t1 = 0, note = 0; K.sendCrew(g);
      return dt => { fire.scale.setScalar(1 + Math.sin(now * 17) * .08 + Math.sin(now * 29) * .06); light.material.opacity = .75 + Math.sin(now * 13) * .12;
        if (step === 0) { cake.position.copy(K.crewHands()).add(V(0, .0, .03)); look([g, ...pals], K.crewAt(), .3); if (K.crewHere()) { step = 1; t1 = now; [g, ...pals].forEach((q, i) => { const h = add(hatG[i % 3](), planeMat, 0, 0, 0, q.p.head); const hair = q.p.sets.near.head.geometry; hair.computeBoundingBox(); h.scale.setScalar(1.15 / .185); h.position.set(.12, hair.boundingBox.max.y - .1, -.02); h.rotation.z = -.13; hats.push(h); }); sound('pop', .3, head(g)); } return now - t0 > 60; }
        const t = now - t1, all = [g, ...pals];
        if (t < 1.1) return false; if (step === 1) { step = 2; g.party = true; g.seat.add(cake); cake.position.set(0, .686, .41); note = 0; }
        if (t < 7.2) { const TUNE = [392, 440, 494, 587, 494, 523, 659, 587]; if (t > 1.6 + note * .62 && note < 8) { sound('tune', .8, head(g), TUNE[note]); for (const q of all.slice(0, 3)) { const n = TUNE[note], base = WHO[q.voice.who].f; K.say(q.voice, 'la', .16, head(q), n * 2 ** Math.round(Math.log2(base / n))); } note++; } for (const q of pals) { const c = Math.sin(now * 10.1) * .12; q.play = [.05 + Math.sin(now * 5) * .04, Math.sign(g.x - q.x || .1) * .6, Math.sin(now * 5) * .06, -.72, -.72, -.2 + c, -.2 + c, false, Math.sin(now * 15) > 0 ? 'talk' : 'happy', .03]; } g.play = [.12 + Math.sin(now * 5) * .03, Math.sin(now * 2.5) * .15, Math.sin(now * 5) * .06, 0, 0, 0, 0, false, 'happy', .03]; K.crewSings(true); return false; }
        if (t < 8.6) { g.play = [t < 7.9 ? -.12 : .3, 0, 0, 0, 0, 0, 0, t > 7.9, 'talk', .03]; if (t > 8 && step === 2) { step = 3; fire.visible = light.visible = false; sound('puff', .8, head(g)); } return false; }
        if (step === 3) { step = 4; K.crewSings(false); K.crewDone(); for (const q of all) { q.play = null; q.hop = now; } { const q = pals[0] || g; K.say(q.voice, K.laugh(q), .2, head(q)); } keep.push([cake, now + 40, () => { g.party = false; }]); hats.forEach((h, i) => keep.push([h, now + 45 + i * 2])); } return t > 10; };
    },
    /* a paper plane sails over the rows and lands in somebody's hair */
    dart() {
      const v = K.view(), b = pick(around(K.eye, 4.4).filter(g => seen(head(g)) && !PLAIN.includes(g.head)).slice(0, 3)); if (!b) return null; const B = head(b).add(V(.02, .2, .02)), dir = Math.sign(B.z - K.eye.z) || -1, A = V(-Math.sign(B.x) * (.5 + Math.random() * .8), 1.3, B.z + dir * 4.6), turn = V((A.x + B.x) / 2 - Math.sign(B.x) * .3, 2.15, mix(A.z, B.z, .5)), m = add(piece('dart'), planeMat), t0 = now; m.scale.setScalar(1.35); const p = V(0, 0, 0), q = V(0, 0, 0), SEC = 5.2; sound('puff', .3, A); let landed = 0;
      const path = (k, o) => { const a = 1 - k; return o.set(a * a * A.x + 2 * a * k * turn.x + k * k * B.x, a * a * A.y + 2 * a * k * turn.y + k * k * B.y + Math.sin(k * 11) * .05 * a, a * a * A.z + 2 * a * k * turn.z + k * k * B.z); };
      return () => { const k = k01((now - t0) / SEC); if (k < 1) { path(k, p); path(Math.min(1, k + .02), q); m.position.copy(p); m.lookAt(q); m.rotateZ(Math.sin(now * 2.3) * .3 * (1 - k)); look(guys.filter(g => free(g) && Math.abs(g.z - p.z) < 1.4), m.position, .4, true); return false; }
        if (!landed) { landed = now; b.p.head.attach(m); sound('crinkle', .4, B); b.play = [-.2, 0, 0, 0, 0, 0, 0, false, 'mouth', .07]; look(around(B, 1.3).filter(g => g !== b), B, 3, true); } if (now - landed > 2 && b.play) { b.play = null; b.hop = now; keep.push([m, now + 16]); } return now - landed > 3; };
    },
    /* a balloon got away and strolls along the ceiling */
    balloon() {
      const g = pick(around(K.eye, 5).filter(g => seen(head(g))).slice(0, 4)); if (!g) return null; const m = add(piece('balloon'), shiny, g.x, 1.0, g.z + .3), t0 = now, dir = K.view() === 'me' ? 1 : -1, x1 = Math.sign(g.x) * .55; g.play = null;
      return dt => { const t = now - t0, up = ease(k01(t / 3.5)); m.position.y = mix(1.0, 1.98, up) + Math.sin(t * 1.1) * .02; m.position.x = mix(g.x, x1, up) + Math.sin(t * .5) * .14; if (t > 3) m.position.z += dir * .14 * dt * k01((t - 3) / 3); m.rotation.set(Math.sin(t * .9) * .06, t * .2, Math.sin(t * .7) * .07);
        if (t < 2.5) g.play = [-.15, 0, 0, 0, -2.2 * k01((t - .5) / .6), 0, .1, false, 'yawn', .06]; else if (g.play) g.play = null; if (t < 9) look(guys.filter(q => free(q) && Math.hypot(q.x - m.position.x, q.z - m.position.z) < 1.4), m.position, .4, t > 3); if (t > 40) m.scale.setScalar(k01(1 - (t - 40) / 1.2)); return t > 41.4; };
    },
    /* back from the toilet with something stuck to the shoe */
    paper() {
      const w = guys.find(g => g.walk && (g.walk.at === 'back' || g.walk.at === 'out') && g.seat.visible && Math.abs(g.seat.position.z - g.z) > 1.4 && g.seat.position.distanceTo(K.eye) < 10.5); if (!w) return null; const n = 16, len = 1.5, geo = new T.PlaneGeometry(.085, len, 1, n); geo.rotateX(-PI / 2); const m = add(geo, K.paper), trail = Array.from({length: n + 1}, () => w.seat.position.clone()), P = geo.attributes.position; m.frustumCulled = false; let done = 0;
      return () => { const a = w.seat.position; if (w.walk && !done) { trail[0].copy(a).x += .05; for (let i = 1; i <= n; i++) { const d = trail[i].distanceTo(trail[i - 1]), L = len / n; if (d > L) trail[i].lerp(trail[i - 1], 1 - L / d); } } else if (!done) { done = now; keep.push([m, now + 25]); }
        for (let i = 0; i <= n; i++) { const p = trail[i], q = trail[Math.max(0, i - 1)], r = trail[Math.min(n, i + 1)], dx = q.x - r.x, dz = q.z - r.z, l = Math.hypot(dx, dz) || 1, y = .014 + (done ? 0 : Math.abs(Math.sin(now * 6 - i * .7)) * .018 * (i / n)), sx = -dz / l * .043, sz = dx / l * .043; P.setXYZ(i * 2, p.x - sx, y, p.z - sz); P.setXYZ(i * 2 + 1, p.x + sx, y, p.z + sz); } P.needsUpdate = true;
        look(guys.filter(g => free(g) && (g.col === 2 || g.col === 3) && Math.abs(g.z - a.z) < 1.3), trail[8], .5, true); return done && now - done > 1; };
    },
    /* a sleeper blows a bubble */
    bubble() {
      const g = guys.filter(g => g !== K.me() && !g.peer && g.act === 'nap' && !g.walk && g.p.lod === 'near' && !g.p.extra.mask?.visible && seen(head(g))).sort(near(K.eye))[0]; if (!g) return null; const m = one(new T.SphereGeometry(1, 28, 20), K.soap, 0, 0, 0, g.p.head), t0 = now; made.push(m);
      return () => { const t = now - t0, r = .04 + .36 * (.5 - .5 * Math.cos(t * PI / 2)) * (.45 + t / 14 * .55); if (t < 14 && g.act === 'nap') { g.next = now + 5; m.scale.setScalar(r); m.position.set(.1, -.16, 1.0 + r * .9); return false; }
        if (m.visible) { m.visible = false; sound('pop', .7, head(g)); g.act = 'glance'; g.glance = [0, -.12]; g.sleepy = false; g.next = now + 6; g.play = [-.16, 0, 0, 0, 0, 0, 0, false, 'yawn', .08]; } if (t > 15.8) { g.play = null; return true; } return false; };
    },
  };
  const end = () => { for (const o of made) if (!keep.some(k => k[0] === o)) o.removeFromParent(); made = []; for (const g of guys) g.play = null; run = null; name = ''; K.crewSings(false); };
  const start = id => { const f = KINDS[id](); if (f) { run = f; name = id; at = now; } return !!f; };
  return {
    kinds: Object.keys(KINDS), name: () => name, start, blocks: () => name === 'bean' || name === 'birthday' || now < want,      // keeps the aisle free
    plan(sec) { at = sec > 100 && Math.random() < .62 ? now + sec * (.2 + Math.random() * .4) : Infinity; },
    stop() { if (run) { end(); for (const g of guys) g.party = false; } if (name === '' && keep.length) for (const k of keep) k[1] = Math.min(k[1], now + Math.random() * 3); at = Infinity; want = 0; },
    step(dt, t, on, left) {
      now = t; keep = keep.filter(([o, till, then]) => now < till || (o.removeFromParent(), then?.(), false)); if (run) { if (run(dt)) end(); return; }
      if (!on || now < at || left < 45) return; if (!S.bag?.length) S.bag = Object.keys(KINDS).sort(() => Math.random() - .5); const id = S.bag.find(k => { if (!KINDS[k]) return false; if (start(k)) return true; if ((k === 'bean' && !['me', 'window'].includes(K.view()) || k === 'birthday') && want > -1 && left > 90) { if (!want) want = now + 45; if (now < want) { K.holdCart(); return true; } want = -1; } return false; }); if (id && !run) { at = now + 1; return; } if (id) { S.bag = S.bag.filter(k => k !== id); save(); at = Infinity; } else at = now + 2.5;
    },
  };
}
