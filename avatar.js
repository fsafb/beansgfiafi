/* phones and tablets get their own mode: simpler models, lighter effects. An iPad says it is a Mac, but a Mac has no touch screen */
const PHONE = /iPhone|iPad|iPod|Android/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
/* Your own character: which shapes and colours belong to a look like "b100" and the things that are worn. Used by the cabin, the small pictures and the shop */
const AVATAR = (() => {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join(''), mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => v + (q[i] - v) * k)); }, dim = (a, k) => hex(rgb(a).map(v => v * k));
  const split = slots => slots.map(s => s.split('_')), heads = {}, slims = new WeakMap();
  return {
    /* one colour per slot. brow: only the eyebrows, which keep the colour of hair when a headscarf is worn */
    colours(look, brow, slots = YOU.slots) { return split(slots).map(([n, h]) => n === 'hair' ? brow && look.style === 'scarf' ? '#4a3226' : look.hair : n === 'skin' ? look.skin : /^cheek/.test(n) ? mix(look.skin, '#f0605a', .045 * (+n.slice(5) + 1)) : h === '7fb8e8' ? look.tee[0] : h === '76abd7' ? look.tee[1] : n === 'lip' ? mix(dim(look.skin, .42), '#7a2f2c', .5) : '#' + h); },
    kinds: () => split(YOU.slots).map(([n]) => /^cheek/.test(n) ? 'skin' : n),
    /* the same head, with the soft shade of that hairstyle on it. Without hair (under a hood) there is no shade */
    head: (style, hair = true) => heads[hair ? style : 'bald'] ||= {...YOU.parts.skin, a: hair ? YOU.shade[style] : btoa('\xff'.repeat(atob(YOU.shade[style]).length))},
    /* girls: the same shapes, a little slimmer from the cheeks down to the chin (8% at the chin, nothing above the eyes). The head and what lies on the skin go through this, so nothing floats */
    slim(d) { let o = slims.get(d); if (!o) { const p = new Int16Array(Uint8Array.from(atob(d.p), c => c.charCodeAt(0)).buffer), top = .1 * d.s, u = new Uint8Array(p.buffer); let t = ''; for (let i = 0; i < p.length; i += 3) if (p[i + 1] < top) p[i] = Math.round(p[i] * (1 - .08 * Math.min(1, (top - p[i + 1]) / (.9 * d.s)) ** 1.15)); for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192)); slims.set(d, o = {...d, p: btoa(t)}); } return o; },
    onSkin: id => ['eyes', 'face', 'ear'].includes(ITEMS[id]?.[3]),
    /* cut under a hat, null under a hood or helmet that goes all the way round */
    hair(look, wear) { const it = YOU.items[wear.suit] || YOU.items[wear.head]; return it?.hide ? null : YOU.parts[(it?.cut && look.style !== 'scarf' ? 'cut_' : 'hair_') + look.style] || YOU.parts.hair_short; },      // short until the right one is loaded
    /* a hairstyle from the shop takes the place of the free one, once its file is here. Under a headscarf the hair has no colour of its own, so it gets the hair colour with that number */
    look(who, wear) { const l = lookOf(who), gold = YOU.items[wear.suit]?.gild, cut = wear.hairdo; if (cut && HAIRDOS[cut] === (l.girl ? 'g' : 'b') && YOU.parts['hair_' + cut]) { if (l.style === 'scarf') l.hair = HAIRS[who[3]]; l.style = cut; } return gold ? {...l, skin: gold} : l; },
    /* what can be seen: a costume hides everything it takes the place of */
    seen: wear => Object.entries(wear).filter(([at]) => !wear.suit || !YOU.items[wear.suit] || !UNDER.includes(at)).map(([, id]) => id),
    /* body, arms, legs and shoes: from the costume, from the clothes or the standard ones. id is null for shapes in the colours of YOU.slots */
    body(wear, sit) {
      const pose = sit ? 'sit' : 'up', own = sit ? YOU.parts : SHOP.you.parts, on = {trunk: 'top', armL: 'top', armR: 'top', legs: 'legs', shoes: 'feet', onL: 'hands', onR: 'hands'}, old = own['trunk_' + wear.top] ? wear.top : 'tee', out = [];
      for (const [part, spot] of Object.entries(on)) {
        const id = [wear.suit, wear[spot]].find(i => YOU.items[i]?.[pose]?.[part]), it = YOU.items[id];
        if (it) { out.push({part, id, d: it[pose][part]}); if (part === 'onL' && it.clock) for (const k of ['hour', 'min']) out.push({part: k, id, d: it[pose][k], clock: it.clock[pose]}); }
        else if (!/^on/.test(part)) { const k = spot === 'top' ? `${part}_${old}` : part === 'legs' && !wear.suit && YOU.items[wear.top]?.bare ? 'bare' : part; out.push({part, id: null, d: own[k], key: k}); } }
      return out; },
    /* the angle of a hand on the watch, from the real time */
    hand: k => { const n = new Date(), m = n.getMinutes() + n.getSeconds() / 60; return -Math.PI * 2 * (k === 'min' ? m / 60 : (n.getHours() % 12 + m / 60) / 12); },
    /* the study medal has your own hours on it */
    medal(T, it, hours) { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 128; c.height = 64; x.font = `800 ${hours > 999 ? 40 : 50}px "Baloo 2","Nunito",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#8a5a14'; x.fillText(hours + ' h', 64, 36); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; const m = new T.Mesh(new T.PlaneGeometry(it.text.w, it.text.w / 2), new T.MeshStandardMaterial({map: t, transparent: true, roughness: .9, depthWrite: false})); m.position.set(...it.text.at); m.rotation.x = -.08; return m; },
    PHONES: ['phones', 'catphones', 'bluephones', 'goldphones', 'diamondphones'],
    onHead: id => ['head', 'eyes', 'face', 'ear', 'suit'].includes(ITEMS[id][3])};
})();

/* Every thing to wear has its own file and is only loaded when somebody wears it or looks at it. need() is true if all of them are here, otherwise it calls back when they are */
const scripts = {}, load = src => scripts[src] ||= new Promise((yes, no) => { const s = document.createElement('script'); s.src = src; s.onload = yes; s.onerror = () => { delete scripts[src]; no(new Error(src)); }; document.head.append(s); });
const missing = ids => ids.filter(i => i && (/^hair_/.test(i) ? !YOU.parts[i] : has(ITEMS, i)) && !YOU.parts['trunk_' + i] && !YOU.items[i]), hairOf = who => 'hair_' + lookOf(who).style;
const need = (ids, then) => { const l = missing(ids); if (!l.length) return true; Promise.allSettled(l.map(i => load(`things/${i}.js`))).then(() => { if (missing(l).length < l.length) then(); }); return false; };
