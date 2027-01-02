/* The 3D plane: shell, passengers, crew, light, camera. Models come from guys.js and plane.js (made in Blender). */
const cabin = {setView() {}, takeOff() {}, call: ''};      // functions are replaced when WebGL starts; call = '' | 'coming' | 'here'
function buildCabin() {
  const T = THREE, canvas = $('cabin'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  T.ColorManagement.legacyMode = false; { const c = T.ShaderChunk, a = 'RE_Direct( directLight, geometry, material, reflectedLight );'; if (!c.lights_fragment_begin.includes('visible ) RE')) c.lights_fragment_begin = c.lights_fragment_begin.replaceAll(a, 'if ( directLight.visible ) ' + a); }      // lamps that don't reach a pixel, or are off, are not worked out there
  /* The light strips are two pairs of long lines, one above the lockers and one where the wall meets them. Every lit material adds their light by itself: close to a strip bright, then quickly fading. No extra lamp is needed for that */
  const LINES = [1.0, 2.335, 2.06, 1.742], glowC = {x: 0, y: 0, z: 0}, glowK = {x: 1, y: 1}, screenC = {x: 0, y: 0, z: 0}, screens = new Float32Array(84).fill(1);      // where they run (left and right are the same), their colour, and how strong each pair is
  { const c = T.ShaderChunk, u = {stripC: {value: glowC}, stripK: {value: glowK}, screenC: {value: screenC}, screens: {value: screens}}; for (const k of ['standard', 'physical']) Object.assign(T.ShaderLib[k].uniforms, u);
    if (!c.lights_fragment_end.includes('BEAN_STRIP')) { c.lights_pars_begin += `
      #ifdef BEAN_STRIP
        uniform vec3 stripC, screenC; uniform vec2 stripK; uniform vec4 screens[21];
        float strip(vec3 p, vec3 n, vec2 q) { vec2 d = q - vec2(abs(p.x), p.y); float l = length(d) + .012; vec2 m = vec2(p.x < 0. ? -n.x : n.x, n.y); return max(0., dot(m, d) / l * .82 + .18) * .1 / (l + l * l * 2.6); }
      #endif`; c.lights_fragment_end += `
      #ifdef BEAN_STRIP
        { vec3 p = (vec4(geometry.position - viewMatrix[3].xyz, 0.) * viewMatrix).xyz, n = inverseTransformDirection(geometry.normal, viewMatrix); float low = 1. - smoothstep(1.7, 1.78, p.y), side = smoothstep(1.35, 1.75, abs(p.x));
          reflectedLight.indirectDiffuse += material.diffuseColor * stripC * (strip(p, n, vec2(${LINES[0].toFixed(3)}, ${LINES[1].toFixed(3)})) * stripK.x * (1. - low * side) + strip(p, n, vec2(${LINES[2].toFixed(3)}, ${LINES[3].toFixed(3)})) * stripK.y * low * smoothstep(.9, 1.7, abs(p.x)));
          #if __VERSION__ >= 300
          if (screenC.x + screenC.y + screenC.z > .001 && p.y < 1.75) {      // every screen lights up what is right in front of it
            float a = abs(p.x), k = a < .96 ? 0. : a < 1.52 ? 1. : 2., r = floor((-1.7195 - p.z) / .95); if (r > -.5 && r < 13.5) { int i = int(r * 6. + (p.x < 0. ? 2. - k : 3. + k)); vec3 d = vec3((p.x < 0. ? -1. : 1.) * (.68 + .56 * k), .8715, -1.7195 - r * .95) - p; float l2 = dot(d, d), l = sqrt(l2), v = screens[i >> 2][i & 3], lamp = floor(v * .5);
              if (lamp > .5) { vec3 e = d + vec3(-.03, -.07, -.066); float m = dot(e, e), side = max(0., 1. - e.x * e.x * 12.5); reflectedLight.indirectDiffuse += material.diffuseColor * vec3(1., .52, .2) * lamp * .0054 * side * side * max(0., dot(n, e) / sqrt(m) * .7 + .3) / (m + .02); }      // the little lamp on the table in front of them
              reflectedLight.indirectDiffuse += material.diffuseColor * screenC * (v - lamp * 2.) * max(0., d.z / l) * max(0., dot(n, d) / l * .85 + .15) / (l2 + .035); } }
          #endif
        }
      #endif`; } }
  const SMALL = PHONE ? 2 : 1;                    // shadow pictures of half the size on phones, the soft edges stay as wide
  const lineLit = m => { m.defines.BEAN_STRIP = ''; return m; };
  const able = typeof makePost === 'function' && !!document.createElement('canvas').getContext('webgl2')?.getExtension('EXT_color_buffer_float');      // can this computer add frames up? Then the page smooths edges by itself
  const renderer = new T.WebGLRenderer({canvas, antialias: !able, powerPreference: 'high-performance'});
  renderer.outputEncoding = T.sRGBEncoding; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const scene = new T.Scene(); scene.background = new T.Color(); scene.fog = new T.Fog(0, 9, 32);
  const cam = new T.PerspectiveCamera(50, 1, .05, 90);
  const GAP = .95, ROW0 = -1.3, ROWS = 14, COLS = [-1.8, -1.24, -.68, .68, 1.24, 1.8], SH = .42, MYROW = 5, PI = Math.PI, rowZ = r => ROW0 - r * GAP;
  const I0 = -4, I1 = 16, mods = []; for (let i = I0; i <= I1; i++) mods.push({i, z: rowZ(i) - .1});
  const FRONT = mods[0].z + GAP / 2 + .01, END = mods[mods.length - 1].z - GAP / 2 - .01, LEN = FRONT - END, MID = (FRONT + END) / 2, LAVF = 1.55, LAVB = -14.35, EXITS = [-2, 16], NOWIN = [...EXITS, -3];      // at -3 the toilet wall stands in the middle, so there is no window
  const C = h => new T.Color(h), V = (x, y, z) => new T.Vector3(x, y, z), clampTo = (v, m) => Math.max(-m, Math.min(m, v)), mixTo = (a, b, k) => a + (b - a) * k, k01 = v => Math.max(0, Math.min(1, v));
  const rand = seed => { let r = seed; return () => (r = r * 16807 % 2147483647) / 2147483647; };
  let clock = 0, mode = lightMode(), asleepNow = bedtime(), wear = 0;     // wear: 0 fresh .. 1 after three hours

  /* soft reflections: a tiny room with two light strips, blurred */
  const pmrem = new T.PMREMGenerator(renderer); let soften;
  { const s = new T.Scene(), b = new T.BoxGeometry(); const add = (c, x, y, z, a, d, e) => { const m = new T.Mesh(b, new T.MeshBasicMaterial({color: c, side: T.DoubleSide})); m.position.set(x, y, z); m.scale.set(a, d, e); s.add(m); };
    add('#8d95aa', 0, 0, 0, 10, 6, 10); add('#ffffff', 0, 2.7, 0, 3, .1, 9); add('#ffffff', -4.8, 1, 0, .1, 1.5, 7); add('#4a5064', 0, -2.8, 0, 9, .1, 9);
    soften = () => { scene.environment = pmrem.fromScene(s, .04).texture; }; soften(); }

  /* ---- models from Blender ---- */
  const bytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer, shapes = new Map(), PATTERN = {fabric: 1, fabric2: .8, blanket: -1};
  function shape(d) {
    if (!shapes.has(d)) {
      const p = new Int16Array(bytes(d.p)), pos = new Float32Array(p.length); const nor = new Int8Array(bytes(d.n)); for (let i = 0; i < p.length; i++) pos[i] = p[i] / d.s; for (let i = 0; i < nor.length; i += 3) if (!nor[i] && !nor[i + 1] && !nor[i + 2]) nor[i + 1] = 127;
      shapes.set(d, {pos: new T.BufferAttribute(pos, 3), nor: new T.BufferAttribute(nor, 3, true), idx: new T.BufferAttribute(new Uint16Array(bytes(PHONE && d.q || d.i)), 1), slot: new Uint8Array(bytes(d.c)), ao: new Uint8Array(bytes(d.a)), less: d.j || PHONE && d.k ? new Uint16Array(bytes(d.j || d.k)) : undefined});      // less: fewer triangles over the same points, for people further away. q and k are only for phones, see tools/thin.mjs
    }
    return shapes.get(d);
  }
  function geo(d, pal, pat) {                     // colours times baked shade; pat marks the parts that carry the bean pattern
    const s = shape(d), n = s.slot.length, col = new Float32Array(n * 3), g = new T.BufferGeometry();
    for (let i = 0; i < n; i++) { const a = .22 + .78 * s.ao[i] / 255, c = pal[s.slot[i]]; col[i * 3] = c.r * a; col[i * 3 + 1] = c.g * a; col[i * 3 + 2] = c.b * a; }
    g.setAttribute('position', s.pos); g.setAttribute('normal', s.nor); g.setIndex(s.idx); g.less = s.less && new T.BufferAttribute(s.less, 1); g.setAttribute('color', new T.BufferAttribute(col, 3));
    if (pat) g.setAttribute('pat', new T.BufferAttribute(Float32Array.from(s.slot, k => pat[k] || 0), 1)); return g;
  }
  function mirror(g) {                            // left-hand copy of a right-hand part
    const m = g.clone(), p = m.attributes.position.array, n = Float32Array.from(m.attributes.normal.array, v => v / 127); m.less = g.less?.clone();
    for (let k = 0; k < p.length; k += 3) { p[k] *= -1; n[k] *= -1; } for (const {array: i} of [m.index, m.less].filter(Boolean)) for (let k = 0; k < i.length; k += 3) { const a = i[k]; i[k] = i[k + 1]; i[k + 1] = a; }
    m.setAttribute('normal', new T.BufferAttribute(n, 3)); return m;
  }
  const names = slots => slots.map(s => s.split('_')[0]), palette = slots => slots.map(s => C('#' + s.split('_')[1]));
  const piece = (name, lod = 'near', swap = {}) => { const s = PLANE[name].slots, n = names(s); return geo(PLANE[name].parts[lod], palette(s).map((c, i) => swap[n[i]] ? C(swap[n[i]]) : c), n.some(q => PATTERN[q]) && n.map(q => PATTERN[q] || 0)); };

  /* materials */
  const beanPath = (x, cx, cy, s, a) => { x.save(); x.translate(cx, cy); x.rotate(a); x.scale(s, s); x.beginPath(); x.moveTo(-.1, -1); x.bezierCurveTo(.75, -1.1, .95, .95, -.05, 1); x.bezierCurveTo(-.75, 1, -.72, .45, -.38, .12); x.bezierCurveTo(-.2, -.08, -.75, -.3, -.7, -.62); x.bezierCurveTo(-.65, -.95, -.35, -1, -.1, -1); x.restore(); };
  const board = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.redraw = () => { draw(c.getContext('2d'), w, h); t.needsUpdate = true; }; t.redraw(); return t; };
  /* the beans on seats and blankets. Every bean has its own fixed place (worked out by tools/beans.mjs), so it is always whole and goes around soft edges. A small grid says which bean is closest to a spot; the green part of the picture is fine fluff */
  const beanTex = board(128, 128, x => { x.fillStyle = '#000'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#f00'; beanPath(x, 64, 64, 44, 0); x.fill(); }), fluffTex = board(128, 128, x => { const r = rand(5); x.fillStyle = '#808080'; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 2600; i++) { const a = r() * 128, b = r() * 128, q = r() * PI, l = 2 + r() * 4; x.strokeStyle = r() > .5 ? 'rgba(255,255,255,.3)' : 'rgba(0,0,0,.3)'; for (const [u, v] of [[0, 0], [-128, 0], [128, 0], [0, -128], [0, 128]]) { x.beginPath(); x.moveTo(a + u, b + v); x.lineTo(a + u + Math.cos(q) * l, b + v + Math.sin(q) * l); x.stroke(); } } }); fluffTex.wrapS = fluffTex.wrapT = T.RepeatWrapping; fluffTex.encoding = T.LinearEncoding;
  const BEANS = PLANE._beans, grid = {lo: [-.35, -.61, -.46], n: [35, 87, 41], cell: .02}, beanAt = {}; { const [nx, ny, nz] = grid.n, w = nx * nz, near = new Uint8Array(w * ny * 2 * 4), all = [...BEANS.seat, ...BEANS.blanket], rows = new Float32Array(all.length * 12), best = new Float32Array(w * ny * 2).fill(9);
    all.forEach((b, i) => { for (let k = 0; k < 9; k++) rows[i * 12 + Math.floor(k / 3) * 4 + k % 3] = b[k]; const second = i >= BEANS.seat.length ? ny : 0, c = b.slice(0, 3).map((v, k) => (v - grid.lo[k]) / grid.cell), R = 3;
      for (let z = Math.max(0, Math.floor(c[2]) - R); z <= Math.min(nz - 1, Math.floor(c[2]) + R); z++) for (let y = Math.max(0, Math.floor(c[1]) - R); y <= Math.min(ny - 1, Math.floor(c[1]) + R); y++) for (let x = Math.max(0, Math.floor(c[0]) - R); x <= Math.min(nx - 1, Math.floor(c[0]) + R); x++) { const d = Math.hypot(x + .5 - c[0], y + .5 - c[1], z + .5 - c[2]), o = (y + second) * w + z * nx + x; if (d < best[o]) { best[o] = d; near[o * 4] = i + 1 & 255; near[o * 4 + 1] = i + 1 >> 8; } } });
    const tex = (d, w, h, type) => { const t = new T.DataTexture(d, w, h, T.RGBAFormat, type); t.needsUpdate = true; return t; }; beanAt.near = tex(near, w, ny * 2, T.UnsignedByteType); beanAt.rows = tex(rows, 3, all.length, T.FloatType); beanAt.count = all.length; }
  const crowd = makeCrowd({T, renderer, scene, shapeOf: shape, geo}), partOf = (name, swap = {}, rough = .55) => { const s = PLANE[name].slots, n = names(s); return crowd.look(PLANE[name].parts.near, palette(s).map((c, i) => swap[n[i]] ? C(swap[n[i]]) : c), n, name + JSON.stringify(swap), rough); };      // small things people hold are drawn together with them
  const std = o => lineLit(new T.MeshStandardMaterial({vertexColors: true, ...o})), skinMat = lineLit(crowd.mat), planeMat = std({roughness: .55}), shinyMat = std({roughness: .3, metalness: .12}), clothMat = std({roughness: .82});
  const fluff = {value: 1}; clothMat.onBeforeCompile = s => {               // small beans woven into seats and blankets, and a soft fuzzy edge where light comes from the side
    Object.assign(s.uniforms, {beanMap: {value: beanTex}, fluffMap: {value: fluffTex}, beanNear: {value: beanAt.near}, beanRows: {value: beanAt.rows}, fluff}); s.vertexShader = 'attribute float pat; varying float vPat; varying vec3 vAt; varying vec3 vNo;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPat = pat; vAt = position; vNo = normal;');
    s.fragmentShader = `uniform sampler2D beanMap, fluffMap; uniform highp sampler2D beanNear, beanRows; uniform float fluff; varying float vPat; varying vec3 vAt; varying vec3 vNo; float fluffy = .5;
      float bean() {
        vec3 dx = dFdx(vAt), dy = dFdy(vAt), g = floor((vAt - vec3(${grid.lo})) / ${grid.cell}); vec4 q = texture2D(beanNear, (vec2(g.x + clamp(g.z, 0., ${grid.n[2] - 1}.) * ${grid.n[0]}., g.y + (vPat < 0. ? ${grid.n[1]}. : 0.)) + .5) / vec2(${grid.n[0] * grid.n[2]}., ${grid.n[1] * 2}.));
        float i = floor(q.r * 255. + .5) + floor(q.g * 255. + .5) * 256.; if (i < .5) return 0.; float y = (i - .5) / ${beanAt.count}.; vec3 d = vAt - texture2D(beanRows, vec2(.1667, y)).xyz, a = texture2D(beanRows, vec2(.5, y)).xyz, b = texture2D(beanRows, vec2(.8333, y)).xyz;
        vec2 p = vec2(dot(d, a), dot(d, b)); float l = length(p); p *= min(1.3, length(d) / max(l, .0001)); if (l > .03 || dot(cross(a, b), vNo) < .1) return 0.; const float k = ${(44 / 128 / BEANS.r).toFixed(4)};
        #if __VERSION__ >= 300
          return textureGrad(beanMap, vec2(.5) + vec2(p.x, -p.y) * k, vec2(dot(dx, a), dot(dx, b)) * k, vec2(dot(dy, a), dot(dy, b)) * k).r;
        #else
          return texture2D(beanMap, vec2(.5) + vec2(p.x, -p.y) * k, -9.).r;
        #endif
      }\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if (abs(vPat) > .01) { diffuseColor.rgb = mix(diffuseColor.rgb, vPat < 0. ? diffuseColor.rgb * .5 + vec3(.5, .46, .38) : diffuseColor.rgb * .55 + vec3(.32, .19, .085), bean() * abs(vPat) * .42);
        vec3 n = abs(normalize(vNo)); fluffy = texture2D(fluffMap, (n.y > .62 ? vAt.xz : n.x > .72 ? vAt.zy : vAt.xy) * 21.).g; diffuseColor.rgb *= 1. + (fluffy - .5) * .22 * fluff; }`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      if (abs(vPat) > .01) { float e = 1. - saturate(dot(normal, geometry.viewDir)), k = e * e * e * (.35 + 1.3 * fluffy) * fluff; reflectedLight.directDiffuse *= 1. + k * 2.2; reflectedLight.indirectDiffuse *= 1. + k * 1.1; }`);
  };
  const sway = {value: new T.Vector2()}, coatMat = std({roughness: .55}); coatMat.onBeforeCompile = s => { s.uniforms.sway = sway; s.vertexShader = 'uniform vec2 sway;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float down = max(0., -.05 - position.y); transformed.x += down * (sway.x + sin(sway.y + instanceMatrix[3].z * 2.3) * .014) * (1. - 2. * step(0., instanceMatrix[3].x)); }'); };      // they hang on their hooks and follow the plane a little
  const glow = (c, o) => new T.MeshBasicMaterial({color: c, fog: false, ...o}), ceilMat = glow('#fff', {side: T.DoubleSide}), lampMat = glow('#fff'), stripMat = glow('#fff'), wallStrip = glow('#fff'), pathMat = glow('#ffd88a'), roomMat = glow('#fff');
  const MX = (x, y, z, ry = 0, rz = 0) => new T.Matrix4().makeRotationY(ry).multiply(new T.Matrix4().makeRotationZ(rz)).setPosition(V(x, y, 0).applyAxisAngle(V(0, 1, 0), ry).add(V(0, 0, z)));
  /* Rows of the same thing. Only copies the camera can see are drawn, closest first, and far ones use simpler models. Layer 1 is what the lights see: complete, but always the simple models */
  const fields = [], ALL = new T.Sphere(V(0, 1, MID), 16); let stale = true;
  const copies = (g, m, n) => { const o = new T.InstancedMesh(g, m, n); o.frustumCulled = false; o.receiveShadow = !m.isMeshBasicMaterial && !m.isShaderMaterial; scene.add(o); return o; };
  function many(g, m, list, cast, far) {
    const o = copies(g, m, list.length); list.forEach((q, i) => o.setMatrixAt(i, q));
    if (o.receiveShadow && list.length > 3) { g.computeBoundingSphere(); const b = g.boundingSphere; o.at = list.map(q => ({m: q, c: b.center.clone().applyMatrix4(q)})); const base = far || g, few = base.less && new T.BufferGeometry(); if (few) { for (const k in base.attributes) few.setAttribute(k, base.attributes[k]); few.setIndex(base.less); } fields.push({r: b.radius, at: o.at, far: !!far, few: !!few, sets: [o, far && copies(far, m, list.length), few && copies(few, m, list.length)].filter(Boolean)}); }
    if (cast) { const s = cast.isBufferGeometry ? cast : far || g, c = new T.BufferGeometry(); c.setIndex(PHONE && list.length > 60 && s.less || s.index); for (const k of ['position', 'normal', 'color']) if (s.attributes[k]) c.setAttribute(k, s.attributes[k]); c.boundingSphere = ALL; const q = new T.InstancedMesh(c, planeMat, list.length); list.forEach((k, i) => q.setMatrixAt(i, k)); q.castShadow = true; q.layers.set(1); scene.add(q); o.dark = q; let n = 0; q.onBeforeRender = () => { n = q.count; q.count = 0; }; q.onAfterRender = () => { q.count = n; }; }      // the light has looked at it by then, drawing it once more for nobody would be wasted
    return o;
  }
  const seeing = new T.Frustum(), seeM = new T.Matrix4(), ball = new T.Sphere(), seen0 = {p: V(9, 9, 9), q: new T.Quaternion(), f: 0};
  function place(all, by = cam) {               // all = every copy, for the all-round picture
    if (!all && !stale && seen0.p.distanceToSquared(by.position) < .0009 && Math.abs(seen0.q.dot(by.quaternion)) > .99996 && seen0.f === by.fov * by.aspect) return;
    stale = !!all; seen0.p.copy(by.position); seen0.q.copy(by.quaternion); seen0.f = by.fov * by.aspect; seeing.setFromProjectionMatrix(seeM.multiplyMatrices(by.projectionMatrix, by.matrixWorldInverse));
    const light = S.perf === 'phone', wide = Math.tan(by.fov * PI / 360) * (light ? 1.6 : Math.max(1, canvas.height / 1080)), full = light ? 1 : 3.4;                                                      // how big a metre looks from here
    for (const f of fields) {
      const n = f.sets.map(() => 0), last = n.length - 1; for (const e of f.at) e.far = e.c.distanceToSquared(by.position); for (const e of all ? f.at : [...f.at].sort((a, b) => a.far - b.far)) { if (e.hide) continue; ball.center.copy(e.c); ball.radius = f.r + .35; if (!all && !seeing.intersectsSphere(ball)) continue; const d = Math.sqrt(e.far), l = f.few && (all || d * wide > 3.66) ? last : f.far && (all || d > f.r + full) ? 1 : 0, o = f.sets[l], i = n[l]++; o.setMatrixAt(i, e.m); if (e.col) o.setColorAt(i, e.col); }
      f.sets.forEach((o, l) => { o.count = n[l]; o.visible = n[l] > 0; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; });
    }
  }
  const one = (g, m, x, y, z, parent = scene, cast) => { const o = g.d ? new crowd.Part(g) : new T.Mesh(g, m); o.position.set(x, y, z); parent.add(o); if (cast) { o.castShadow = o.receiveShadow = true; o.layers.enable(1); } return o; };

  /* ---- shell. The sunny side (+x) casts shadows, so light only comes in through its windows ---- */
  const at0 = z => MX(0, 0, z), binAt = new Map();
  {
    const walls = mods.filter(m => !NOWIN.includes(m.i)), bins = mods.filter(m => m.i > -2 && m.i < 14), w = piece('wall'), wf = piece('wall', 'far'), b = piece('bin'), bf = piece('bin', 'far');
    many(w, planeMat, walls.map(m => at0(m.z)), piece('wall', 'cast'), wf); many(w, planeMat, walls.map(m => MX(0, 0, m.z, PI)), false, wf);
    { const z = rowZ(-3) - .1; many(piece('wallp'), planeMat, [at0(z), MX(0, 0, z, PI)], true, piece('wallp', 'far')); }
    for (const s of [1, -1]) { const o = many(s > 0 ? b : mirror(b), planeMat, bins.map(m => at0(m.z)), false, s > 0 ? bf : mirror(bf)); bins.forEach((m, k) => binAt.set(s * 100 + m.i, o.at[k])); }
  }
  const EXZ = EXITS.map(i => rowZ(i) - .1), exitG = piece('exit'); many(exitG, planeMat, EXZ.map(at0), true); many(exitG, planeMat, EXZ.map(z => MX(0, 0, z, PI)));
  /* thin dark strips in the gaps between the wall pieces, otherwise the sky shines through. The front one you see, the back one keeps the sun out. [width, from height, to height, along the plane, radius] */
  const strips = list => { const P = [], N = [], K = [], I = []; for (const [w, y0, y1, z, r] of list) { const o = P.length / 3, n = 14; for (let i = 0; i <= n; i++) { const y = y0 + (y1 - y0) * i / n - .7, x = Math.sqrt(r * r - y * y); for (const e of [-.5, .5]) { P.push(SH + x, y + .7, z + w * e); N.push(-x / r, -y / r, 0); K.push(.13, .125, .13); } if (i < n) { const q = o + i * 2; I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3, q, q + 1, q + 2, q + 1, q + 3, q + 2); } } }
    const g = new T.BufferGeometry(); for (const [k, v] of [['position', P], ['normal', N], ['color', K]]) g.setAttribute(k, new T.Float32BufferAttribute(v, 3)); g.setIndex(I); return g; };
  many(strips([[.03, 0, 1.94, GAP / 2, 1.981], [.09, 0, 1.94, GAP / 2, 2.046]]), planeMat, mods.map(m => at0(m.z)), true); many(strips([[.03, 0, 1.94, GAP / 2, 1.981], [.09, 0, 1.94, GAP / 2, 2.046]]), planeMat, mods.map(m => MX(0, 0, m.z - GAP, PI)));
  const seated = mods.filter(m => m.i > -2 && m.i < 14).map(m => at0(m.z)), plain = mods.map(m => at0(m.z)), lampG = piece('lamps'); many(lampG, lampMat, seated); many(mirror(lampG), lampMat, seated); many(piece('ceil'), planeMat, plain); many(piece('light'), ceilMat, plain);
  const tiltA = Math.asin(.4 / 2.09), blind = (i, sun) => sun ? [.37, .37, .1, .37, .1, .37, .37, .1, .37, .1, .1, .3, .1, .37, .1][i + 1] ?? .1 : [.37, .37, .37, .2, .37, .3, .37, .12][((i + 3) * 3 + 5) & 7], windows = mods.filter(m => !NOWIN.includes(m.i));     // some blinds are half down
  const blinds = windows.flatMap(m => [0, PI].map(r => { const u = blind(m.i, !r); return {i: m.i, z: m.z, r, u, to: u, was: u, m: new T.Matrix4()}; })), shutAt = b => b.m.copy(MX(SH + 2.06 * Math.cos(tiltA) - b.u * Math.sin(tiltA), 1.1 + b.u * Math.cos(tiltA), b.z, b.r, tiltA)), shades = many(piece('shade'), planeMat, blinds.map(shutAt), true);
  function slide(b, to) { if (b.to === to) return; b.to = to; }
  function moveBlinds(dt) {                      // they glide up and down; the sunlight and the sunbeams follow
    for (const b of blinds) { if (b.u === b.to) continue; const d = b.to - b.u, s = still ? 1 : dt * Math.min(.62, .1 + Math.abs(d) * 3.2); b.u = Math.abs(d) <= s ? b.to : b.u + Math.sign(d) * s; shutAt(b); stale = true; shades.dark.setMatrixAt(blinds.indexOf(b), b.m); shades.dark.instanceMatrix.needsUpdate = true; const n = paneOf.indexOf(b.i * 2 + !!b.r); if (n >= 0) { lids.setX(n, lidAt(b)); lids.needsUpdate = true; } if (!b.r) { panes0.open[mods.findIndex(m => m.i === b.i)] = .91 + b.u; const k = beamAt.indexOf(b.i); if (k >= 0) { const q = at0(b.z); q.scale(V(1, b.u > .2 ? 1 : 0, 1)); beams.setMatrixAt(k, q); beams.instanceMatrix.needsUpdate = true; } } }
  }
  { const g = new T.CylinderGeometry(2.05, 2.05, LEN + .3, 40, 1, true, PI * .5 + .5, PI - 1); g.rotateX(PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.sign(Math.round(p.getX(i) * 1e4)) * SH);
    const m = one(g, new T.MeshStandardMaterial({color: '#e6e2da', roughness: .7, side: T.DoubleSide, shadowSide: T.DoubleSide}), 0, .7, MID); m.castShadow = true; m.layers.enable(1); }     // roof behind the panels
  let wallBars; { const bar = (w, h, l) => { const s = new T.Shape(); s.absellipse(0, 0, w, h, 0, PI * 2); const g = new T.ExtrudeGeometry(s, {depth: l, bevelEnabled: true, bevelThickness: h * .6, bevelSize: h * .5, bevelSegments: 2, curveSegments: 8}); g.translate(0, 0, -l / 2); return g; };      // pieces with a small gap between them, one per row
    const top = bar(.02, .016, GAP - .07), low = bar(.016, .013, GAP - .07), row = mods.filter(m => m.z < LAVF - .3 && m.z > LAVB + .3); many(top, stripMat, row.flatMap(m => [-1, 1].map(s => MX(s * LINES[0], LINES[1], m.z)))); wallBars = many(low, wallStrip, row.filter(m => m.i > -2 && m.i < 14).flatMap(m => [-1, 1].map(s => MX(s * LINES[2], LINES[3], m.z)))); }
  for (const [z, r] of [[END, 0], [FRONT, PI]]) { const m = one(piece('bulk'), planeMat, 0, 0, z, scene, true); m.rotation.y = r; }

  /* carpet */
  function carpet(base, dots, edge) {
    const t = board(256, 256, x => { x.fillStyle = base; x.fillRect(0, 0, 256, 256); const rnd = rand(7); for (let i = 0; i < 9000; i++) { x.fillStyle = rnd() > .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,20,.09)'; x.fillRect(rnd() * 256, rnd() * 256, 2, 3); }
      x.fillStyle = dots; for (const [a, b, r] of [[64, 64, .5], [192, 192, -.6]]) { beanPath(x, a, b, 15, r); x.fill(); } if (edge) { x.fillStyle = edge; x.fillRect(6, 0, 7, 256); x.fillRect(243, 0, 7, 256); } }); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }
  const floor = (w, y, tex, rx) => { tex.repeat.set(rx, LEN / .5); const m = one(new T.PlaneGeometry(w, LEN), new T.MeshStandardMaterial({map: tex, roughness: .95, envMapIntensity: .3}), 0, y, MID); m.rotation.x = -PI / 2; m.receiveShadow = true; };
  floor(4.9, 0, carpet('#33467e', 'rgba(255,255,255,.1)'), 10); floor(.72, .006, carpet('#41589c', 'rgba(255,214,150,.42)', '#e0a066'), 1);
  many(new T.BoxGeometry(.025, .012, .12), pathMat, mods.flatMap(m => [MX(-.4, .012, m.z), MX(.4, .012, m.z)]));

  /* ---- front and back: toilets, kitchen, exits, cockpit ---- */
  const lavG = piece('lav'), lavL = mirror(lavG), lavAt = [MX(0, 0, LAVB), MX(0, 0, LAVF, PI)]; many(lavG, planeMat, lavAt, true); many(lavL, planeMat, lavAt, true); { const g = piece('lavglow'); many(g, roomMat, lavAt); many(mirror(g), roomMat, lavAt); }
  const icon = (x, kind, cx, cy, s, c) => { x.save(); x.translate(cx, cy); x.scale(s, s); x.fillStyle = x.strokeStyle = c; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.arc(0, -34, 11, 0, 7); x.fill(); x.beginPath(); if (kind) { x.moveTo(0, -20); x.lineTo(20, 16); x.lineTo(-20, 16); x.closePath(); x.fill(); x.fillRect(-9, 14, 7, 28); x.fillRect(2, 14, 7, 28); } else { x.roundRect(-14, -20, 28, 36, 8); x.fill(); x.fillRect(-10, 12, 8, 32); x.fillRect(2, 12, 8, 32); } x.restore(); };
  const wcTex = board(256, 256, x => { x.clearRect(0, 0, 256, 256); icon(x, 0, 72, 128, 1.5, '#4a5a8f'); icon(x, 1, 184, 128, 1.5, '#4a5a8f'); x.fillStyle = '#4a5a8f'; x.fillRect(124, 62, 8, 132); }), wcMat = new T.MeshBasicMaterial({map: wcTex, transparent: true});
  const doorG = piece('lavdoor'), pill = new T.PlaneGeometry(.075, .022), LM = V(.72, 0, -.325), LN = V(-.735, 0, .678);
  const lavs = [[LAVB, 0], [LAVF, PI]].flatMap(([z, r]) => [1, -1].map(sx => {
    const root = new T.Group(), hinge = new T.Group(); root.position.z = z; root.rotation.y = r; root.scale.x = sx; scene.add(root); root.add(hinge); hinge.position.set(.5166, .0, -.5455); hinge.rotation.y = -.8257;
    const leaf = new T.Group(); hinge.add(leaf); one(doorG, planeMat, 0, 0, 0, leaf, true); const p = one(new T.PlaneGeometry(.17, .17), wcMat, .3, 1.34, .0215, leaf); p.scale.x = sx; const lamp = one(pill, glow('#7be08f'), .53, .93, .0235, leaf); root.updateMatrixWorld(true);
    const w = (n, y = 0) => root.localToWorld(LM.clone().addScaledVector(LN, n).setY(y)); return {leaf, lamp, busy: null, want: 0, k: 0, out: w(.3), inn: w(-.5), at: w(0, .9), back: !r};
  }));
  const ends = [{z: LAVB + .72, dir: 1, q: [], lavs: lavs.filter(l => l.back)}, {z: LAVF - .72, dir: -1, q: [], lavs: lavs.filter(l => !l.back)}], slotZ = (e, k) => e.z + e.dir * k * .47;
  one(piece('galley'), shinyMat, 0, 0, END + .02, scene, true); one(piece('gallight'), roomMat, 0, 0, END + .02);
  { const m = one(piece('cockpit'), shinyMat, 0, 0, FRONT - .02, scene, true); m.rotation.y = PI; }
  const drapes = [1, -1].map(s => { const g = piece('drape'), m = one(s > 0 ? mirror(g) : g, planeMat, s * .43, 0, LAVB - 1.27, scene, true); m.scale.x = .55; return m; });
  { const g = piece('art'); for (const s of [-1, 1]) one(g, planeMat, s * 1.62, 1.32, LAVB + .02); }
  const brand = board(512, 224, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#d98a55'; beanPath(x, 74, 112, 52, .45); x.fill(); x.fillStyle = '#3f5fae'; x.font = '800 104px "Baloo 2","Trebuchet MS",sans-serif'; x.textBaseline = 'middle'; x.fillText('Bean Air', 142, 122, 358); });
  for (const s of [-1, 1]) one(new T.PlaneGeometry(.92, .4), new T.MeshStandardMaterial({map: brand, transparent: true, roughness: .6}), s * 1.68, 1.38, LAVF - .012).rotation.y = PI;
  const exitTex = board(384, 144, (x, w, h) => { x.fillStyle = '#0f3b26'; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, 26); x.fill(); x.fillStyle = '#8ff0ae'; x.font = '800 96px "Baloo 2","Trebuchet MS",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('EXIT', w / 2, h / 2 + 6); }), exitMat = glow('#fff', {map: exitTex, transparent: true});
  many(new T.PlaneGeometry(.3, .112), exitMat, EXZ.flatMap(z => [MX(1.83, 1.93, z, 0).multiply(new T.Matrix4().makeRotationY(-PI / 2)), MX(-1.83, 1.93, z, 0).multiply(new T.Matrix4().makeRotationY(PI / 2))]));

  const panes0 = {open: mods.map(m => NOWIN.includes(m.i) ? 0 : .91 + blind(m.i, true))};
  /* ---- outside: sky, clouds rushing by, wing with lights ---- */
  const puff = (x, W, cx, cy, q, a, b, k) => { for (const o of [-W, 0, W]) { const f = x.createRadialGradient(cx + o, cy - q * .15, 0, cx + o, cy, q); f.addColorStop(0, `rgba(${a},${k})`); f.addColorStop(.55, `rgba(${b},${k * .53})`); f.addColorStop(1, `rgba(${b},0)`); x.fillStyle = f; x.fillRect(cx + o - q, cy - q, q * 2, q * 2); } };
  const TINT = {morning: ['255,214,204', '196,160,190'], day: ['255,255,255', '214,234,250'], night: ['214,140,136', '92,72,120'], midnight: ['88,118,196', '34,54,122']};
  function sky(kind) {
    const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, H), rnd = rand(11);
    ({morning: [[0, '#5b7fc9'], [.4, '#b49cc9'], [.5, '#ffb9a0'], [.56, '#ffd9b4'], [1, '#c9a4bd']], day: [[0, '#3f97e6'], [.44, '#6fbcf2'], [.55, '#b9e4fb'], [.6, '#dff3fd'], [1, '#bfe0f7']], night: [[0, '#0d1440'], [.36, '#4a3a78'], [.47, '#d9785e'], [.52, '#f3b274'], [.56, '#5b4675'], [1, '#221f48']], midnight: [[0, '#040822'], [.5, '#152c70'], [1, '#0a1438']]})[kind].forEach(s => g.addColorStop(...s));
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    if (kind === 'night' || kind === 'midnight') for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,255,255,${(kind === 'night' ? .4 : .9) * rnd()})`; const a = 1 + rnd() * 2.2; x.beginPath(); x.arc(rnd() * W, rnd() * H * .42, a, 0, 7); x.fill(); }
    if (kind === 'midnight') { for (let n = 0; n < 15; n++) { const cx = rnd() * W, cy = H * (.62 + .3 * rnd()), w = 40 + rnd() * 90; for (let i = 0; i < 90; i++) { const a = rnd() * PI * 2, q = rnd() * rnd(); x.fillStyle = `rgba(255,${170 + rnd() * 60 | 0},${90 + rnd() * 90 | 0},${.25 + rnd() * .6})`; x.fillRect(cx + Math.cos(a) * q * w, cy + Math.sin(a) * q * w * .28, 1.6, 1.4); } } }      // towns far below
    if (kind === 'midnight') { x.fillStyle = '#f5efd8'; x.beginPath(); x.arc(1200, 330, 34, 0, 7); x.fill(); x.fillStyle = '#0b1748'; x.beginPath(); x.arc(1216, 322, 29, 0, 7); x.fill(); }
    for (let n = 0; n < 62; n++) { const low = n > 26, cx = rnd() * W, cy = low ? H * (.6 + .38 * rnd()) : H * (.33 + .2 * rnd()), k = low ? 1.7 : .42; for (let i = 0; i < 12; i++) puff(x, W, cx + (rnd() - .5) * 330 * k, cy + (rnd() - .5) * 46 * k, (34 + rnd() * 62) * k, ...TINT[kind], .75); }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.wrapS = T.RepeatWrapping; t.repeat.x = 1.5; return t;
  }
  function wisps(kind) {                          // thin clouds close to the window
    const t = board(1024, 256, (x, W, H) => { const rnd = rand(5); for (let n = 0; n < 9; n++) { const cx = rnd() * W, cy = H * (.3 + .4 * rnd()); for (let i = 0; i < 8; i++) puff(x, W, cx + (rnd() - .5) * 220, cy + (rnd() - .5) * 26, 22 + rnd() * 40, ...TINT[kind], .3); } }); t.wrapS = T.RepeatWrapping; t.repeat.x = 2; return t;
  }
  const outside = new T.Group(), skies = {}, thin = {}; scene.add(outside);
  const layer = (x, w, h, y, o) => [-1, 1].map(s => { const m = one(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({fog: false, ...o}), s * x, y, -6, outside); m.rotation.y = -s * PI / 2; return m; });
  const out = layer(14, 110, 30, -1, {}), near = layer(10, 80, 9, .6, {transparent: true, depthWrite: false}), outMat = out.map(m => m.material);
  const wingMat = std({roughness: .4, fog: false, side: T.DoubleSide}); for (const s of [-1, 1]) one(piece('wing'), wingMat, s * SH, .08, -3.5).scale.x = s;
  const dot = (() => { const t = board(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }); t.encoding = T.LinearEncoding; return t; })();
  const flare = (c, x, y, z, r, parent = scene) => { const s = new T.Sprite(new T.SpriteMaterial({map: dot, color: c, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending})); s.position.set(x, y, z); s.scale.setScalar(r); parent.add(s); return s; };
  const beacons = [flare('#ff5a4a', -8.4, 1.25, -6.3, .9), flare('#5affa0', 8.4, 1.25, -6.3, .9)], strobes = [flare('#ffffff', -8.45, 1.2, -6.4, 2.2), flare('#ffffff', 8.45, 1.2, -6.4, 2.2)];

  /* ---- signs: seatbelt, no smoking, toilets ---- */
  function icons(x, on) {                         // two 256 px squares: belt, then the crossed-out cigarette
    const lit = (c, f) => { x.save(); x.strokeStyle = x.fillStyle = c; x.shadowColor = c; x.shadowBlur = 16; x.lineCap = x.lineJoin = 'round'; f(); x.restore(); };
    lit(on ? '#ffbf4a' : '#7be08f', () => { x.lineWidth = 17;
      if (on) { x.strokeRect(92, 94, 72, 68); x.beginPath(); x.moveTo(26, 128); x.lineTo(84, 128); x.moveTo(128, 128); x.lineTo(230, 128); x.stroke(); }
      else { x.strokeRect(140, 96, 62, 64); x.beginPath(); x.moveTo(212, 128); x.lineTo(238, 128); x.moveTo(18, 128); x.lineTo(62, 128); x.moveTo(66, 104); x.lineTo(66, 152); x.moveTo(74, 128); x.lineTo(104, 128); x.stroke(); } });
    lit('#f4f7ff', () => { x.lineWidth = 6; x.fillRect(318, 132, 88, 20); x.fillRect(414, 132, 14, 20); x.beginPath(); x.moveTo(424, 118); x.bezierCurveTo(424, 98, 404, 104, 406, 84); x.stroke(); });
    lit('#ff6257', () => { x.lineWidth = 15; x.beginPath(); x.arc(376, 128, 88, 0, 7); x.moveTo(314, 66); x.lineTo(438, 190); x.stroke(); });
  }
  const signTex = (on, text) => board(text ? 1180 : 512, 256, x => { if (!text) { x.fillStyle = '#1b2240'; x.beginPath(); x.roundRect(4, 4, 504, 248, 44); x.fill(); } icons(x, on); if (text) { x.fillStyle = on ? '#ffd48a' : '#b6f0c1'; x.font = '800 84px "Baloo 2","Trebuchet MS",sans-serif'; x.textBaseline = 'middle'; x.fillText(on ? 'Fasten seatbelt' : 'You can unbuckle', 516, 136, 640); } });
  const freeTex = [0, 1].map(full => board(512, 200, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#1b2240'; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, 40); x.fill(); const c = full ? '#ff7a6b' : '#7be08f'; icon(x, 0, 66, 100, 1.25, c); icon(x, 1, 138, 100, 1.25, c); x.fillStyle = c; x.font = '800 62px "Baloo 2","Trebuchet MS",sans-serif'; x.textBaseline = 'middle'; x.fillText(full ? 'Occupied' : 'Free', 206, 106, 280); }));
  let signs = {}; const signMat = glow('#fff', {transparent: true}), bigMat = glow('#fff', {transparent: true}), SZ = rowZ(2) + GAP / 2 - .1;
  const drawSigns = () => { signs = {on: signTex(true), off: signTex(false), bigOn: signTex(true, 1), bigOff: signTex(false, 1)}; signMat.map = null; [...freeTex, brand, exitTex].forEach(t => t.redraw()); };
  one(piece('sign'), planeMat, 0, 2.26, SZ); for (const r of [0, PI]) one(new T.PlaneGeometry(1.14, .247), bigMat, 0, 2.26, SZ + (r ? -.056 : .056)).rotation.y = r;
  many(new T.PlaneGeometry(.24, .12), signMat, mods.filter(m => m.i > -2 && m.i < 14).flatMap(m => [-1, 1].map(s => MX(s * 1.25, 1.79, m.z + .33 - .034).multiply(new T.Matrix4().makeRotationY(PI)))));
  const wcSigns = ends.map(e => { const m = glow('#fff', {map: freeTex[0], transparent: true}); for (const r of [0, PI]) one(new T.PlaneGeometry(.52, .203), m, 0, 2.2, e.z - e.dir * .35 + (r ? -.004 : .004)).rotation.y = r; return m; });
  document.fonts?.ready.then(drawSigns); drawSigns();

  /* ---- passengers ---- */
  const HAIRS = ['#3a3242', '#7a4c34', '#c4623e', '#e3b65c', '#5a5480', '#a04c48', '#2f2a30'], SHIRTS = ['#f28c6c', '#62c3b0', '#ffcf59', '#8c9cec', '#f07f9e', '#9cc46c', '#f4f6fb', '#7fb6e6'], looks = {}, BY = 1.03, SCALE = .185, TALL = .225;
  const CAST = ['bob', 'cap', 'granny', 'curls', 'nerd', 'grandpa', 'pigtails', 'veil', 'spike', 'puffs', 'long', 'dad', 'bobble', 'phones'], KEEP = ['grandpa', 'granny'], FACES = ['mouth', 'talk', 'yawn', 'happy'];
  const LAPS = {blanket: piece('blanket'), pillow: ['#ff9d5c', '#7fb6e6', '#f07f9e'].map(c => partOf('pillow', {pillow: c}, .6)), mask: partOf('mask', {}, .6)};
  for (const g of Object.values(GUYS)) for (const [k, d] of Object.entries(g.parts)) crowd.know(d, /^head/.test(k) && g.slots.map(s => /^(skin|blush)/.test(s)));
  function bones(B) {                             // neck, arms and hands, and the things that are only built when first needed
    const g = new T.Group(), neck = new T.Group(), head = new T.Group(), arms = [new T.Group(), new T.Group()], hold = new T.Group(); neck.position.y = -.85; head.position.y = .85; neck.add(head); g.add(neck, ...arms);
    const [sx, sy, sz] = B.shoulder; arms.forEach((a, i) => { a.position.set(i ? sx : -sx, sy, sz); a.rotation.order = 'YXZ'; });
    hold.position.set(B.hand[0] - sx, B.hand[1] - sy + .2, B.hand[2] - sz + .1); hold.scale.setScalar(1 / SCALE); arms[1].add(hold); const left = new T.Group(); left.position.set(-hold.position.x, hold.position.y, hold.position.z); left.rotation.set(.35, 0, .3); arms[0].add(left);
    const p = {g, neck, head, arms, hold, left, lod: '', foot: B.foot, sets: {}, extra: {}, face: 'mouth', you: false};
    p.show = (k, on, make) => { if (on && !p.extra[k]) p.extra[k] = make(); if (p.extra[k]) p.extra[k].visible = !!on; return p.extra[k]; };
    p.wear = (k, on, gg, onto, m = skinMat) => p.show(k, on, () => { const q = gg.d ? new crowd.Part(gg) : new T.Mesh(gg, m); q.scale.setScalar(1 / SCALE); q.receiveShadow = true; onto.add(q); return q; });
    return p;
  }
  /* your own character and those of your friends: always the good model, only the lights use the simple one. They stay in their seat */
  function avatar(who, wear, hours) {
    const look = AVATAR.look(who, wear), p = bones(YOU), {g, head, arms} = p, kinds = AVATAR.kinds(), pal = AVATAR.colours(look).map(C), brows = AVATAR.colours(look, true).map(C), id = look.skin + look.hair + look.girl + (look.style === 'scarf');
    const part = (d, to, k) => { const m = new crowd.Part(crowd.look(d, k === 'brows' ? brows : pal, kinds, 'you' + id + (k === 'brows'), .6, k === 'open')); m.receiveShadow = true; if (!k) { m.castShadow = m.thrift = true; m.layers.enable(1); } to.add(m); return m; }, Y = YOU.parts, s = p.sets.near = {}, sex = look.girl ? 1 : 0, fit = d => look.girl ? AVATAR.slim(d) : d, hair = AVATAR.hair(look, wear), skull = fit(AVATAR.head(look.style, !!hair)); crowd.know(skull, kinds.map(n => n === 'skin'));      // fit: a girl's chin is slimmer
    const own = {}, thing = (i, d, to) => { const it = YOU.items[i], c = own[i] ||= (() => { const n = names(it.slots), colour = palette(it.slots); n.forEach((q, j) => { if (/^halo/.test(q)) colour[j].multiplyScalar(1.7); else if (q === 'skin') colour[j] = C(look.skin); }); return {n, colour, key: 'item' + i + (n.includes('skin') ? look.skin : '')}; })(), m = new crowd.Part(crowd.look(AVATAR.onSkin(i) ? fit(d) : d, c.colour, c.n, c.key, .55)); m.receiveShadow = m.castShadow = m.thrift = true; m.layers.enable(1); to.add(m); return m; };
    p.moves = []; g.add(p.collar = new T.Group()); const limb = {armL: 0, onL: 0, hour: 0, min: 0, armR: 1, onR: 1};
    for (const q of AVATAR.body(wear, true)) { const a = arms[limb[q.part]], m = q.id ? thing(q.id, q.d, a || g) : part(q.d, a || g); if (a) m.position.copy(a.position).negate(); if (q.clock) { const h = new T.Group(); h.position.set(...q.clock.at).sub(a.position); m.position.set(...q.clock.at).negate(); h.add(m); a.add(h); p.moves.push(['hand', h, q.part, V(...q.clock.ax)]); } }
    p.belt = part(Y.belt, g, 'belt'); part(skull, head); s.head = hair ? part(hair, head) : new T.Group(); part(fit(Y.cheeks), head, 'cheeks');
    p.brows = part(fit(Y['brows' + sex]), head, 'brows'); p.open = part(fit(Y['open' + sex]), head, 'open'); p.shut = part(fit(Y.shut), head, 'shut'); p.mouth = part(fit(Y.mouth), head, 'mouth'); p.shut.visible = false;
    for (const i of AVATAR.seen(wear)) { const it = YOU.items[i]; if (!it) continue; const up = AVATAR.onHead(i);
      for (const [set, onHead] of [[it.parts, up], [it.body, false]]) { if (!set) continue; const o = new T.Group();
        for (const [k, d] of Object.entries(set)) { const at = k !== 'all' && (it.hangs?.[k] || it.hang), m = thing(i, d, o); if (at) { const h = new T.Group(); h.position.set(...at); m.position.copy(h.position).negate(); h.add(m); o.add(h); p.moves.push([k, h]); if (k === 'flame') h.visible = false; } }
        if (set === it.parts) { if (it.sparks) it.sparks.forEach((q, j) => { const f = flare('#ffffff', ...q, 1, o); f.visible = false; p.moves.push(['spark', f, j]); }); if (it.lamp) { const f = flare('#ffe2a0', ...it.lamp, 2.6, o); p.moves.push(['lamp', f]); } if (it.float) p.moves.push(['float', o]); if (it.text && hours !== undefined) o.add(AVATAR.medal(T, it, hours)); }
        if (i === 'bag' || it.lap) p.moves.push(['bag', o]); else if (!onHead) { o.position.set(0, -.08, i === 'pillow' ? 0 : ITEMS[i][3] === 'pin' ? -.02 : .045); if (it.fold) o.scale.x = it.fold; }      // wide wings fold a bit, there is only so much room in a seat
        (onHead ? head : ITEMS[i][3] === 'neck' ? p.collar : g).add(o); } }
    p.setFace = k => { if (p.face === k) return; p.face = k; p.mouth.visible = k === 'mouth'; for (const f of FACES.slice(1)) p.show(f, f === k, () => part(fit(Y[f]), head, f)); }; p.setLod = p.socks = p.messy = p.stand = () => {};
    return Object.assign(p, {lod: 'near', wink: 1, you: true, name: AVATAR.PHONES.includes(wear.head) ? 'phones' : wear.head || wear.suit ? 'cap' : 'you'});      // the name says who enjoys music and who has no room for a party hat
  }
  function person(hw, bw, look) {                 // one character's head on another one's body; look 0 = colours as designed
    const H = GUYS[hw], B = GUYS[bw], skin = H.slots.find(s => s.startsWith('skin_')), hp = palette(H.slots), bp = palette(B.slots), hn = names(H.slots), bn = names(B.slots);
    bn.forEach((n, i) => { if (n === 'skin') bp[i] = C('#' + skin.split('_')[1]); });
    if (look) {
      const h = C(HAIRS[(look * 5 + hw.length) % HAIRS.length]), c = C(SHIRTS[(look * 3 + bw.length) % SHIRTS.length]), d = C(SHIRTS[(look * 5 + hw.length + 2) % SHIRTS.length]), old = bp[bn.indexOf('shirt')].clone();
      hn.forEach((n, i) => { if (n === 'hair' && !KEEP.includes(hw)) hp[i].copy(h); if (n === 'hat') hp[i].copy(d); if (n === 'hat2' && hw === 'cap') hp[i].copy(d).multiplyScalar(.6); });
      bn.forEach((n, i) => { if (n === 'shirt') bp[i].copy(c); if (n === 'shirt2' && bp[i].r <= old.r && bp[i].g <= old.g) bp[i].copy(c).multiplyScalar(.7); });
    }
    const get = (who, D, pal, nm, h, k) => { const m = new crowd.Part(looks[h + who + k + look + skin] ||= crowd.look(D.parts[k], pal, nm, h + who + look + skin, .6, k === 'open')); m.small = /Far/.test(k); m.castShadow = /Far/.test(k) && !/open|shut/.test(k); m.receiveShadow = true; return m; }, hd = k => get(hw, H, hp, hn, 'h', k), bd = k => get(bw, B, bp, bn, 'b', k);
    const p = bones(B), {g, head, arms} = p; p.name = hw; p.wink = H.slots.some(s => s.startsWith('white_')) && !KEEP.includes(hw) ? 1 : 0;
    const hinge = (m, x, y, z) => { const h = new T.Group(); h.position.set(x, y, z); m.position.set(-x, -y, -z); h.add(m); g.add(h); return h; };
    p.setLod = lod => {
      if (p.lod === lod) return; p.lod = lod;
      for (const l of B.parts.bodyFar ? [lod, 'far'] : [lod]) if (!p.sets[l]) {
        const s = p.sets[l] = {}; if (l === 'near') {
          s.trunk = bd('trunk'); g.add(s.trunk); ['armL', 'armR'].forEach((k, i) => { s[k] = bd(k); s[k].position.copy(arms[i].position).negate(); arms[i].add(s[k]); });
          if (B.parts.legs) { s.legs = bd('legs'); s.shoes = bd('shoes'); s.belt = bd('belt'); g.add(s.legs, s.shoes, s.belt); }
          for (const k of ['head', 'brows', 'open', 'shut']) head.add(s[k] = hd(k)); if (H.parts.mouth) head.add(s.mouth = hd('mouth'));
        } else { s.trunk = bd('bodyFar'); g.add(s.trunk); for (const k of ['head', 'open', 'shut']) head.add(s[k] = hd(k + 'Far')); }
      }
      for (const m of Object.values(p.sets.near || {})) m.visible = lod === 'near'; for (const m of Object.values(p.sets.far || {})) m.layers.mask = lod === 'far' ? 3 : 2;      // the simple body always stays there for the lights
      Object.assign(p, {legs: null, shoes: null, belt: null, armL: null, brows: null, mouth: null}, p.sets[lod]); for (const k in p.extra) p.extra[k].visible = false; p.face = 'mouth';
    };
    const onHead = k => () => { const m = hd(k); head.add(m); return m; }, onBody = k => () => { const m = bd(k); g.add(m); return m; };
    p.setFace = k => { if (p.lod !== 'near' || p.face === k) return; p.face = k; if (p.mouth) p.mouth.visible = k === 'mouth'; for (const f of FACES.slice(1)) p.show(f, f === k, onHead(f)); };
    p.messy = on => { if (H.parts.mess) p.show('mess', on, onHead('mess')); };
    p.socks = on => { if (!p.shoes || p.up) return p.show('socks', 0); p.shoes.visible = !on; p.show('socks', on, onBody('socks')); p.show('pair', on, () => { const m = bd('shoes'); m.position.set(.06, -2.06, .25); m.rotation.y = .12; g.add(m); return m; }); };
    p.stand = on => {                             // swap sitting legs for walking legs
      if (on && !p.steps) p.steps = [-1, 1].map(s => hinge(bd(s < 0 ? 'stepL' : 'stepR'), s * B.hip[0], B.hip[1], B.hip[2]));
      if (p.legs) p.legs.visible = p.shoes.visible = !on; if (on) p.show('socks', 0); p.steps?.forEach(s => s.visible = on); if (on === p.up) return; p.up = on;
      for (const m of [...['trunk', 'armL', 'armR', 'head'].map(k => p.sets.near?.[k]), ...(p.steps || []).map(s => s.children[0])]) if (m) { m.castShadow = on; m.layers.mask = on ? 3 : 1; } for (const k of ['trunk', 'head']) if (p.sets.far) p.sets.far[k].castShadow = !on;      // walking people throw their own shadow, not a sitting one
    };
    return p;
  }
  const COVERS = ['#f07f6e', '#62c3b0', '#ffcf59', '#8c9cec', '#9cc46c'].map(c => partOf('book', {cover: c})), CUPS = ['#f4f6fb', '#3f5fae', '#ff9d5c'].map(c => piece('cup', 'near', {cupc: c})), lapG = partOf('laptop'), bagG = piece('backpack'), trayG = piece('tray'), mealG = piece('meal'), forkG = piece('fork'), teddyG = partOf('teddy'), strapG = partOf('strap'), dangleG = partOf('dangle');
  const letter = board(64, 64, x => { x.fillStyle = '#fff'; x.font = '800 54px "Baloo 2",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('z', 32, 32); });
  const guys = [], seats = [], seatAt = [], EMPTY = [2, 27, 56, 71];
  for (let r = 0, k = 0; r < ROWS; r++) COLS.forEach((x, col) => {
    const z = rowZ(r), i = r * 6 + col; seatAt.push(MX(x, 0, z)); if (EMPTY.includes(i)) return;
    const lap = Math.floor(k / 14), hw = CAST[(k * 5 + lap * 3) % 14], p = person(hw, lap ? CAST[(k * 3 + lap * 5 + 1) % 14] : hw, lap), seat = new T.Group(), rnd = rand((k + 3) * (k + 11) * 7919 + 13); rnd(); seat.position.set(x, 0, z); scene.add(seat);
    p.g.scale.setScalar(SCALE); p.g.position.set(0, BY, .01); seat.add(p.g);
    const work = k % 8 === 5 ? 'laptop' : 'read', prop = one(work === 'read' ? COVERS[k % 5] : lapG, planeMat, 0, work === 'read' ? .705 : .665, .232, seat); if (work === 'read') prop.rotation.x = -.8;
    const cup = one(CUPS[k % 3], shinyMat, 0, 0, 0, p.hold), zz = new T.Sprite(new T.SpriteMaterial({map: letter, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor}));      zz.scale.setScalar(.11); seat.add(zz);      // the lower alpha tells the shader: this moves, don't reuse old pictures here
    const g = {...p, p, npc: [hw, lap ? CAST[(k * 3 + lap * 5 + 1) % 14] : hw, lap], seat, x, z, row: r, col, win: col === 0 ? -1 : col === 5 ? 1 : 0, prop, cup, zz, work, head: hw, f: Array.from({length: 9}, rnd), o: k * 1.7, act: work, next: 0, since: 0, sip: 9 + k * 2.3 % 7, blink: .17 + k * .37 % .12, hop: -9, buckled: true, lamp: k % 8 === 3, stage: '', voice: voiceOf(hw, k), own: voiceOf(hw, k), teddy: k === 9 || k === 40};
    g.wears = g.npc.join(''); guys.push(g); seats[i] = g; k++;
  });
  /* neighbours share an armrest: both seats bring one, in exactly the same place. The left one is a hair thinner, otherwise the two flicker through each other */
  const slimArm = g => { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) if (p.getX(i) < -.225) p.setXYZ(i, p.getX(i) - n.getX(i) * .005, p.getY(i) - n.getY(i) * .005, p.getZ(i) - n.getZ(i) * .005); return g; };
  many(slimArm(piece('seat')), clothMat, seatAt, true, slimArm(piece('seat', 'far'))); { const f = fields[fields.length - 1]; f.sets.forEach(o => { o.renderOrder = -3; }); }      // what is in front gets drawn first, see applyView
  const folds = many(piece('fold'), planeMat, seatAt, false, piece('fold', 'far')).at;      // the folded up table on the back of every seat
  const seatBack = seatAt.map(m => [[-.19, .47, -.332], [.19, .47, -.332], [.19, 1.02, -.378], [-.19, 1.02, -.378]].map(q => V(...q).applyMatrix4(m)));
  { const c = board(64, 64, x => { x.clearRect(0, 0, 64, 64); const g = x.createRadialGradient(32, 32, 6, 32, 32, 32); g.addColorStop(0, 'rgba(8,10,34,.6)'); g.addColorStop(1, 'rgba(8,10,34,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }), g = new T.PlaneGeometry(.82, .86); g.rotateX(-PI / 2); many(g, new T.MeshBasicMaterial({map: c, transparent: true, depthWrite: false}), seatAt.map(m => m.clone().multiply(new T.Matrix4().makeTranslation(0, .004, 0)))); }     // soft shade under every seat

  /* things lying around */
  const rnd6 = rand(77), pick = (n, of) => Array.from({length: n}, () => Math.floor(rnd6() * of)).filter((v, i, a) => a.indexOf(v) === i), seatXZ = i => [COLS[i % 6], rowZ(Math.floor(i / 6))];
  const bagMat = std({roughness: .8}); { const at = pick(62, 84), o = many(piece('backpack', 'near', {bag: '#ffffff'}), bagMat, at.map(i => { const [x, z] = seatXZ(i); return MX(x + (rnd6() - .5) * .05, 0, z - .03, (rnd6() - .5) * .3).setPosition(x + (rnd6() - .5) * .05, 0, z - .03); }), true); at.forEach((_, i) => { o.at[i].col = C(['#e8806a', '#5bb8a6', '#e8b64c', '#7d8fe0', '#4a5a8f', '#d97b9b'][i % 6]); o.setColorAt(i, o.at[i].col); });
    const b = pick(46, 78); many(piece('bottle'), shinyMat, b.map(i => { const [x, z] = seatXZ(i); return MX(x + .147, .422, z - .388).multiply(new T.Matrix4().makeRotationX(-.16)).multiply(new T.Matrix4().makeRotationY(PI)).scale(V(.84, 1, .84)); }));      // in the free corner of the pocket, next to the safety card
    const w = [1, 4, 6, 7, 10, 12].flatMap((r, i) => [[r, 1], [(r + 2) % 13, -1]]); many(piece('coat'), coatMat, w.map(([r, s]) => MX(s * 2.226, 1.47, rowZ(r) + .375).multiply(new T.Matrix4().makeRotationY(-s * PI / 2)))); }
  const litter = (() => { const list = pick(40, 84).map((i, n) => { const [x, z] = seatXZ(i); return n % 2 ? MX(x + (rnd6() - .5) * .3, .028, z + .32, 0, 0).multiply(new T.Matrix4().makeRotationZ(1.45)) : MX(Math.sign(x) * (SH + 1.902), .803, z - .4 + rnd6() * .5); }), o = many(CUPS[0], planeMat, list); o.full = list.length; o.count = 0; return o; })();     // empty cups pile up over the hours

  /* ---- your seat: a little screen, a tray, something to write on, the call light ---- */
  const MYCOL = {aisle: 3, middle: 4, window: 5}, myZ = rowZ(MYROW), mine = () => seats[MYROW * 6 + (MYCOL[S.seat] || 5)]; let me = null, buddy = null;
  const screenM = (x, z) => new T.Matrix4().makeRotationX(-.1).multiply(new T.Matrix4().makeRotationY(PI)).setPosition(x, .8715, z - .4195), scr = new T.PlaneGeometry(.236, .15);
  const SCREEN = {morning: ['#5f78c8', '#ec9d86'], day: ['#4aa3ea', '#bfe6fb'], night: ['#3a2f68', '#d9785e'], midnight: ['#0a1440', '#2a4aa0'], blue: ['#0a1440', '#2a4aa0']};
  const paint = (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h), c = SCREEN[mode] || SCREEN.day; g.addColorStop(0, c[0]); g.addColorStop(1, c[1]); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.3)'; x.beginPath(); x.ellipse(w * .2, h * .98, w * .3, h * .16, 0, 0, 7); x.ellipse(w * .75, h * 1.02, w * .4, h * .22, 0, 0, 7); x.fill(); x.fillStyle = x.strokeStyle = '#fff'; x.textBaseline = 'middle'; };
  const idleTex = board(256, 164, (x, w, h) => { paint(x, w, h); x.fillStyle = '#d98a55'; beanPath(x, w / 2, h * .38, 27, .45); x.fill(); x.fillStyle = '#fff'; x.font = '800 30px "Baloo 2",sans-serif'; x.textAlign = 'center'; x.fillText('Bean Air', w / 2, h * .73); });
  const myTex = board(640, 408, (x, w, h) => { paint(x, w, h); const idle = S.phase === 'idle', now = Date.now(), k = idle ? 0 : S.over ? 1 : k01(1 - left(S, now) / (S.endAt - S.startAt));
    x.textAlign = 'left'; x.font = '800 40px "Baloo 2",sans-serif'; x.fillText(idle ? 'Boarding' : S.pausedAt ? 'Paused' : S.phase === 'focus' ? S.over ? 'Extra time' : 'In flight' : S.last ? 'Break ends soon' : 'Break', 36, 52); x.textAlign = 'right'; x.font = '800 34px "Nunito",sans-serif'; x.fillText(S.subject.trim().slice(0, 18), w - 36, 52);
    x.textAlign = 'center'; x.font = '800 150px "Baloo 2",sans-serif'; x.fillText(shownTime(now), w / 2, 178, w - 60);
    const a = 60, b = w - 60, y = 318, px = a + (b - a) * k, py = y - Math.sin(k * PI) * 34; x.lineWidth = 7; x.lineCap = 'round'; x.setLineDash([1, 17]); x.beginPath(); for (let i = 0; i <= 40; i++) x.lineTo(a + (b - a) * i / 40, y - Math.sin(i / 40 * PI) * 34); x.stroke(); x.setLineDash([]);
    for (const q of [a, b]) { x.beginPath(); x.arc(q, y, 11, 0, 7); x.fill(); }
    x.save(); x.translate(px, py); x.rotate(-Math.cos(k * PI) * .2); x.fillStyle = '#ffcf59'; x.beginPath(); x.moveTo(32, 0); x.lineTo(-14, -8); x.lineTo(-30, -26); x.lineTo(-24, 0); x.lineTo(-30, 26); x.lineTo(-14, 8); x.closePath(); x.fill(); x.fillRect(-10, -28, 13, 56); x.restore(); });
  const idleMat = glow('#fff', {map: idleTex}), myScreen = one(scr, glow('#fff', {map: myTex}), 0, 0, 0), screenAt = Array.from({length: ROWS * 6}, (_, i) => screenM(COLS[i % 6], rowZ(Math.floor(i / 6)))); const idles = many(scr, idleMat, screenAt); screenAt.forEach((_, i) => idles.setColorAt(i, C('#fff')));
  const tray = new T.Group(), items = {}, served = {}; scene.add(tray); one(trayG, planeMat, 0, 0, 0, tray, true); tray.position.set(0, .672, myZ + .395);
  /* what you order. You drink and eat it during the next flight, so slowly that you don't see it move: in the glass the drink sinks, from the plate one cookie after the other is gone */
  { const tint = (g, f) => { const p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) c.push(...f(p.getX(i), p.getY(i), p.getZ(i), i).toArray()); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g; }, spun = (l, n = 22) => new T.LatheGeometry(l.map(q => new T.Vector2(...q)), n);
    const drink = (k, wall, inner, liquid, straw) => { const g = items[k] = new T.Group(), a = C(wall), b = C(inner), l = C(liquid), top = l.clone().lerp(C('#ffffff'), .16); tray.add(g); g.position.set(.13, .044, .06); g.scale.setScalar(1.3); const cup = one(tint(spun([[0, -.034], [.021, -.034], [.024, -.03], [.0325, .044], [.0312, .0462], [.0292, .044], [.0213, -.026], [0, -.027]]), (x, y, z) => Math.hypot(x, z) > .0232 + (y + .03) * .115 - .0014 || y < -.029 ? a : b), shinyMat, 0, 0, 0, g, true), wet = one(tint(spun([[1, -.03], [.9, 0], [0, .0004]]), (x, y, z) => Math.hypot(x, z) > .8 ? l : top), shinyMat, 0, 0, 0, g, true); g.wet = wet; wet.receiveShadow = true; cup.castShadow = true;
      if (straw) one(tint(new T.TubeGeometry(new T.CatmullRomCurve3([V(-.012, -.022, .004), V(.012, .055, -.004), V(.016, .07, -.005), V(.034, .078, -.012)]), 14, .0036, 7), () => C(straw)), shinyMat, 0, 0, 0, g, true); g.fill = u => { const y = -.024 + .06 * u; wet.visible = u > .02; wet.position.y = y; wet.scale.set(.0217 + (y + .026) * .113, .1, .0217 + (y + .026) * .113); }; g.fill(1); };
    drink('water', '#cde9f6', '#eaf7fd', '#8dcdf0'); drink('tea', '#ff9d5c', '#fff3e2', '#8a5530'); drink('juice', '#ffdfae', '#fff1da', '#ffa63e', '#f07f6e');
    const g = items.cookie = new T.Group(), dough = C('#d9a05e'), rim = C('#c98a4a'), choc = C('#6b4030'); tray.add(g); g.position.set(.106, .0105, .035); one(tint(spun([[0, .002], [.05, .002], [.066, .01], [.07, .0125], [.0685, .0085], [.052, -.003], [0, -.003]], 30), () => C('#fbfbf6')), shinyMat, 0, 0, 0, g, true);
    const all = [[-.024, .013, -.016, 0], [.028, .0135, -.008, 1.9], [-.002, .0245, .012, 4]].map(([x, y, z, a]) => { const q = new T.Group(); g.add(q); q.position.set(x, y, z); q.rotation.set(.05, a, x * 2); one(tint(new T.SphereGeometry(1, 20, 10).scale(.034, .0085, .034), (x, y, z) => Math.hypot(x, z) > .029 ? rim : dough), shinyMat, 0, 0, 0, q, true); for (const [u, v] of [[.014, .01], [-.013, .012], [.002, -.016], [-.018, -.008], [.019, -.009]]) one(tint(new T.SphereGeometry(.0052, 7, 5), () => choc), shinyMat, u, .0065, v, q); return q; }), crumbs = [[-.03, .02], [.01, -.03], [.024, .018], [-.008, .004], [.036, -.012]].map(([x, z], i) => one(tint(new T.SphereGeometry(.0022 + i % 2 * .0012, 6, 4), () => i % 3 ? dough : choc), shinyMat, x, .004, z, g)); g.fill = u => { all.forEach((q, i) => { q.visible = u > i * .3 + .1; }); crumbs.forEach((c, i) => { c.visible = u < .95 - i * .16; }); }; g.fill(1);
    /* what a flight earned stands here until you take it: a bowl of beans, sometimes with a dessert that has a little star on it (the star you win).
       When the break ends and it is still there, the beans are green and the dessert lies in pieces for two minutes. Nothing here moves */
    { const on = (k, x, z) => { const q = served[k] = new T.Group(); q.position.set(x, .0078, z); q.visible = false; tray.add(q); return q; }, cream = C('#fbf8ef'), blue = C('#4a63d8'), gold = C('#ffc93a'), flan = C('#ffe2a0'), caramel = C('#c07a3a');
      const bowl = (k, cols) => { const q = on(k, -.075, -.01), c = cols.map(C); one(tint(spun([[0, 0], [.03, 0], [.037, .004], [.052, .03], [.055, .037], [.0525, .0375], [.049, .03], [.034, .0075], [0, .006]], 30), (x, y) => y > .0295 ? blue : cream), planeMat, 0, 0, 0, q, true); one(tint(spun([[.0495, .026], [.038, .029], [.02, .0325], [0, .033]], 24), () => c[1]), planeMat, 0, 0, 0, q);      /* from the rim inwards, so it faces up */
        for (let i = 0; i < 17; i++) { const a = i * 2.4, r = .006 + .037 * Math.sqrt(i / 17), b = one(tint(new T.SphereGeometry(1, 10, 7).scale(.0105, .006, .0068), () => c[i % 3]), planeMat, Math.cos(a) * r, .0355 - r * r * 3.2, Math.sin(a) * r, q); b.rotation.set(Math.sin(i * 5.1) * .35, a * 1.7, Math.cos(i * 3.3) * .3); } };
      bowl('fresh', ['#a9714a', '#8c5a3a', '#c08a5e']); bowl('bad', ['#8c9468', '#6f7852', '#a3a77c']);
      const plate = q => one(tint(spun([[0, .0005], [.026, .0005], [.034, .004], [.0335, .0055], [.025, .003], [0, .003]], 26), () => cream), planeMat, 0, 0, 0, q, true), star = (q, x, y, z, rx, rz) => { const sh = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 + PI / 2, r = i % 2 ? .0042 : .0095; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const m = one(tint(new T.ExtrudeGeometry(sh, {depth: .003, bevelEnabled: false}).translate(0, 0, -.0015), () => gold), planeMat, x, y, z, q, true); m.rotation.set(rx, 0, rz); };
      { const q = on('treat', -.005, .06); plate(q); one(tint(spun([[0, .003], [.022, .003], [.0235, .008], [.019, .022], [.016, .026], [0, .0265]], 24), (x, y) => y > .0205 ? caramel : flan), planeMat, 0, 0, 0, q, true); star(q, 0, .034, .002, -.35, 0); }
      { const q = on('broken', -.005, .06); plate(q); for (const [x, y, z, a, k] of [[-.009, .0085, .002, .4, 1], [.011, .0075, -.007, 2.1, .8], [.003, .006, .012, 4, .55]]) one(tint(new T.SphereGeometry(1, 12, 8).scale(.014 * k, .0065 * k, .011 * k), (u, v) => v > .002 * k ? caramel : flan), planeMat, x, y, z, q).rotation.set(.2, a, .25); star(q, .02, .0075, .016, -PI / 2 + .12, .6); } }
  }
  /* your little lamp: a small mushroom on the table. It glows when it is dark */
  const bulb = (() => { const g = new T.Group(), k = C('#e8c9a0'), spun = l => { const q = new T.LatheGeometry(l.map(v => new T.Vector2(...v)), 28), n = q.attributes.position.count; q.setAttribute('color', new T.Float32BufferAttribute(Array.from({length: n}, () => k.toArray()).flat(), 3)); return q; }, shade = one(spun([[.0, .062], [.034, .062], [.041, .066], [.0405, .074], [.034, .088], [.021, .099], [.008, .1035], [0, .104]]), new T.MeshStandardMaterial({color: '#fff0dc', roughness: .75, emissive: '#ffa860', emissiveMap: board(4, 64, (x, w, h) => { const f = x.createLinearGradient(0, h, 0, 0); f.addColorStop(0, '#fff'); f.addColorStop(.45, '#fff'); f.addColorStop(1, '#7a5040'); x.fillStyle = f; x.fillRect(0, 0, w, h); })}), 0, 0, 0, g, true); one(spun([[0, 0], [.026, 0], [.028, .003], [.026, .007], [.009, .01], [.0065, .018], [.0065, .05], [.009, .064]].reverse()), shinyMat, 0, 0, 0, g, true); g.position.set(-.03, .008, .07); tray.add(g); g.shade = shade; g.k = g.all = 0; return g; })(), shadeMat = lineLit(bulb.shade.material.clone());
  const LAMP = {foot: bulb.children[1].geometry, shade: bulb.shade.geometry}, lampAt = [[-.03, .07], [-.165, .07]].map(([x, z]) => Array.from({length: 84}, (_, i) => MX(COLS[i % 6] + x, .68, rowZ(Math.floor(i / 6) + 1) + .395 + z))), lampSets = [many(trayG, planeMat, Array.from({length: 84}, (_, i) => MX(COLS[i % 6], .672, rowZ(Math.floor(i / 6) + 1) + .395))), many(LAMP.foot, shinyMat, lampAt[0]), many(LAMP.shade, shadeMat, lampAt[0])].map(o => o.at); for (const l of lampSets) for (const e of l) e.hide = true;
  const lampK = new Float32Array(84), onCart = new T.Group(); for (const [g, m] of [[LAMP.foot, shinyMat], [LAMP.shade, shadeMat]]) { const o = new T.InstancedMesh(g, m, 4); [[-.13, .06], [-.03, .065], [.065, .06], [-.1, .235]].forEach(([x, z], i) => o.setMatrixAt(i, MX(x, 0, z))); o.frustumCulled = false; onCart.add(o); } onCart.visible = false;
  function lampsOut(dt) {                         // who has one, and how bright. Called a few times per second
    const dark = mode !== 'day' && mode !== 'morning'; if (!lampsOut.known) { lampsOut.known = true; if (S.asked === nightOf(Date.now()) && dark) for (const g of guys) if (wantsLamp(g)) g.glowAt = -1; }
    for (let i = 0; i < 84; i++) { const g = seats[i + 6], mineHere = g && g === mine() && !me; if (g && g.glowAt && !dark && lampK[i] < .02) g.glowAt = 0; const pt = g?.peer?.tray || ''; if (g) g.glow = mineHere ? S.desk && S.lamp : g.peer ? /lamp/.test(pt) : !!g.glowAt && clock > g.glowAt && g !== me && !g.you; const on = (!!g?.glow && (!g.peer || /lit/.test(pt)) || g && g === me && S.desk && S.lamp) && dark, table = !!g?.table?.visible, desk = table || !!g?.vase?.visible, e = lampAt[+(table || /bowl/.test(pt))][i];      /* a friend's lamp stands there when they have one, glows when theirs is on, and moves aside for the bowl like your own */
      if (lampSets[1][i].hide === !!g?.glow || g?.glow && (lampSets[0][i].hide !== desk || lampSets[1][i].m !== e)) { lampSets[0][i].hide = !g.glow || desk; for (const l of lampSets.slice(1)) { l[i].hide = !g.glow; l[i].m = e; l[i].c.setFromMatrixPosition(e).y += .06; } stale = true; }
      lampK[i] += ((on ? 1 : 0) - lampK[i]) * (still ? 1 : Math.min(1, dt * 1.4)); }
  }
  const wantsLamp = g => g.row > 0 && !g.peer && !g.you && g !== me && !g.party && !g.sleepy && !g.lamp && !g.walk && !g.reach && (g.f[2] * 7.3 + g.f[5] * 3.1) % 1 < .65;
  let snack = {of: 0, left: 1};
  const bowlOn = () => served.fresh.visible || served.treat.visible || served.bad.visible || served.broken.visible;
  function serveBowl() {                          // shows what the app says is on your tray. When it arrives you look down at it once
    const now = Date.now(), on = S.phase === 'break' && (S.bowl > 0 || S.treat > 0), bad = !on && S.rotAt > 0 && now >= S.rotAt && now - S.rotAt < 120000; if (on && !served.fresh.visible && !served.treat.visible && view === 'me') peek = clock;
    served.fresh.visible = on && S.bowl > 0; served.treat.visible = on && S.treat > 0; served.bad.visible = bad; served.broken.visible = bad && S.rotTreat > 0; return on || bad;
  }
  function sip() {                                // called now and then. The next break starts with an empty tray
    const k = Object.keys(items).find(q => items[q].visible); if (!k) return; if (S.phase === 'idle' || S.phase === 'break' && snack.of !== S.began) { items[k].visible = false; return; }
    if (S.phase === 'focus') snack.left = Math.min(snack.left, S.over ? 0 : 1 - k01(1 - left(S, Date.now()) / (S.endAt - S.startAt))); items[k].fill(snack.left);
  }
  const roseG = piece('rose'), dryG = (() => {      // the same rose after 2 days: brown, the head hangs down, the leaves too, and two petals lie next to the vase
    const g = piece('rose', 'near', {petal: '#8f4a42', petal2: '#6f3936', stem: '#7f8454', leaf: '#9a9560'}).clone(), p = g.attributes.position = g.attributes.position.clone(), n = g.attributes.normal = g.attributes.normal.clone(), Y0 = .15, L = .1, END = 2.25;
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const r = Math.hypot(x, z), bud = y > .232; if (!bud && r > .009) y -= (r - .009) * 1.5; else if (bud) { x *= .84; z *= .84; y = .232 + (y - .232) * .92; }
      if (y > Y0) { const u = Math.min(1, (y - Y0) / L), a = END * u, s = L / END, over = Math.max(0, y - Y0 - L), cx = s * (1 - Math.cos(a)) + over * Math.sin(a), cy = Y0 + s * Math.sin(a) + over * Math.cos(a), c = Math.cos(a), q = Math.sin(a), nx = n.getX(i), ny = n.getY(i); p.setXYZ(i, cx + x * c, cy - x * q, z); n.setXYZ(i, nx * c + ny * q, ny * c - nx * q, n.getZ(i)); } else p.setXYZ(i, x, y, z); }
    return g; })(), stemOf = o => { const g = o.clone(), i = g.index.array, y = roseG.attributes.position, keep = []; for (let k = 0; k < i.length; k += 3) if (Math.max(y.getY(i[k]), y.getY(i[k + 1]), y.getY(i[k + 2])) > .112) keep.push(i[k], i[k + 1], i[k + 2]); g.setIndex(keep); g.translate(0, -.12, 0); return g; }, stemG = stemOf(roseG), dryStemG = stemOf(dryG);
  const vase = (x, z, to) => { const g = new T.Group(), a = one(roseG, shinyMat, 0, 0, 0, g, true), b = new T.Group(); g.position.set(x, .008, z); to.add(g); g.add(b); one(dryG, shinyMat, 0, 0, 0, b, true); for (const [u, v, r] of [[.052, .034, .4], [.075, -.004, 2.1]]) { const q = new T.SphereGeometry(1, 12, 7).scale(.0125, .0022, .0095), c = [], k = C('#8f4a42'); for (let i = 0; i < q.attributes.position.count; i++) c.push(k.r, k.g, k.b); q.setAttribute('color', new T.Float32BufferAttribute(c, 3)); one(q, shinyMat, u, .0035, v, b).rotation.set(.1, r, .14); } g.dry = on => { a.visible = !on; b.visible = !!on; }; g.dry(false); return g; };
  const myRose = vase(-.14, .055, tray), myMeal = one(mealG, shinyMat, -.045, .009, 0, tray, true);
  const noteTex = board(512, 384, (x, w, h) => { x.fillStyle = '#fffaf0'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(120,150,210,.45)'; x.lineWidth = 2; for (let y = 66; y < h; y += 30) { x.beginPath(); x.moveTo(20, y); x.lineTo(w / 2 - 18, y); x.moveTo(w / 2 + 18, y); x.lineTo(w - 20, y); x.stroke(); } x.fillStyle = '#39425c'; x.font = '800 30px "Nunito",sans-serif'; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillText(S.subject.trim().slice(0, 13) || 'Notes', 26, 44);
    x.strokeStyle = '#4a5a8f'; x.lineWidth = 3; const rnd = rand(3); for (let y = 88; y < h - 20; y += 30) for (const a of [26, w / 2 + 24]) { if (a > 200 && y > 190 && y < 330) continue; let q = a; const e = a + 120 + rnd() * 80; while (q < e) { const l = 12 + rnd() * 26; x.beginPath(); x.moveTo(q, y); x.quadraticCurveTo(q + l / 2, y - 9, q + l, y); x.stroke(); q += l + 9; } } x.strokeStyle = '#e0605a'; x.strokeRect(w / 2 + 50, 206, 90, 90); x.beginPath(); x.arc(w / 2 + 95, 251, 28, 0, 7); x.stroke(); });
  const notes = [-1, 1].map(s => { const g = new T.PlaneGeometry(.078, .116), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * .5 + (s > 0 ? .5 : 0)); g.rotateX(-PI / 2); g.rotateY(PI); return new T.Mesh(g, new T.MeshStandardMaterial({map: noteTex, roughness: .9})); });
  const callLamp = one(new T.SphereGeometry(.014, 14, 10), glow('#8d97ad'), 0, 0, 0), callGlow = flare('#ffb03a', 0, 0, 0, .3);
  let noted = null;
  const hideFace = p => { p.neck.visible = false; if (p.collar) p.collar.visible = false; };      // you don't see your own face, and nothing you wear around your neck
  let mineAt = -1;
  function takeSeat() {                           // runs when the view or the seat changes
    if (me) { me.p.neck.visible = true; if (me.p.collar) me.p.collar.visible = true; } const on = view === 'me', g = mine(), x = COLS[g.col]; me = buddy = null;
    tray.visible = myScreen.visible = on; tray.position.x = x; myScreen.matrixAutoUpdate = false; myScreen.matrix.copy(screenM(x, myZ + GAP)); myScreen.matrix.elements[13] -= .0002; myScreen.matrix.elements[14] -= .001;
    if (mineAt >= 0) idles.setMatrixAt(mineAt, screenAt[mineAt]); mineAt = on ? (MYROW - 1) * 6 + g.col : -1; if (on) idles.setMatrixAt(mineAt, new T.Matrix4().makeScale(0, 0, 0)); idles.instanceMatrix.needsUpdate = true;      // the ordinary picture behind your own screen showed as a thin line above it
    callLamp.position.set(1.25 + (g.col - 4) * .12, 1.84 - (g.col - 4) * .02, myZ - .1 + .06); callGlow.position.copy(callLamp.position); callGlow.position.y -= .02;
    if (on) {
      me = g; buddy = seats[MYROW * 6 + (g.col === 4 ? 3 : 4)]; hideFace(g.p); if (g.walk) sitDown(g); if (g.reach) endReach(g); g.act = 'read'; g.next = 0; g.mealAt = 0; if (buddy.reach) endReach(buddy); if (buddy.walk) sitDown(buddy);
      notes.forEach((n, i) => { n.position.set((i ? -1 : 1) * .041, .0165, 0); n.rotation.z = (i ? -1 : 1) * .2; g.prop.add(n); }); if (g.work !== 'read') { g.work = 'read'; g.prop.wear(COVERS[0]); g.prop.position.y = .705; g.prop.rotation.x = -.8; } idleTex.redraw(); noteTex.redraw(); noted = S.subject;
    }
  }

  /* ---- what passengers do. Short activities, picked again and again ---- */
  const HEAD = V(0, 0, 0), LOOK = V(0, 0, 0), headOf = g => HEAD.set(g.seat.position.x, 1.05, g.seat.position.z), near2 = g => g.seat.position.distanceTo(eye), heard = g => view !== 'me' || g.seat.position.z < eye.z - .3, nearSound = (g, k, v = 1, reach = 4) => { if (heard(g) && near2(g) < reach) sfx(k, v, headOf(g).clone(), WHO[g.voice.who].f * g.voice.f * .7); }, nearSay = (g, line, v = 1, reach = 4) => heard(g) && near2(g) < reach ? say(g.voice, line, v, headOf(g).clone()) : null, laugh = g => GIGGLE[g.voice.who];
  const stageNow = () => S.last ? 'final' : S.phase, stageOf = g => g.peer ? g.peer.stage : stageNow(), SLEEPY = {morning: .2, day: .11, night: .2, midnight: .34, blue: .34}, LATE = {morning: 0, day: .04, night: .26, midnight: .34, blue: .34}, drowsy = () => { const m = bedtime() || mode !== 'midnight' && mode !== 'blue' ? mode : 'night'; return SLEEPY[m] + LATE[m] * wear; };      // the longer you study in the evening, the more of them fall asleep
  const seatOf = (g, d) => Math.floor((g.col + d) / 3) === Math.floor(g.col / 3) ? seats[g.row * 6 + g.col + d] : undefined;
  function choose(g) {
    const roll = Math.random(), stage = stageOf(g), go = (act, a, b) => { g.act = act; g.since = clock; g.next = clock + a + Math.random() * (b - a); };
    g.sleepy = g !== me && !g.peer && g.f[0] < drowsy(); const calm = g.peer && S.phase === 'focus';      // a friend on a break stays quiet while you study
    if (stage === 'focus' || stage === 'final') {
      if (!g.buckled) { g.buckled = true; if (!calm) nearSound(g, 'belt', .8); } g.cupAt = g.mealAt = 0;
      if (g === me) return go('read', 60, 90);
      if (g === buddy && !g.peer) { if (g.act === 'lean' || g.act === 'shoulder') return go('settle', 3, 3); if (roll < .16) return go('peek', 3, 4.5); if (roll < .16 + .12 + wear * .3 + (mode === 'day' ? 0 : .12)) return go('lean', 45, 90); return go(g.work, 25, 55); }
      if (g.sleepy) return go('nap', 60, 140); if (stage === 'final') return go('glance', 4, 8), void (g.glance = [(Math.random() - .5) * .8, 0]);
      if (g.act === g.work && roll < .22) { if (roll < .05 + wear * .06) return go('yawn', 2.6, 2.6); g.glance = [(Math.random() - .5) * 1.2, -.06]; return go(g.win ? 'gaze' : 'glance', 3, 6); }
      return go(g.work, 20, 50);
    }
    if (stage === 'break' && g.fresh) {           // the sign goes off: many unbuckle, some just stay as they are
      g.fresh = false; const stays = g !== me && !g.peer && (g.sleepy || g.f[1] < .36); if (g.peer) g.cupAt = clock + 4 + Math.random() * 20;
      if (!stays) { g.buckled = false; if (!calm) nearSound(g, 'belt', .8); if (g !== me && !calm && roll < .26) return go('stretch', 2.6, 2.6); } else if (!g.sleepy) return go(g.work, 25, 70);
    }
    if (g === me) return go('rest', 20, 30); if (g.act === 'shoulder') return go('settle', 3, 3);
    { const rest = left(S, Date.now()) / 1000; if (g === buddy && stage === 'break' && bedtime() && !g.peer && leant !== S.startAt && Date.now() - S.startAt > 30000 && rest > 90 && !g.mealAt && !g.cup.visible && !g.play && !cabin.call && fun.name() === '') { leant = S.startAt; g.cupAt = 0; const d = Math.min(80, rest - 40); return go('shoulder', d, d); } }      // once per break, only at midnight, never a friend
    if (g.sleepy) return go('nap', 30, 70);
    const pals = [-1, 1].map(d => seatOf(g, d)).filter(m => m && m !== me && !m.walk && !m.reach && !m.sleepy && !m.play && stageOf(m) === stage && !['chat', 'stretch', 'shoulder'].includes(m.act));
    if (pals.length && !calm && roll < (bedtime() ? .2 : .5)) { const m = pals[Math.floor(Math.random() * pals.length)]; go('chat', 9, 22); Object.assign(m, {act: 'chat', since: clock, next: g.next + .6, mate: g, lead: false}); g.mate = m; g.lead = true; return; }
    if (g.win && roll < .7) return go('gaze', 6, 14); if (roll < .86) return go(g.work, 14, 30);
    g.glance = [(Math.random() - .5) * 1.6, (Math.random() - .5) * .2]; go('glance', 3, 7);
  }
  const leafG = new T.PlaneGeometry(.08, .114); leafG.rotateX(-PI / 2); leafG.translate(.04, 0, 0); const paper = new T.MeshStandardMaterial({color: '#fffaf0', roughness: .9, side: T.DoubleSide});
  const leaves = Array.from({length: 5}, () => { const m = new T.Mesh(leafG, paper); m.visible = false; m.t0 = -9; return m; });
  function flipPage(g) { const l = leaves.find(q => clock - q.t0 > 1); if (l) { l.t0 = clock; l.g = g; g.prop.add(l); l.position.set(0, .012, 0); } }
  /* eyes slide over the face. They get there first, the head follows. While reading: along the line in small jumps, back, next line, and after five lines the page turns */
  const LINE = 5.2, lineOf = g => clock / LINE + g.o;
  function gaze(g, t, dt, hx, hy) {
    const e = g.p.open, on = g.act, k = 1 - Math.exp(-dt * 17), h = g.p.neck.rotation, quiet = S.phase === 'focus' || S.phase === 'idle' ? .3 : .85; let x = 0, y = 0; if (!e || still || !g.p.wink) return;
    if (clock > (g.eyeAt || 0)) { g.eyeAt = clock + 1.4 + Math.random() * (quiet < .5 ? 5 : 3); g.eye = Math.random() < .45 ? [0, 0] : [(Math.random() * 2 - 1) * quiet, (Math.random() - .5) * .6 * quiet]; }
    if (on === 'read' && g.prop.visible) { const q = lineOf(g) % 1, n = Math.floor(lineOf(g)) % 5; x = q > .95 ? .85 : .85 - 1.7 * Math.floor(q / .95 * 7) / 6; y = -.45 - .13 * n; }
    else if (on === 'laptop' && g.prop.visible) { x = Math.sin(Math.floor(t * .9 + g.o) * 2.4) * .5; y = -.4; }
    else { x = g.eye[0] + (hy - h.y) * 2.2; y = g.eye[1] - (hx - h.x) * 1.6; }
    e.x += (clampTo(x, 1) * .055 - e.x) * k; e.y += (clampTo(y, 1) * .03 - e.y) * k;
  }
  let leant = 0; const inTurn = g => (clock - g.since) / 2.7 + (g.lead ? 0 : 1), talking = g => g.act === 'chat' && Math.floor(inTurn(g)) % 2 === 0;
  function pose(g, t, dt) {                       // where head, arms and face want to be right now
    let hx = 0, hy = 0, hz = 0, L = 0, R = 0, Ly = 0, Ry = 0, shut = false, face = 'mouth', brow = 0; const o = g.o, eat = g.table?.visible && clock < g.eatTill, on = eat ? 'eat' : g.act, near = g.p.lod === 'near';
    if (g.play) return g.play; if (clock - (g.waveAt ?? -9) < 2.6) { const e = k01((clock - g.waveAt) / .35) * k01((g.waveAt + 2.6 - clock) / .35); return [-.04, clampTo(me && g !== me && g.row === me.row ? Math.sign(me.x - g.x) * .8 : 0, 1), Math.sin(t * 3) * .05, 0, -2.5 * e, 0, (.25 + Math.sin(t * 11) * .32) * e, false, 'happy', .035]; }      // a moment or a wave comes first
    if (on === 'read') { hx = .2; brow = -.018; hy = -((t * .2 + o) % 1 - .5) * .13; const f = leaves.find(l => l.g === g && clock - l.t0 < .8); if (f) { const e = Math.sin((clock - f.t0) / .8 * PI); R = -.14 * e; Ry = -.2 * e; } const line = Math.floor(lineOf(g)) % 5; if (!still && near && S.phase !== 'focus' && line < g.line) flipPage(g); g.line = line; }
    else if (on === 'laptop') { hx = .15; brow = -.01; hy = Math.sin(t * .3 + o) * .05; if (Math.sin(t * .6 + o) > -.4) { L = -Math.abs(Math.sin(t * 13 + o)) * .05; R = -Math.abs(Math.cos(t * 11 + o)) * .05; } }
    else if (on === 'eat') { const k = (t * .3 + o) % 1; hx = .14; if (k < .34) { const e = Math.sin(k / .34 * PI) ** .8; R = -1.12 * e; Ry = -.34 * e; hx = mixTo(hx, .02, e); if (e > .75) face = 'talk'; } else if (k < .8) { face = Math.sin(t * 13) > 0 ? 'talk' : 'mouth'; if (face === 'talk') brow = .008; } if (g.fk !== (k < .34) && (g.fk = k < .34) && near) nearSound(g, 'fork', 1, 3.4); }
    else if (on === 'nap') { shut = true; hx = .2 + Math.sin(t * 1.1 + o) * .025; hz = -(g.win || (g.col % 2 ? 1 : -1)) * .24; const k = (t / 11 + o) % 1; if (k < .07) hx += Math.sin(k / .07 * PI) * .14; if (g.f[2] < .3) face = 'talk'; }
    else if (on === 'lean') { const e = k01((clock - g.since) / 16), s = Math.sign(me ? me.x - g.x : 1); shut = e > .25; hx = .12 + .1 * e; hz = -s * .46 * e; g.tip = -s * .13 * e; }     // your neighbour slowly nods off towards you
    else if (on === 'shoulder') { const f = x => x * x * (3 - 2 * x), q = clock - g.since, e = f(k01(q / 11)), s = Math.sign(me ? me.x - g.x : 1), dip = q < 9 ? Math.max(0, Math.sin(q * 1.9)) * .1 * (1 - q / 9) : 0; shut = q > 2.5; hx = .1 + .06 * e + dip + Math.sin(t * 1.1 + o) * .012; hz = -s * .3 * e; g.tip = -s * .33 * e; g.to = e; }
    else if (on === 'settle') { const e = Math.sin(k01((clock - g.since) / 3) * PI); L = R = -.5 * e; hx = -.12 * e; brow = .03 * e; hy = Math.sin(t * 2) * .1; }
    else if (on === 'peek') { const s = Math.sign(me ? me.x - g.x : 1); hy = s * .72; hx = .26; brow = .03; }
    else if (on === 'yawn') { const e = Math.sin(k01((clock - g.since) / 2.6) * PI); hx = -.14 * e; shut = e > .45; if (e > .4) face = 'yawn'; brow = .05 * e; if (g.f[3] > .4) { R = -1.15 * e; Ry = -.3 * e; } }
    else if (on === 'gaze') { hy = g.win * 1.05 + Math.sin(t * .4 + o) * .08; hx = -.03; brow = .012; }
    else if (on === 'glance') { [hy, hx] = g.glance; brow = .02; }
    else if (on === 'chat') { hy = Math.sign(g.mate.x - g.x) * .82; if (talking(g)) { hx = .02 + Math.sin(t * 7 + o) * .045; hz = Math.sin(t * 2.3 + o) * .05; const w = -.5 - Math.sin(t * 3.1 + o) * .3; if (g.cup.visible) L = w; else R = w; face = (!loud.includes(g) || clock < (g.saying || 0)) && Math.sin(t * 19 + o) > .1 ? 'talk' : 'mouth'; brow = .025 + Math.sin(t * 2.1 + o) * .02; } else { hx = Math.max(0, Math.sin(t * 3.6 + o)) * .06; hz = .05; if ((t * .21 + o) % 1 < .45) face = 'happy'; brow = .02; } }
    else if (on === 'stretch') { const e = Math.sin(k01((clock - g.since) / 2.6) * PI); L = R = -2.45 * e; Ly = Ry = .85 * Math.sqrt(e) * (1 - e * .45); hx = -.22 * e; shut = e > .5; if (e > .55) face = 'yawn'; brow = .05 * e; }
    else { hy = Math.sin(t * .3 + o) * .25; hx = Math.sin(t * .5 + o) * .03; }
    if (g.head === 'phones' && !shut && S.phase === 'break' && !eat) hx += Math.max(0, Math.sin(t * 6.3)) * .05;                 // enjoys the music
    if (g.cup.visible && !shut && g !== me) { const k = (t + o * 3) % g.sip; if (k < 1.9) { const e = Math.sin(k / 1.9 * PI) ** .7; R = -1.2 * e; Ry = -.3 * e; hx = mixTo(hx, -.1, e); hy *= 1 - e; hz *= 1 - e; if (e > .5) face = 'mouth'; } }
    if (g.watch && clock < g.watch.till && !shut) { const w = g.watch.p, dx = w.x - g.x, dz = w.z - g.z, y = w.y - 1.05; hy = clampTo(Math.atan2(dx, Math.max(.12, dz)), 1.15); hx = clampTo(-Math.atan2(y, Math.hypot(dx, dz) + .3), .5); hz = 0; if (g.watch.happy) face = 'happy'; brow = .03; }
    if (clock - g.hop < 1.6) face = 'happy';
    if (on !== 'lean' && on !== 'shoulder') g.tip = 0; if (on !== 'shoulder') g.to = 0; return [hx, hy, hz, L, R, Ly, Ry, shut, face, brow];
  }

  /* ---- going to the toilet: walk there, wait in line, close the door, sometimes flush, walk back. Only while the cart is parked ---- */
  let strollAt = 0; const strollers = () => guys.filter(g => g.walk), LANE = .15;
  const turn = (o, to, k) => { let d = (to - o.rotation.y) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; o.rotation.y += d * k; };
  function leaveLine(g) { const w = g.walk; if (!w) return; const i = w.e.q.indexOf(g); if (i >= 0) w.e.q.splice(i, 1); if (w.lav) { w.lav.busy = null; w.lav.want = 0; w.lav = null; } }
  function sitDown(g) { leaveLine(g); g.walk = null; g.p.stand(false); g.seat.position.set(g.x, 0, g.z); g.seat.rotation.y = 0; g.seat.visible = true; g.p.g.scale.setScalar(SCALE); g.p.g.position.set(0, BY, .01); g.next = clock + 1 + Math.random() * 3; g.act = 'rest'; }
  function stroll(g, dt, t) {
    const w = g.walk, e = w.e, P = g.seat.position, hurry = S.phase === 'break' && !S.last ? 1 : 2.3, up = -g.p.foot * TALL, k7 = 1 - Math.exp(-dt * 7), side = Math.sign(g.x), back = e.dir > 0 ? PI : 0; w.k += dt * hurry; let moving = false, dance = 0;
    const rise = k => { P.x = mixTo(g.x, side * .1, k01(k * 1.4 - .4)); g.p.g.position.y = mixTo(BY, up, k) + Math.sin(k * PI) * .13; g.p.g.scale.setScalar(mixTo(SCALE, TALL, k)); g.p.stand(k > .35); };
    const go = (x, z, v = .9) => { const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz), s = v * hurry * dt; moving = d > .02; if (d > .04) turn(g.seat, Math.atan2(dx, dz), k7); if (d <= s) { P.x = x; P.z = z; return true; } P.x += dx / d * s; P.z += dz / d * s; return false; };
    if (hurry > 1 && ['go', 'wait', 'door'].includes(w.at)) { leaveLine(g); w.at = 'back'; }
    if (w.at === 'up') { rise(k01(w.k / .9)); if (w.k > .5) turn(g.seat, back, k7); if (w.k > .9) w.at = 'go'; }
    else if (w.at === 'go') { const z = slotZ(e, e.q.length); go(LANE, z); if (Math.abs(P.z - z) < .3) { e.q.push(g); w.at = 'wait'; w.k = 0; } }
    else if (w.at === 'wait') {
      const i = e.q.indexOf(g), there = go(LANE, slotZ(e, i), .6), free = e.lavs.find(l => !l.busy); if (there) { turn(g.seat, back + Math.sin(t * .35 + g.o) * .5, k7 * .3); if (w.k > 7) dance = .5 + .5 * Math.sin(t * .7 + g.o); }
      if (i === 0 && there && free) { e.q.shift(); free.busy = g; free.want = 1; w.lav = free; w.at = 'door'; w.k = 0; sfx('door', .8, free.at); }
    }
    else if (w.at === 'door') { if (w.lav.k > .7) { if (w.half ? go(w.lav.inn.x, w.lav.inn.z, .75) : go(w.lav.out.x, w.lav.out.z, .75)) { if (!w.half) w.half = true; else { w.at = 'in'; w.k = 0; w.half = false; w.stay = 9 + Math.random() * 9; w.flush = Math.random() < .75; w.lav.want = 0; } } } }
    else if (w.at === 'in') { if (w.lav.k < .05 && g.seat.visible) { g.seat.visible = false; sfx('door', .6, w.lav.at); } if (hurry > 1) w.stay = Math.min(w.stay, w.k + 1.5); if (w.k > w.stay && !w.did) { w.did = true; if (w.flush) { sfx('flush', .7, w.lav.at); if (Math.random() < .7) setTimeout(() => sfx('tap', .8, w.at0), 1700); } } if (w.k > w.stay + 2.6) { w.at = 'out'; w.lav.want = 1; g.seat.visible = true; sfx('door', .7, w.lav.at); } }
    else if (w.at === 'out') { if (w.lav.k > .7 && go(w.lav.out.x, w.lav.out.z, .75)) { leaveLine(g); w.at = 'back'; } }
    else if (w.at === 'back') { const past = e.dir > 0 ? P.z < e.z : P.z > e.z; if (past) go(-LANE, e.z); else if (go(-LANE, g.z)) { w.at = 'down'; w.k = 0; } }
    else { rise(1 - k01(w.k / .9)); if (w.k < .5) P.x = mixTo(-LANE, side * .1, k01(w.k * 2.5)); turn(g.seat, 0, 1 - Math.exp(-dt * 9)); if (w.k > .9) return sitDown(g); }
    const stood = !['up', 'down'].includes(w.at), s = moving ? Math.sin(t * 8.5 * Math.sqrt(hurry)) : 0, d = dance ? Math.sin(t * 7) * dance : 0; g.p.steps?.forEach((l, i) => l.rotation.x = (i ? 1 : -1) * s * .5 + (d ? (i ? d : -d) * .16 : 0));
    g.p.arms.forEach((a, i) => a.rotation.set(mixTo(a.rotation.x, moving ? .72 + (i ? -1 : 1) * s * .4 : dance ? .5 : .7, .4), 0, 0)); if (stood) { g.p.g.position.y = up + Math.abs(moving ? s : d) * .012; g.p.g.scale.setScalar(TALL); }
    const h = g.p.neck.rotation; h.x += (0 - h.x) * k7; h.z += (0 - h.z) * k7; h.y += ((w.at === 'wait' ? Math.sin(t * .8 + g.o) * .5 : 0) - h.y) * k7; g.p.setFace('mouth'); if (g.p.brows) g.p.brows.position.y = dance ? .035 : 0;
  }
  const canGo = g => { const gap = seatOf(g, g.col < 3 ? 1 : -1); return (g.col === 2 || g.col === 3 || (g.col === 1 || g.col === 4) && gap === undefined) && g !== me && g !== buddy && !g.peer && !g.you && !g.play && !g.party && !g.walk && !g.reach && !g.sleepy && !g.buckled && !g.mealAt && !g.glow && !['stretch', 'chat'].includes(g.act); };
  function sendSomeone() {
    const front = view === 'me', all = guys.filter(g => canGo(g) && (!front || g.row !== MYROW)); if (!all.length || strollers().length >= 6) return; const g = all[Math.floor(Math.random() * all.length)], e = ends[front && g.row < 7 ? 1 : 0];
    g.walk = {at: 'up', k: 0, e, at0: e.lavs[0].at}; g.act = 'rest';
  }

  /* ---- someone gets a bag out of the bin: climbs on the seat, opens it, rummages, closes it ---- */
  const HINGE = PLANE.bin.hinge, openBin = new T.Group(), flap = new T.Group(); scene.add(openBin); openBin.visible = false; one(piece('binopen'), planeMat, 0, 0, 0, openBin, true); openBin.add(flap); flap.position.set(HINGE[0], HINGE[1], 0); one(piece('bindoor'), planeMat, -HINGE[0], -HINGE[1], 0, flap, true);
  let reaching = null, reachAt = 0; const swapBin = (g, on) => { const b = binAt.get(Math.sign(g.x) * 100 + g.row); b.hide = on; stale = true; openBin.visible = on; openBin.scale.x = Math.sign(g.x); openBin.position.z = rowZ(g.row) - .1; flap.rotation.z = 0; };
  function endReach(g) { swapBin(g, false); g.reach = 0; reaching = null; g.p.stand(false); g.seat.position.x = g.x; g.p.g.position.set(0, BY, .01); g.p.g.scale.setScalar(SCALE); g.act = 'rest'; g.next = clock + 6; }
  function reachBin(g, dt, t) {
    const k = (g.reach += dt), up = -g.p.foot * TALL + .515, e = k01(k / 1) * (1 - k01((k - 6.6) / 1)), s = Math.sign(g.x), open = k01((k - 1.7) / .7) * (1 - k01((k - 5.4) / .8)), hands = k01((k - 1.1) / .5) * (1 - k01((k - 6.1) / .5)), bag = k > 4.1;
    g.p.stand(e > .4); g.p.g.position.y = mixTo(BY, up, e) + Math.sin(e * PI) * .04; g.p.g.position.z = mixTo(.01, .0, e); g.p.g.scale.setScalar(mixTo(SCALE, TALL, e)); g.seat.position.x = g.x - s * .05 * e; flap.rotation.z = -1.35 * open * (3 - 2 * open) * open;
    if (!g.b1 && k > 1.6) { g.b1 = 1; sfx('latch', .8, V(g.x, 1.9, g.z)); } if (g.b1 === 1 && k > 6.1) { g.b1 = 2; sfx('latch', 1, V(g.x, 1.9, g.z)); }
    const j = k > 2.4 && k < 4 ? Math.sin(t * 9) * .12 : 0; g.p.arms.forEach((a, i) => { a.rotation.x = -(bag ? 1.2 : 2.6) * hands + (i ? j : -j); a.rotation.y = (i ? -1 : 1) * (bag ? .1 : 0); }); const h = g.p.neck.rotation; h.x = -.42 * hands * (bag ? .3 : 1); h.y = -s * .35 * hands; h.z = 0;
    g.p.steps?.forEach(l => l.rotation.x = 0); g.bag = g.bag || new T.Mesh(bagG, planeMat); if (bag && !g.bag.parent) { g.seat.add(g.bag); g.bag.castShadow = true; g.bag.layers.enable(1); } g.bag.visible = bag; g.bag.position.set(0, mixTo(.68, 1.32, hands * e), .3);
    if (k > 7.6) { endReach(g); g.bagTill = clock + 14; g.b1 = 0; g.bag.position.set(0, .64, .2); }
  }

  /* ---- the attendant: serves row by row with the cart, comes on foot when you call ---- */
  const crew = new T.Group(), body = new T.Group(), lady = person('crew', 'crew', 0), LS = .265, HOME = END + .92; scene.add(crew); crew.add(body); lady.setLod('near'); lady.stand(true); lady.g.scale.setScalar(LS); lady.g.position.y = -lady.foot * LS; body.add(lady.g);
  const cart = one(piece('cart'), shinyMat, 0, 0, .68, crew, true), PARK = V(.78, 0, END + 1.0); cart.add(onCart); onCart.position.set(0, .842, 0);
  const job = cabin.job = {at: 'home', kind: 'drinks', z: HOME, cart: false, stop: 0, wait: 0, next: 0, item: '', round: 0, k: 0};
  const youAt = () => ({x: COLS[mine().col], z: myZ, stop: myZ + .44});      // she always comes to your seat
  const HER = voiceOf('crew', 3), HELLO = {4: ['here you go', 'enjoy it', 'there you are'], 6: ['hello, what can i bring you?', 'hi, how can i help you?', 'hello, how is your flight?']}, speak = (g, n) => { const l = HELLO[n], s = say(HER, l[Math.floor(Math.random() * l.length)], .4, V(crew.position.x, 1.1, job.z)); lady.talk = clock + (s ? s.buffer.duration : n * .15); };
  cabin.ear = p => { const q = p.clone().applyMatrix4(cam.matrixWorldInverse); return [q.x, q.y, q.z]; };
  cabin.info = () => renderer.info.render; cabin.strolling = () => strollers().length; cabin.lines = () => ends.map(e => e.q.length); cabin.lavs = () => lavs.map(l => !!l.busy); cabin.unbuckled = () => guys.filter(g => !g.buckled).length; cabin.guys = guys; cabin.snap = () => { picAt = 0; look.at = 0; }; cabin.mirror = () => +look.k.toFixed(2); cabin.post = () => post && [post.on, post.off];      // for the tests
  cabin.ring = () => { cabin.call = 'coming'; }; cabin.snack = () => Object.keys(items).find(q => items[q].visible) || ''; cabin.order = k => { job.item = k; job.wait = 2.6; snack = {of: S.began, left: 1}; items[k].fill(1); items[k].visible = true; for (const q in items) if (q !== k) items[q].visible = false; if (view === 'me') peek = clock; speak(lady, 4); };
  cabin.lamp = on => { giveLamp(S, Date.now(), on); job.ask = 0; job.item = 'lamp'; job.wait = 2.8; if (job.more) { job.item = ''; job.wait = 16; job.more = false; } S.msg = on ? 'you got a little lamp' : 'ok no lamp'; if (on) { sfx('clink', .8); peek = clock; } offer(job.item); speak(lady, 4); save(); showSettings(); render(); };
  let peek = -9, loud = [], fun = {name: () => '', blocks: () => false, step() {}, plan() {}, stop() {}};                       // loud: the two chatting passengers you can hear, always the closest ones
  function serve(row) {
    for (const g of guys) if (g.row === row) {
      const at = clock + .4 + Math.random() * 1.8;
      if (job.kind === 'lamp') { if (wantsLamp(g)) g.glowAt = at; } else if (job.kind === 'collect') { g.mealEnd = at; g.cupAt = 0; } else if (g.sleepy || g.party || g.act === 'shoulder' || stageOf(g) !== 'break') continue; else if (job.kind === 'meal') { g.mealAt = at; g.mealEnd = 1e9; g.eatTill = at + 45 + Math.random() * 60; } else if (g !== me) g.cupAt = at;
    }
  }
  function attendant(dt, t) {
    const asking = job.kind === 'lamp' && (job.at === 'serve' || job.at === 'ask' || job.ask), brk = S.phase === 'break' && (!S.last || asking), len = S.endAt - S.startAt, rest = S.phase === 'break' ? left(S, Date.now()) : 0, go = (z, v) => { const d = z - job.z, s = still ? 99 : v * dt; job.z = Math.abs(d) <= s ? z : job.z + Math.sign(d) * s; return job.z === z; };
    if (job.ask && (!brk || job.ask !== S.began)) { giveLamp(S, Date.now(), null); S.msg = 'your lamp is on the table, tap it to turn it on'; job.ask = 0; cabin.call = ''; job.at = 'back'; save(); showSettings(); render(); }      // no answer until the end: it stays there switched off, and she doesn't stand next to you while you study
    if (!brk) { cabin.call = ''; if (job.at !== 'home') job.at = 'back'; if (S.phase !== 'break') { job.round = 0; job.meals = false; } job.next = clock + 1e6; }
    else if (job.next > clock + 9e5) job.next = clock + Math.min(42, rest / 1000 * .14);                                                       // give people a moment to get up first
    let dir = 0, face = null, moving = true; job.wait -= dt;
    if (job.at === 'home') {
      moving = false; job.cart = false; const collect = job.meals && rest < Math.max(MIN * 2.6, len * .3);
      if (brk && job.party) job.at = 'bring'; else if (brk && cabin.call) job.at = 'to'; else if (brk && clock > job.next && !strollers().length && rest > 45000 && lampDue(S, Date.now(), lightMode(), SUN.dark(Date.now()))) { job.at = 'serve'; job.kind = 'lamp'; job.cart = true; job.quick = rest < 100000; job.stop = job.lit === S.asked + nightOf(Date.now()) ? -1 : ROWS - 1; } else if (brk && (clock > job.next || collect) && !strollers().length && rest > 75000) { job.at = 'serve'; job.kind = collect ? 'collect' : job.meals ? 'drinks' : len >= 9.5 * MIN && rest > 6 * MIN ? 'meal' : 'drinks'; job.cart = true; job.stop = ROWS - 1; if (job.kind === 'meal') job.meals = true; if (collect) job.meals = false; }
      else { face = PI + Math.sin(t * .23) * .35; }
    }
    else if (job.at === 'serve') {
      if (job.kind === 'lamp' && S.last) job.stop = -1;
      if (cabin.call && job.stop >= 0) job.at = 'to';
      else if (job.wait > 0) { moving = false; face = Math.sin(t * 1.3) > 0 ? 1.25 : -1.25; }
      else if (job.stop < 0) { job.at = 'back'; if (job.kind === 'lamp') { job.lit = S.asked + nightOf(Date.now()); if (S.desk) { S.asked = nightOf(Date.now()); save(); } else job.at = 'ask'; } }      // you are the last one, so she can wait at your seat as long as you want
      else if (go(rowZ(job.stop) + .12, .62)) { serve(job.stop); job.stop--; job.wait = job.kind === 'meal' ? 3 : job.kind === 'lamp' && job.quick ? .6 : 2.2; sfx('clink', .8, V(0, .9, job.z + .6)); if (Math.random() < .3) speak(lady, 4); }
    } else if (job.at === 'ask') { const y = youAt(); dir = Math.sign(y.stop - job.z); if (go(y.stop, .8)) { job.at = 'here'; job.ask = S.began; job.askAt = clock; job.item = ''; job.more = !!cabin.call; cabin.call = 'here'; speak(lady, 6); if (S.view !== 'me' && $('shop').hidden) { S.view = 'me'; cabin.setView(); showView(); save(); } } }
    else if (job.at === 'to') { const y = youAt(); dir = Math.sign(y.stop - job.z); if (go(y.stop, job.cart ? .8 : 1.25)) { job.at = 'here'; job.wait = 16; job.item = ''; cabin.call = 'here'; speak(lady, 6); if (S.view !== 'me') { S.view = 'me'; cabin.setView(); showView(); save(); } } }      // and then you are in your seat too
    else if (job.at === 'bring') { if (!job.party) job.at = 'back'; else { dir = Math.sign(job.party.z + .5 - job.z); if (go(job.party.z + .5, 1.1)) job.at = 'sing'; } }
    else if (job.at === 'sing') { moving = false; if (!job.party) job.at = 'back'; else face = Math.atan2(job.party.x - crew.position.x, job.party.z - job.z); }
    else if (job.at === 'here') { moving = false; const y = youAt(); face = Math.atan2(y.x - crew.position.x, y.z - job.z); if (job.wait < 0 && !job.ask) { cabin.call = ''; job.at = job.cart && job.kind !== 'lamp' || job.stop >= 0 && job.cart ? 'serve' : 'back'; job.wait = 0; } }
    else { dir = -1; if (go(HOME, brk ? (job.cart ? .85 : 1.2) : 1.9)) { job.at = 'home'; job.next = clock + 38 + Math.random() * 20; } }
    onCart.visible = job.kind === 'lamp' && job.cart; crew.position.z = job.z; job.k += ((job.cart ? 1 : 0) - job.k) * (still ? 1 : 1 - Math.exp(-dt * 4)); cart.position.set(mixTo(PARK.x - crew.position.x, 0, job.k), 0, mixTo(PARK.z - job.z, .68, job.k)); cart.rotation.z = shake * .02;
    const pass = strollers().find(g => g.seat.visible && Math.abs(g.seat.position.z - job.z) < 1.1), k = still ? 1 : 1 - Math.exp(-dt * 6); crew.position.x = mixTo(crew.position.x, job.at === 'home' ? -.42 : pass ? -Math.sign(pass.seat.position.x || 1) * .17 : 0, job.at === 'home' || !moving ? k : k * .6);
    turn(body, face !== null ? face : !job.cart && dir < 0 ? PI : 0, k);                                                                      // with the cart she walks backwards instead of turning
    const s = moving ? Math.sin(t * (job.cart ? 6 : 8)) : 0; lady.steps.forEach((l, i) => l.rotation.x = (i ? 1 : -1) * s * .32); lady.g.position.y = -lady.foot * LS + Math.abs(s) * .012;
    const hand = job.at === 'here' ? (job.item ? -.45 : -.2) : job.at === 'home' ? -.35 - Math.sin(t * 1.6) * .15 : job.at === 'serve' && !moving ? -.35 - Math.sin(t * 3) * .2 : 0; lady.arms.forEach((a, i) => a.rotation.x = mixTo(a.rotation.x, job.cart && moving ? -.3 : hand ? (i ? hand : job.at === 'home' ? -.4 : 0) : job.cart ? -.3 : .7 + (i ? -1 : 1) * s * .4, k));
    if (job.party) lady.arms.forEach((a, i) => { a.rotation.x = job.sing ? -.3 : -.02; a.rotation.y = job.sing ? (i ? 1 : -1) * (.14 + Math.sin(clock * 10.1) * .12) : 0; }); else lady.arms.forEach(a => { a.rotation.y = 0; });
    lady.neck.rotation.x = mixTo(lady.neck.rotation.x, job.at === 'here' ? .12 + Math.sin(t * 2) * .03 : job.at === 'home' ? .16 : .03, k); lady.neck.rotation.z = job.at === 'here' ? .07 : 0; lady.shut.visible = t % 4.3 > 4.18; lady.open.visible = !lady.shut.visible;
    lady.setFace(job.sing ? Math.sin(clock * 14) > 0 ? 'talk' : 'happy' : clock < (lady.talk || 0) ? Math.sin(clock * 21) > 0 ? 'talk' : 'mouth' : job.at === 'here' ? 'happy' : 'mouth'); lady.brows.position.y = job.at === 'here' ? .03 : 0;
    if (moving && job.cart && Math.random() < dt * 5) sfx('cart', .5, V(0, .3, job.z + .6));
  }

  /* ---- light: one palette per time of day, eased every frame. n = [sky light, ceiling light, lamps, reflections, sun or moon, reading lights] ---- */
  const hemi = new T.HemisphereLight(), key = new T.DirectionalLight(), sun = new T.DirectionalLight(); scene.add(hemi, key, key.target, sun, sun.target);
  key.position.set(.7, 7, MID + 1.6); key.target.position.set(0, 0, MID); key.castShadow = true; Object.assign(key.shadow.camera, {left: -2.6, right: 2.6, top: LEN / 2 + .3, bottom: -LEN / 2 - .3, near: 5.15, far: 9}); key.shadow.mapSize.set(1024 / SMALL, 4096 / SMALL); key.shadow.normalBias = .025; key.shadow.radius = 5;
  sun.castShadow = true; Object.assign(sun.shadow.camera, {left: -LEN / 2 - 1, right: LEN / 2 + 1, top: 3.2, bottom: -2.6, near: 1, far: 17}); sun.shadow.mapSize.set(4096 / SMALL, 1024 / SMALL); sun.shadow.normalBias = .02; sun.shadow.radius = 3; sun.target.position.set(.3, 1, MID); sun.shadow.autoUpdate = key.shadow.autoUpdate = false;
  const RAY = V(-1, -.46, -.3), LOW = {morning: [.22, .08], day: [.4, .12], night: [.05, .05], midnight: [.32, .09], blue: [.32, .09]}, low = [...LOW[mode]], aimSun = () => { const z = mixTo(-.4, .45, wear), h = Math.sin((wear + .15) * PI); RAY.set(-1, -Math.hypot(1, z) * (low[0] + low[1] * h), z).normalize(); sun.position.copy(sun.target.position).addScaledVector(RAY, -9); };      // over the hours the sun wanders along the plane
  aimSun();
  const lamps = [.6, -4.8, -10.2, -16].map((z, i) => { const p = new T.PointLight(0xffffff, 1, i === 3 ? 5 : 8, 1.7); p.position.set(0, i === 3 ? 2 : 2.1, z); scene.add(p); return p; }), spots = [0, 1, 2].map(() => { const s = new T.SpotLight('#ffcf96', 0, 2.4, .4, .8, 1); scene.add(s, s.target); return s; });
  const KEYS = ['sky', 'ground', 'key', 'lamp', 'ceil', 'fog', 'strip', 'sun'], PAL = {
    day:      {sky: '#eef3ff', ground: '#bcb0ac', key: '#fff4e2', lamp: '#fff3e2', ceil: '#fffdf6', fog: '#b8cdec', strip: '#fff6e0', sun: '#ffe2ae', n: [.76, .48, .22, .56, 1.45, 0], x: [.7, .44, .18, .55, 6.5, 0]},
    night:    {sky: '#8f7fb4', ground: '#4a3a4c', key: '#ffb27a', lamp: '#ffae66', ceil: '#c9824a', fog: '#2a2344', strip: '#ffc27a', sun: '#ffab62', n: [.34, .22, .5, .15, .55, 1], x: [.27, .17, .6, .16, 4.3, 1.5]},
    morning:  {sky: '#ffd0d6', ground: '#b08796', key: '#ffd6bc', lamp: '#ffc2a0', ceil: '#ffc4b2', fog: '#d3a5b6', strip: '#ff8f8a', sun: '#ffb98c', n: [.58, .34, .32, .3, .9, 0], x: [.52, .32, .28, .3, 5.4, 0]},
    midnight: {sky: '#6a5a78', ground: '#2a1c20', key: '#ff9d58', lamp: '#b87a48', ceil: '#2a1a12', fog: '#08070e', strip: '#b0733f', sun: '#8ea6dc', n: [.13, .07, .13, .08, .26, .55], x: [.085, .045, .1, .06, 1.2, 1.3]},
    blue:     {sky: '#0a2cc0', ground: '#04107a', key: '#1030d0', lamp: '#0a26c8', ceil: '#050f66', fog: '#030a3c', strip: '#1448e8', sun: '#5a7de0', n: [.27, .1, .15, .08, .25, .25], x: [.3, .08, .3, .05, 1.8, .7]}},
    GLOW = {day: [0, 0], morning: [.75, .8], night: [0, 0], midnight: [.24, .22], blue: [1.7, 1.9]};      // how much light the strips give: above the lockers, along the wall
  for (const p of Object.values(PAL)) for (const k of KEYS) p[k] = C(p[k]);
  const cur = {n: [...PAL.day.n], rim: 1, glass: 0, lines: [0, 0]}; for (const k of KEYS) cur[k] = PAL.day[k].clone();
  const shine = () => new T.ShaderMaterial({vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, uniforms: {tint: {value: C('#000')}, ray: {value: V(0, 0, 0)}},      // fades towards its own edges, so it looks like lit air
    vertexShader: 'attribute float far; uniform vec3 ray; varying vec3 c; varying float f; void main() { mat4 m = modelMatrix * instanceMatrix; vec4 w = m * vec4(position, 1.); w.xyz += ray * far; f = abs(dot(normalize(mat3(m) * normal), normalize(cameraPosition - w.xyz))); c = color; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform vec3 tint; varying vec3 c; varying float f; void main() { gl_FragColor = vec4(c * tint * f * f, 1.); }'}), rayMat = shine(), coneMat = shine();
  { const n = 20, P = [], N = [], K = [], F = [], I = [];             // sunbeams: the window outline, pushed along the light and fading out
    for (const [d, c] of [[0, .11], [1.7, 0]]) for (let i = 0; i < n; i++) { const a = i / n * PI * 2, q = (Math.abs(Math.cos(a)) ** 4 + Math.abs(Math.sin(a)) ** 4) ** -.25; P.push(2.33, 1.08 + Math.sin(a) * q * .17, Math.cos(a) * q * .125); N.push(0, Math.sin(a), Math.cos(a)); K.push(c, c, c); F.push(d); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(i, j, n + j, i, n + j, n + i); }
    const g = new T.BufferGeometry(); for (const [k, v, s] of [['position', P, 3], ['normal', N, 3], ['color', K, 3], ['far', F, 1]]) g.setAttribute(k, new T.Float32BufferAttribute(v, s)); g.setIndex(I); var beamAt = windows.filter(m => blind(m.i, true) > .28 && m.i > -3 && m.i < 14).map(m => m.i), beams = many(g, rayMat, beamAt.map(i => at0(rowZ(i) - .1))); }
  const lampPos = g => V(Math.sign(g.x) * (1.25 + (Math.abs(g.x) - 1.24) * .21), 1.83, g.z - .23), lapPos = g => V(g.x, .7, g.z + .2);
  { const g = new T.CylinderGeometry(.022, .27, 1, 24, 1, true); g.translate(0, -.5, 0); const y = g.attributes.position, K = []; for (let i = 0; i < y.count; i++) { const c = y.getY(i) > -.5 ? .2 : 0; K.push(c, c * .8, c * .55); } g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); g.setAttribute('far', new T.Float32BufferAttribute(new Float32Array(y.count), 1));
    many(g, coneMat, guys.filter(q => q.lamp).map(q => { const a = lampPos(q), b = lapPos(q); return new T.Matrix4().compose(a, new T.Quaternion().setFromUnitVectors(V(0, -1, 0), b.clone().sub(a).normalize()), V(1, a.distanceTo(b) + .1, 1)); })); }
  /* fine dust. It only lights up where the sun comes in; in the shade you hardly see it. The graphics card moves it by itself */
  const DUST = 1200, SUNNY = `uniform vec3 ray; uniform float open[${mods.length}]; uniform vec2 row; float through(vec3 p) { float k = (p.x - 2.34) / ray.x; if (k < 0.) return 0.; vec3 w = p - ray * k; float i = floor((row.x - w.z) / row.y + .5), top = i < 0. || i > ${mods.length - 1}. ? 0. : open[int(i)], soft = .012 + .03 * k; vec2 q = abs(vec2(w.z - row.x + i * row.y, w.y - 1.08)) - vec2(.03, .075); return smoothstep(soft, -soft, length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .095) * smoothstep(top + soft, top - soft, w.y); }`;
  const dust = new T.Points(new T.BufferGeometry(), new T.ShaderMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: {t: {value: 0}, big: {value: 500}, from: {value: 0}, dir: {value: 1}, tint: {value: C('#000')}, faint: {value: C('#000')}, ray: {value: RAY}, open: {value: panes0.open}, row: {value: new T.Vector2(mods[0].z, GAP)}, sunMap: {value: null}, sunM: {value: sun.shadow.matrix}},
    vertexShader: `#include <packing>
      ${SUNNY} attribute vec4 seed; attribute float kind; uniform float t, big, from, dir; uniform vec3 tint, faint; uniform sampler2D sunMap; uniform mat4 sunM; varying vec3 c;
      void main() { float slow = .0016 + .0026 * seed.w; vec3 p;
        if (kind > .3) {                                            // most of it floats along the light that falls in through the windows around you
          float n = floor((row.x - from) / row.y) - dir * floor(kind * 9.99 - 3.4), k = mod(seed.z * 4.4 + t * slow * .8, 4.4); p = vec3(2.3, 1.08 + (mod(seed.y + t * slow * .9, 1.) - .5) * .44, row.x - n * row.y + (mod(seed.x + t * slow, 1.) - .5) * .32) + ray / -ray.x * k; p += vec3(0., sin(t * .23 + seed.x * 40.), sin(t * .17 + seed.y * 30.)) * .02; }
        else p = vec3(mod(seed.x * 4.4 + t * slow, 4.4) - 2.2, .3 + mod(seed.y * 1.8 + t * slow * .6 + sin(t * .19 + seed.x * 40.) * .03, 1.8), from + dir * (.2 + mod(seed.z * 5.4 + t * slow, 5.4)));
        vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; float d = max(.1, -v.z), s = (.0014 + .002 * pow(seed.w, 4.)) * big / d, lit = through(p); if (lit > .01) { vec4 q = sunM * vec4(p, 1.); lit *= step(q.z - .0015, unpackRGBAToDepth(texture2D(sunMap, q.xy))); }
        gl_PointSize = max(s, 2.); float k = min(1., s * s / 4.); c = (tint * lit * (.8 + .2 * sin(t * (.1 + seed.x * .15) + seed.y * 50.)) + faint) * max(k, .3) * smoothstep(.55, 1.1, d) * smoothstep(5., 3., d); }`,
    fragmentShader: 'varying vec3 c; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(c * exp(-d * d * 3.) * step(d, 1.), 1.); }'})); { const r = rand(21), a = new Float32Array(DUST * 4); for (let i = 0; i < a.length; i++) a[i] = r(); dust.geometry.setAttribute('seed', new T.BufferAttribute(a, 4)); dust.geometry.setAttribute('kind', new T.BufferAttribute(Float32Array.from({length: DUST}, () => r()), 1)); dust.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(DUST * 3), 3)); } dust.frustumCulled = false; scene.add(dust);

  /* thin white air. While people are boarding a little cold mist comes down above the windows, and hot drinks steam */
  const wispTex = board(128, 128, x => { const r = rand(9); x.fillStyle = '#000'; x.fillRect(0, 0, 128, 128); x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 70; i++) { const a = r() * 128, b = r() * 128, q = 9 + r() * 24; for (const u of [-128, 0, 128]) for (const v of [-128, 0, 128]) { const f = x.createRadialGradient(a + u, b + v, 0, a + u, b + v, q); f.addColorStop(0, 'rgba(255,255,255,.16)'); f.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = f; x.fillRect(0, 0, 128, 128); } } }); wispTex.encoding = T.LinearEncoding; wispTex.wrapS = wispTex.wrapT = T.RepeatWrapping;
  const airTint = {value: C('#fff')}, whiff = (vertexShader, fragmentShader, uniforms) => new T.ShaderMaterial({transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: {wisp: {value: wispTex}, t: {value: 0}, k: {value: 0}, tint: airTint, ...uniforms}, vertexShader, fragmentShader: 'uniform sampler2D wisp; uniform float t, k; uniform vec3 tint; ' + fragmentShader});
  const mist = (() => { const g = new T.PlaneGeometry(1, 1, 1, 6), at = mods.filter(m => m.i > -2 && m.i < 14), o = copies(g, whiff('varying vec2 q; varying float z; void main() { vec4 w = instanceMatrix * vec4(position, 1.); float d = .5 - position.y; w.x -= sign(w.x) * d * d * .22; q = vec2(w.z, d); z = position.z; gl_Position = projectionMatrix * viewMatrix * w; }', 'varying vec2 q; void main() { float a = texture2D(wisp, vec2(q.x * .55, q.y * .32 - t * .045)).r * texture2D(wisp, vec2(q.x * .9 + .3, q.y * .55 - t * .07)).r; gl_FragColor = vec4(tint, (.3 + .7 * clamp(a * 4., 0., 1.)) * smoothstep(0., .2, q.y) * pow(1. - q.y, 1.4) * .15 * k); }'), at.length * 4); let n = 0;
    for (const m of at) for (const s of [-1, 1]) for (const e of [0, 1]) o.setMatrixAt(n++, new T.Matrix4().makeRotationY(PI / 2).scale(V(GAP, .62 - e * .12, 1)).setPosition(s * (2.13 - e * .16), 1.4 + e * .07, m.z)); o.visible = false; return o; })();
  const STEAM = 6, steam = (() => { const g = new T.PlaneGeometry(1, 1), heat = new T.InstancedBufferAttribute(new Float32Array(STEAM), 1); g.translate(0, .5, 0); g.setAttribute('heat', heat); const o = copies(g, whiff('attribute float heat; varying vec2 q; varying float h; varying float n; void main() { vec3 a = instanceMatrix[3].xyz, r = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); q = uv; h = heat; n = a.x * 3.7 + a.z * 1.9; gl_Position = projectionMatrix * viewMatrix * vec4(a + r * position.x * .084 + vec3(0., position.y * .17, 0.), 1.); }', 'varying vec2 q; varying float h; varying float n; void main() { float y = q.y, x = (q.x - .5) * 2., a = 0.; for (int i = 0; i < 3; i++) { float f = float(i), c = sin(y * (5. + f) - t * (.75 + f * .17) + n + f * 2.1) * .3 * sqrt(y) + (f - 1.) * .34 * (1. - y * .7), w = .1 + .2 * y; a += exp(-(x - c) * (x - c) / (w * w)) * (.15 + 1.5 * texture2D(wisp, vec2(f * .37 + n, y * .5 - t * .1)).r); } gl_FragColor = vec4(tint, a * smoothstep(1., .75, abs(x)) * smoothstep(0., .14, y) * pow(1. - y, 1.3) * .3 * h); }'), STEAM); o.heat = heat; o.list = []; o.count = 0; return o; })();
  let teaAt = 0; const hotM = new T.Matrix4(), hotP = V(0, 0, 0); function steaming() {      // the closest hot drinks. After a few minutes they are cold
    const l = []; if (items.tea?.visible && tray.visible) { teaAt ||= clock; l.push([items.tea, 1 - (clock - teaAt) / 420, .06]); } else teaAt = 0; for (const g of guys) if (g.cup.visible && g !== me && g.p.lod === 'near' && near2(g) < 3.6 && !g.walk) l.push([g.cup, 1 - (clock - g.cupAt) / 170, .036]); let n = 0;
    for (const [o, h, y] of l) { if (h <= .02 || n >= STEAM) continue; hotP.setFromMatrixPosition(o.matrixWorld); hotP.y += y; steam.setMatrixAt(n, hotM.makeTranslation(hotP.x, hotP.y, hotP.z)); steam.heat.setX(n++, Math.min(1, h * 1.4)); } steam.count = n; steam.visible = n > 0; if (n) { steam.instanceMatrix.needsUpdate = true; steam.heat.needsUpdate = true; }
  }

  /* screens and shiny things mirror the cabin: a small all-round picture is taken now and then */
  let cubeRT = new T.WebGLCubeRenderTarget(128, {type: T.HalfFloatType}), shown6 = new T.WebGLCubeRenderTarget(128, {type: T.HalfFloatType}); const cube = new T.CubeCamera(.1, 30, cubeRT), glass = (uniforms, half, code) => new T.ShaderMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: {k: {value: 0}, half_: {value: half}, ...uniforms},      // half width, half height and corner radius
    vertexShader: 'varying vec3 w; varying vec3 n; varying vec2 s; void main() { s = uv - .5; mat4 m = modelMatrix * instanceMatrix; vec4 q = m * vec4(position, 1.); w = q.xyz; n = normalize(mat3(m) * normal); gl_Position = projectionMatrix * viewMatrix * q; }',
    fragmentShader: `uniform float k; uniform vec3 half_; varying vec3 w; varying vec3 n; varying vec2 s; ${code[0]} void main() { vec2 c = abs(s) * 2. * half_.xy - half_.xy + half_.z; if (length(max(c, 0.)) > half_.z) discard; vec3 e = normalize(w - cameraPosition), m = n * -sign(dot(n, e)), col; ${code[1]} gl_FragColor = vec4(min(col, vec3(1.2)) * k * (.35 + .65 * pow(1. - abs(dot(e, m)), 2.)), 1.); }`});
  const gloss = many(scr, glass({pic: {value: shown6.texture}, from: {value: V(0, 1.3, -6)}}, V(.118, .075, .004), ['uniform samplerCube pic; uniform vec3 from;', 'vec3 r = reflect(e, m), hi = (vec3(2.3, 2.45, from.z + 6.) - w) / r, lo = (vec3(-2.3, .0, from.z - 6.) - w) / r, t = max(hi, lo); col = textureCube(pic, w + r * min(min(t.x, t.y), t.z) - from).rgb;']), screenAt.map(m => { const q = m.clone(); q.elements[14] -= .003; return q; }));

  /* Windows are real mirrors when it is dark outside: the cabin is drawn once more from behind the glass. All windows of one side lie in one plane, so one picture is enough.
     Full in your own seat, light and cheap in the window camera. In every other view it fades out and costs nothing */
  const back = new T.WebGLRenderTarget(2, 2, {type: T.HalfFloatType, samples: 4}), twin = new T.PerspectiveCamera(), paneAt = [], tm = new T.Matrix4(), look = {k: 0, at: 0, side: 1, p: V(9, 9, 9), q: new T.Quaternion()}, step01 = (a, b, x) => { x = clampTo((x - a) / (b - a) * 2 - 1, 1) / 2 + .5; return x * x * (3 - 2 * x); };
  const paneMat = glass({pic: {value: back.texture}, side: {value: 1}, to: {value: tm}}, V(.13, .19, .105), ['uniform sampler2D pic; uniform float side; uniform mat4 to; vec3 see(vec3 p) { vec4 q = to * vec4(p, 1.); return texture2D(pic, q.xy / q.w).rgb; }', 'if (w.x * side < 0.) discard; col = see(w) * .72 + see(w - m * .035) * .28;']);      // two panes of glass, so there is a faint second picture
  paneMat.vertexShader = 'attribute float lid; varying float edge; ' + paneMat.vertexShader.replace('void main() {', 'void main() { edge = lid;'); paneMat.fragmentShader = 'varying float edge; ' + paneMat.fragmentShader.replace('if (w.x * side < 0.) discard;', 'if (w.x * side < 0. || (w - e * .028 / min(-.05, -dot(e, -m))).y > edge) discard;');      // nothing is mirrored where the blind is down behind the glass
  const paneOf = [], slant = [Math.cos(tiltA), Math.sin(tiltA)], lidAt = b => 1.1 + (b.u - .23) * slant[0], lids = new T.InstancedBufferAttribute(new Float32Array(99), 1), panesAt = windows.filter(m => m.i > -3 && m.i < 14).flatMap(m => [0, PI].map(r => { paneAt.push(V((r ? -1 : 1) * (SH + 2.05 * slant[0]), .7 + 2.05 * slant[1], m.z)); lids.setX(paneOf.length, lidAt(blinds.find(b => b.i === m.i && b.r === r))); paneOf.push(m.i * 2 + !!r); return MX(SH + 2.05 * slant[0], .7 + 2.05 * slant[1], m.z, r, tiltA); })), panes = many((g => (g.rotateY(-PI / 2), g.setAttribute('lid', lids)))(new T.PlaneGeometry(.26, .38)), paneMat, panesAt);
  /* faint smudges and tiny scratches on the glass. You only see them when the sun shines on them, most of all when you look towards it */
  const marksTex = board(256, 384, x => { const r = rand(31); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 384); x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const a = 40 + r() * 176, b = 60 + r() * 270, q = 10 + r() * 34; x.save(); x.translate(a, b); x.rotate(r() * PI); x.scale(1, .45 + r() * .4); const f = x.createRadialGradient(0, 0, q * .2, 0, 0, q); f.addColorStop(0, 'rgba(255,0,0,.3)'); f.addColorStop(.7, 'rgba(255,0,0,.2)'); f.addColorStop(1, 'rgba(255,0,0,0)'); x.fillStyle = f; x.fillRect(-q, -q, q * 2, q * 2); x.restore(); }
      for (const [a, b, q] of [[86, 250, .4], [104, 236, .3], [122, 232, .15]]) { x.save(); x.translate(a, b); x.rotate(q - .4); x.strokeStyle = 'rgba(255,0,0,.5)'; x.lineWidth = 1.1; for (let k = 1; k < 6; k++) { x.beginPath(); x.ellipse(0, 0, k * 1.5, k * 2.2, 0, 0, 7); x.stroke(); } x.restore(); }      // somebody touched it
      for (let i = 0; i < 46; i++) { const a = r() * 256, b = r() * 384, q = r() * PI, l = 6 + r() * 34; x.strokeStyle = `rgba(0,255,0,${.12 + r() * .4})`; x.lineWidth = .6 + r() * .5; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + Math.cos(q) * l * .5 + r() * 5, b + Math.sin(q) * l * .5, a + Math.cos(q) * l, b + Math.sin(q) * l); x.stroke(); } }); marksTex.encoding = T.LinearEncoding;
  const marks = many((g => (g.rotateY(-PI / 2), g.setAttribute('lid', lids), g))(new T.PlaneGeometry(.26, .38)), new T.ShaderMaterial({transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: {pic: {value: marksTex}, ray: {value: RAY}, tint: {value: C('#000')}, pale: {value: C('#000')}, half_: {value: V(.13, .19, .105)}},
    vertexShader: 'attribute float lid; varying float edge; varying vec3 w; varying vec2 s; varying vec2 own; void main() { edge = lid; s = uv - .5; vec4 q = instanceMatrix * vec4(position, 1.); w = q.xyz; own = fract(vec2(sin(q.w * instanceMatrix[3].z * 41.3), sin(instanceMatrix[3].z * 17.9)) * 57.3); gl_Position = projectionMatrix * viewMatrix * q; }',
    fragmentShader: 'uniform sampler2D pic; uniform vec3 ray, half_, tint, pale; varying float edge; varying vec3 w; varying vec2 s; varying vec2 own; void main() { vec2 c = abs(s) * 2. * half_.xy - half_.xy + half_.z; if (length(max(c, 0.)) > half_.z || w.y > edge) discard; vec2 q = s; if (own.x > .5) q.x = -q.x; vec4 m = texture2D(pic, q * (.8 + .2 * own.y) + .5); float a = max(0., dot(normalize(w - cameraPosition), -ray)); vec3 l = w.x > 0. ? tint * (.05 + .5 * a * a + 2.4 * pow(a, 14.)) : vec3(0.); gl_FragColor = vec4((l + pale) * (m.r * .5 + m.g * (.35 + a)), 1.); }'}), panesAt);
  const corner = V(0, 0, 0);
  function mirrorWindows(dt, cut) {
    let want = 0, side = look.side; const f = Math.tan(cam.fov * PI / 360), box = [1, 1, -1, -1];
    if (post && !post.off && perf().mirror && (view === 'me' || view === 'window')) for (const c of paneAt) {
      const d = c.distanceTo(cam.position), q = c.clone().project(cam), s = Math.sign(c.x); if (q.z > 1 || d < .2) continue; const h = .19 / (d * f), n = Math.abs((c.x - cam.position.x) * s * slant[0] + (c.y - cam.position.y) * slant[1]) / d, k = step01(.09, .16, h) * step01(.2, .5, n) * (1 - step01(.55, 1.05, Math.max(Math.abs(q.x), Math.abs(q.y))));
      if (k > want) { want = k; side = s; }
    }
    /* only the part of the picture that shows up in a window is drawn. Measured at the real corners of every pane, also for the second, fainter picture: from the side a pane looks much bigger at one end */
    if (want) for (const c of paneAt) {
      if (Math.sign(c.x) !== side) continue; const a = [9, 9, -9, -9]; let behind = 0;
      for (let i = 0; i < 8; i++) { const v = i & 1 ? .2 : -.2, g = i & 4 ? .04 : 0; corner.set(c.x - side * (v * slant[1] + g * slant[0]), c.y + v * slant[0] - g * slant[1], c.z + (i & 2 ? .14 : -.14)).applyMatrix4(cam.matrixWorldInverse); if (corner.z > -.05) { behind++; continue; } corner.applyMatrix4(cam.projectionMatrix); a[0] = Math.min(a[0], corner.x); a[1] = Math.min(a[1], corner.y); a[2] = Math.max(a[2], corner.x); a[3] = Math.max(a[3], corner.y); }
      if (behind === 8) continue; if (behind) { a[0] = a[1] = -1; a[2] = a[3] = 1; } if (a[0] < 1 && a[2] > -1 && a[1] < 1 && a[3] > -1) for (let i = 0; i < 4; i++) box[i] = i < 2 ? Math.min(box[i], a[i] - .02) : Math.max(box[i], a[i] + .02);
    }
    look.k += (want - look.k) * (still || cut ? 1 : 1 - Math.exp(-dt * 3.5)); panes.visible = look.k > .015; paneMat.uniforms.k.value = look.k * cur.glass * (view === 'me' ? 1 : .45); gloss.visible = view === 'me'; if (!panes.visible) { look.at = 0; return; }
    const still2 = look.p.distanceToSquared(cam.position) < 2e-5 && Math.abs(look.q.dot(cam.quaternion)) > .999998; if (still2 && clock < look.at && side === look.side) return;
    look.at = clock + (view !== 'me' || mode === 'day' ? .4 : S.phase === 'focus' ? .12 : .06) * perf().rest; look.side = side; look.p.copy(cam.position); look.q.copy(cam.quaternion); paneMat.uniforms.side.value = side;
    const n = V(-side * slant[0], -slant[1], 0), c0 = V(side * (SH + 2.05 * slant[0]), .7 + 2.05 * slant[1], 0), flip = p => p.addScaledVector(n, -2 * p.clone().sub(c0).dot(n));
    twin.up.set(0, 1, 0).applyQuaternion(cam.quaternion).reflect(n); twin.position.copy(flip(cam.position.clone())); twin.lookAt(flip(V(0, 0, -1).applyQuaternion(cam.quaternion).add(cam.position))); twin.updateMatrixWorld(); twin.projectionMatrix.copy(cam.projectionMatrix); twin.fov = cam.fov;
    tm.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(twin.projectionMatrix).multiply(twin.matrixWorldInverse);
    { const pl = new T.Plane().setFromNormalAndCoplanarPoint(n, c0.addScaledVector(n, .02)).applyMatrix4(twin.matrixWorldInverse), cp = new T.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = twin.projectionMatrix.elements, q = new T.Vector4((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; twin.projectionMatrixInverse.copy(twin.projectionMatrix).invert(); }      // nothing between that camera and the glass is drawn
    const w = Math.round(Math.min(view === 'me' ? 1400 : 700, canvas.width * drawn())), h = Math.round(w / cam.aspect); if (back.width !== w || back.height !== h) back.setSize(w, h);
    const x0 = Math.floor(Math.max(0, .5 - box[2] / 2) * w), x1 = Math.ceil(Math.min(1, .5 - box[0] / 2) * w), y0 = Math.floor(Math.max(0, box[1] / 2 + .5) * h), y1 = Math.ceil(Math.min(1, box[3] / 2 + .5) * h); back.scissorTest = true; back.scissor.set(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
    // your own face is in it too, looking where you look
    const hide = [panes, gloss, dust, beams, mist, steam, marks, outside].filter(o => o.visible), head = view === 'me' && me?.p.neck, d = V(0, 0, -1).applyQuaternion(cam.quaternion), was = head && head.rotation.y; hide.forEach(o => o.visible = false); const scarf = head && me.p.collar; if (scarf) scarf.visible = true; if (head) { head.visible = true; head.rotation.y = clampTo(Math.atan2(d.x, d.z), 1.35); head.updateMatrixWorld(true); } place(false, twin); crowd.mirror(twin, [head, scarf]); renderer.setRenderTarget(back); renderer.clear(); renderer.render(scene, twin); renderer.setRenderTarget(null); if (scarf) scarf.visible = false; if (head) { head.visible = false; head.rotation.y = was; head.updateMatrixWorld(true); } hide.forEach(o => o.visible = true); stale = true;
  }
  let picAt = 1.5, realEnv = null, side6 = 0;
  function takePicture() {                        // six sides, one per frame, so nothing hangs. It is only used once all six are there
    if (!side6) cube.position.set(0, 1.35, clampTo(eye.z + 7, 6) - 7), cube.updateMatrixWorld(true); const hide = [panes, gloss, dust, beams, mist, steam, marks].filter(o => o.visible); hide.forEach(o => o.visible = false); place(true); crowd.all(); const enc = renderer.outputEncoding, tone = renderer.toneMapping; renderer.outputEncoding = T.LinearEncoding; renderer.toneMapping = T.NoToneMapping;
    renderer.setRenderTarget(cubeRT, side6); renderer.render(scene, cube.children[side6]); renderer.setRenderTarget(null); renderer.outputEncoding = enc; renderer.toneMapping = tone; hide.forEach(o => o.visible = true); if (++side6 < 6) return;
    side6 = 0; picAt = Infinity; const old = shown6; shown6 = cubeRT; cubeRT = old; gloss.material.uniforms.pic.value = shown6.texture; gloss.material.uniforms.from.value.copy(cube.position);
    const had = realEnv; realEnv = pmrem.fromCubemap(shown6.texture); shinyMat.envMap = realEnv.texture; if (!had) shinyMat.needsUpdate = true; had?.dispose();
  }
  let skyNow = '', painted = '';
  const WARM = {sky: C('#ffe6cc'), key: C('#ffdcae'), lamp: C('#ffbf78'), ceil: C('#ffe2b4'), strip: C('#ffc27c')}, tone = C('#fff'), RIM = {morning: 1.2, day: 1.15, night: 1.25, midnight: .6, blue: 1}, GLINT = {morning: C('#ffe0d0'), day: C('#e8f6ff'), night: C('#ffd2a4'), midnight: C('#ffcf9c'), blue: C('#7f9ff0')}; let cosy = S.phase === 'break' ? 1 : 0;
  const SCREENS = {morning: .012, day: 0, night: .034, midnight: .04, blue: .04}, HUE = {morning: C('#c8a0b4'), day: C('#9fd0f2'), night: C('#e0957a'), midnight: C('#8f9fd8'), blue: C('#4a74e0')}, screenHue = HUE[mode].clone(); let glowS = 0;
  let lit = 1;                                                              // how bright your own screen is
  function light(a, t, dt) {
    const p = PAL[mode], fx = post?.on, goal = S.phase === 'break' ? S.last ? .45 : 1 : 0; if (cosy !== goal) { cosy = a === 1 ? goal : cosy < goal ? Math.min(goal, cosy + dt / 10) : Math.max(goal, cosy - dt / 7); if (cosy === goal) picAt = Math.min(picAt, clock + .5); }      // on a break the cabin slowly gets warmer and brighter
    const c = cosy * cosy * (3 - 2 * cosy), boost = S.phase === 'idle' ? 1 : .84 + .28 * c; for (const k of KEYS) cur[k].lerp(WARM[k] ? tone.copy(p[k]).lerp(WARM[k], c * (mode === 'day' ? .5 : mode === 'night' ? .32 : mode === 'morning' ? .25 : k === 'strip' ? .16 : .09)) : p[k], a); cur.n = cur.n.map((v, i) => v + ((fx ? p.x : p.n)[i] * (i < 4 ? boost : 1) - v) * a);
    crowd.rim.copy(cur.strip).lerp(cur.sun, .35).multiplyScalar(cur.rim += (RIM[mode] - cur.rim) * a); low.forEach((v, i) => { low[i] += (LOW[mode][i] - v) * a; }); crowd.glint.lerp(GLINT[mode], a);
    const cloud = still ? 1 : .78 + .22 * Math.sin(t * .21) * Math.sin(t * .083 + 1);                                                  // clouds drift in front of the sun
    hemi.color.copy(cur.sky); hemi.groundColor.copy(cur.ground); hemi.intensity = cur.n[0]; key.color.copy(cur.key); key.intensity = cur.n[1]; sun.color.copy(cur.sun); sun.intensity = cur.n[4] * cloud;
    for (const l of lamps) { l.color.copy(cur.lamp); l.intensity = cur.n[2]; } lamps[3].color.copy(cur.lamp).lerp(PAL.day.lamp, .6); lamps[3].intensity = .12 + cur.n[2] * .35; wingMat.envMapIntensity = cur.n[3]; wingMat.color.copy(cur.fog).lerp(cur.sun, .3).multiplyScalar(mode === 'day' ? 1.15 : .8); planeMat.envMapIntensity = skinMat.envMapIntensity = clothMat.envMapIntensity = coatMat.envMapIntensity = bagMat.envMapIntensity = paper.envMapIntensity = cur.n[3]; shinyMat.envMapIntensity = shinyMat.envMap ? 1 : cur.n[3];
    rayMat.uniforms.tint.value.copy(cur.sun).multiplyScalar(fx ? 0 : cur.n[4] * cloud * .75); rayMat.uniforms.ray.value.copy(RAY); beams.visible = !fx; coneMat.uniforms.tint.value.setScalar(cur.n[5] * (fx ? .16 : 1)); dust.material.uniforms.tint.value.copy(cur.sun).multiplyScalar(cur.n[4] * cloud * (fx ? 5.5 : .3)); dust.material.uniforms.faint.value.copy(cur.sky).multiplyScalar(cur.n[0] * .04); marks.material.uniforms.tint.value.copy(cur.sun).multiplyScalar(cur.n[4] * cloud * (fx ? .06 : .03)); marks.material.uniforms.pale.value.copy(cur.sky).multiplyScalar(cur.n[0] * .02); airTint.value.copy(cur.sky).multiplyScalar(cur.n[0] * .75).add(tone.copy(cur.lamp).multiplyScalar(cur.n[2] * 1.1)).add(tone.copy(cur.sun).multiplyScalar(fx ? .05 : .02));
    { const k = SCREENS[mode] * (fx ? 1 : .6); glowS += (k - glowS) * a; screenHue.lerp(HUE[mode], a); screenC.x = screenHue.r * glowS; screenC.y = screenHue.g * glowS; screenC.z = screenHue.b * glowS; }
    ceilMat.color.copy(cur.ceil).multiplyScalar(fx ? 1.25 : 1); lampMat.color.copy(cur.lamp).multiplyScalar((fx ? 2.4 : 1) * Math.max(.12, 1 - cur.lines[0] * .42)); stripMat.color.copy(cur.strip).multiplyScalar(fx ? 2.2 + Math.min(1.9, cur.lines[0]) * 2.4 : 1.2); wallStrip.color.copy(cur.strip).multiplyScalar(fx ? .6 + Math.min(2.1, cur.lines[1]) * 2.2 : 1); cur.lines.forEach((v, i) => { cur.lines[i] += (GLOW[mode][i] - v) * a; }); glowC.x = cur.strip.r; glowC.y = cur.strip.g; glowC.z = cur.strip.b; [glowK.x, glowK.y] = cur.lines; wallBars.visible = cur.lines[1] > .01; if (fx) hemi.groundColor.lerp(cur.sun, .2); roomMat.color.copy(PAL.day.lamp).multiplyScalar(mode === 'day' ? 1 : .75); scene.background.copy(cur.fog); scene.fog.color.copy(cur.fog); { const thick = !fx && mode === 'blue'; scene.fog.near += ((thick ? 1 : 9) - scene.fog.near) * a; scene.fog.far += ((thick ? 13 : 32) - scene.fog.far) * a; } idleMat.color.setScalar(mode === 'day' ? .85 : .5); myScreen.material.color.setScalar(lit += ((S.screen === 'off' ? 0 : mode === 'day' ? 1 : .8) - lit) * (still ? 1 : 1 - Math.exp(-dt * 9)));
    cur.glass += ({morning: .3, day: .12, night: .8, midnight: 1.4, blue: 2}[mode] - cur.glass) * a; gloss.material.uniforms.k.value = mode === 'day' ? .14 : .2;
    if (skyNow !== mode) { skyNow = mode; idleTex.redraw(); picAt = clock + 3; } const deep = mode === 'blue' ? 'midnight' : mode; if (!fx && painted !== deep) { painted = deep; for (const m of outMat) { m.map = skies[deep] ||= sky(deep); m.needsUpdate = true; } for (const m of near) { m.material.map = thin[deep] ||= wisps(deep); m.material.needsUpdate = true; } }
    const dark = mode !== 'day', b = t % 1.6; beacons.forEach(s => { s.visible = dark; }); strobes.forEach(s => { s.visible = dark && !still && (b < .06 || b > .16 && b < .21); });
  }
  const aimSpots = () => { const list = guys.filter(g => (g.lamp || g === me) && !g.walk).sort((a, b) => (b === me) - (a === me) || near2(a) - near2(b)); spots.forEach((s, i) => { const own = !i && me && S.desk && bulb.k > .02; if (own) { s.position.set(tray.position.x + bulb.position.x, .86, tray.position.z + bulb.position.z - .02); s.target.position.set(me.x, .6, me.z + .26); } else if (list[i]) { s.position.copy(lampPos(list[i])); s.target.position.copy(lapPos(list[i])); } s.color.set(own ? '#ffa858' : '#ffcf96'); s.angle = own ? 1.4 : .4; s.distance = own ? .95 : 2.4; s.decay = own ? 1.7 : 1; }); };      // with the little lamp, your light comes from the table

  /* ---- camera: named views, your own seat, plus dragging to look around ---- */
  const VIEWS = {cabin: [V(-.14, 1.54, 1.15), V(.1, .98, -3), 52], buddy: [V(-.72, 1.25, .1), V(-1.6, .93, -1.4), 46], window: [V(1.12, 1.3, .22), V(2.25, 1.04, -.98), 52], above: [V(0, 2.12, .75), V(0, .5, -3.1), 60], back: [V(-.05, 1.82, -10.9), V(.05, .9, -14.8), 54]};
  const myView = () => { const x = COLS[mine().col]; return [V(x, 1.07, myZ), V(x * .55 + .5, 1.36, myZ + 3), 72]; };
  const at = V(0, 0, 0), eye = V(0, 0, 0); let view = S.view, fov = 50, yaw = 0, pitch = 0, yawT = 0, pitchT = 0, lift = -99, jump = true, seen = 0;
  let shot = null; const seatView = () => { const x = COLS[mine().col]; return [V(x - .3, 1.13, myZ + 1.4), V(x, .93, myZ), Math.atan(.424 * Math.max(1, 1.75 / cam.aspect)) * 360 / PI]; };      // the picture for the fitting room
  const far = v => v === 'me' || v === 'back', applyView = () => { view = shot ? 'seat' : VIEWS[S.view] || S.view === 'me' ? S.view : 'cabin'; jump = true; if (view !== 'me') for (const g of strollers()) if (g.walk.e.dir < 0) sitDown(g); takeSeat(); crowd.body.renderOrder = view === 'me' ? -2 : -4; seatFriends(); picAt = Math.min(picAt, clock + .4); };
  cabin.setView = () => { yawT = pitchT = 0; if (view === S.view && view !== 'me') return; if (far(view) || far(S.view)) { canvas.style.opacity = 0; setTimeout(() => { applyView(); canvas.style.opacity = 1; }, still ? 0 : 200); } else view = S.view; };
  cabin.takeOff = () => { lift = clock; };
  let grab = null;
  canvas.addEventListener('pointerdown', e => { if (e.button) return; grab = {x: e.clientX, y: e.clientY, yaw: yawT, pitch: pitchT, far: 0}; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons) grab = null; if (!grab) return; const dx = e.clientX - grab.x, dy = e.clientY - grab.y, sit = view === 'me'; grab.far = Math.max(grab.far, Math.hypot(dx, dy)); seen = clock; yawT = clampTo(grab.yaw + dx * .0035, sit ? 2.3 : 1.1); pitchT = clampTo(grab.pitch + dy * .003, sit ? 1.15 : .5); });
  canvas.addEventListener('pointerup', e => { if (grab && grab.far < 6) poke(e); grab = null; }); canvas.addEventListener('pointercancel', () => grab = null); addEventListener('blur', () => grab = null);      // let go somewhere else (Windows key, another window): looking around must not stick to the mouse

  /* tap a passenger: chatty on the break, busy during a flight. In your seat you can also press the real call button above you */
  const TALK = {
    idle: ["are we leaving or what", "i got the window seat dont even ask", "what are we studying today?", "i forgot my charger. again", "is it me or is this seat tiny", "i already ate my snack. we didnt even move yet", "wake me up when we land", "first time flying, i'm totally fine. totally", "can we go already", "the guy next to me is already asleep", "where are we even flying to", "ok i'm ready. i think", "do you think the pilot studied for this", "i said goodbye to my phone today", "seatbelt on. lets go", "my bag didnt fit so its my pillow now", "i was here first btw", "press take off i dare you", "i'm just here for the view"],
    focus: ["shh i'm reading", "why are you clicking me, study", "not now, page 212", "ask me on the break", "eyes on your own book", "i was just about to get it and then you came", "not now. later", "if you can click me you can study", "nope", "let me finish this first", "you got this now go", "the beans dont earn themselves", "i'm not here", "do i know you?", "click me again and i'll tell the attendant", "i'm one good idea away from getting it", "i have no idea what i'm reading but i'm reading it", "you lost your focus? its not under my seat", "i'm busy and you should be too", "future you says thanks", "you're still here? study", "yes i see you. no i wont talk", "one more chapter and i'm basically a professor", "i can hear you not studying", "we were both doing so good"],
    break: ["drink some water", "stretch your legs trust me", "the tea here is better than at home", "i dreamt about beans", "did you see that cloud? looked like my uncle", "you did good", "i studied 25 minutes and forgot all of it", "who took my armrest", "dont check your phone, the break is gone in a second", "my legs are asleep. the rest of me too", "i'm not crying its the plane air", "whats for lunch", "nice hair", "somebody snores in row 9 and i know who", "i asked for tea and got a life lesson", "do beans grow up here or what", "i ate your cookie. sorry. not sorry", "the clouds look soft but you cant sit on them, i asked", "is that a real pilot hat or did you buy it", "my neighbour is using me as a pillow", "breaks are the best subject", "finally a break", "that went by fast", "i was awake the whole time i swear", "look far away for a bit, good for your eyes", "you studied, i watched, we're a team", "i needed this", "the cart almost ran over my foot", "i'm saving my beans for something big", "your back hurts too? sit straight", "i know a joke but its plane bad", "can we stay on break forever", "i told the attendant its my birthday. its not", "somebody has the good headphones and its not me", "did we just fly in a circle", "go outside after this. when we land i mean", "whos paying for all these cookies", "how long is the break again?", "ok one more cookie and then i'm serious"],
    wait: ["i really have to go", "is it free yet??", "the line starts behind me", "whats he doing in there, renovating?", "dont talk to me rn, i'm focusing", "i shouldnt have had 3 juices", "i've been here since takeoff", "if we hit a bump its over for me", "why is the line always long when i come", "i just want to wash my hands. sure", "no cutting i see you", "hurry up in there", "somebody knock pls", "i'll remember this flight", "next time i take the aisle seat"],
    nap: ["zzz… we all love knx…", "zzz… 5 more minutes", "zzz… i know the answer…", "zzz… beans…", "zzz… window seat…", "zzz… thats my cookie…", "zzz… i'm not asleep…", "zzz… are we there yet…", "zzz… page 212…", "zzz… turn the light off…", "zzz… one more bean…"]};
  const mixed = {}, nextLine = k => { if (!mixed[k]?.length) mixed[k] = TALK[k].slice().sort(() => Math.random() - .5); return mixed[k].pop(); };      // nobody says the same thing twice before every line had its turn
  let talker = null, talkEnd = 0; const myBlinds = blinds.filter(b => (b.i === MYROW || b.i === MYROW - 1) && !b.r), blindKey = b => b.i === MYROW ? 'blind' : 'blind2'; cabin.blind = () => myBlinds.forEach(b => slide(b, S[blindKey(b)] === 'shut' ? 0 : .42));      // the window next to you and the one you see when you look ahead. Each is remembered by itself
  cabin.blinds = () => myBlinds.map(b => { const p = V(SH + 2.05 * slant[0], .7 + 2.05 * slant[1], b.z).project(cam), r = canvas.getBoundingClientRect(); return {to: b.to, x: Math.round(r.left + (p.x + 1) / 2 * r.width), y: Math.round(r.top + (1 - p.y) / 2 * r.height), front: p.z < 1}; });      // for the tests: where they are on the screen
  let tapSaid = null, tapAt = -9, tapFree = 0; function poke(e) {
    const r = canvas.getBoundingClientRect(), ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
    if (view === 'me' && ray.ray.distanceToPoint(callLamp.position) < .06) return ring();
    if (view === 'me' && (served.fresh.visible || served.treat.visible) && ray.intersectObjects([served.fresh, served.treat], true).length) return cabin.onBowl?.();      // a tap on the bowl or the dessert takes them
    if (view === 'me' && ray.intersectObject(myScreen).length) { S.screen = S.screen === 'off' ? 'on' : 'off'; save(); showSettings(); return; }      // a tap on your own screen turns it off and on
    if (view === 'me' && S.desk && ray.ray.distanceToPoint(bulb.getWorldPosition(V(0, 0, 0)).add(V(0, .07, 0))) < .05) { S.lamp = !S.lamp; save(); showSettings(); return; }      // and a tap on your lamp does the same
    const pane = blinds.map(b => { const p = V((b.r ? -1 : 1) * (SH + 2.05 * slant[0]), .7 + 2.05 * slant[1], b.z), n = V(p.x > 0 ? -slant[0] : slant[0], -slant[1], 0), k = p.clone().sub(ray.ray.origin).dot(n) / ray.ray.direction.dot(n), q = ray.ray.at(k, V(0, 0, 0)).sub(p); return {b, k: k > 0 && Math.abs(q.z) < .16 && Math.abs(q.y) < .23 ? k : 99}; }).sort((x, y) => x.k - y.k)[0];
    const hit = guys.filter(g => g !== me && g.seat.visible).map(g => { const p = g.seat.position.clone().setY(1.05); return {g, off: ray.ray.distanceToPoint(p), d: p.distanceTo(eye)}; }).filter(h => h.off < .24).sort((a, b) => a.d - b.d)[0];
    if (pane.k < 99 && !(hit && hit.d < pane.k)) { const b = pane.b; if (myBlinds.includes(b)) { S[blindKey(b)] = b.to < .2 ? 'open' : 'shut'; save(); showSettings(); cabin.blind(); } else slide(b, b.to < .2 ? Math.max(.37, b.was) : 0); return; }
    if (!hit) return; const g = hit.g; const now = performance.now() / 1000; if (now < (g === talker ? tapFree : tapAt + .7)) return; tapAt = now; tapFree = now + 1.6;      // they finish their sentence first: tapping fast doesn't make anybody talk faster
    talker = g; talkEnd = clock + 3.4; if (S.phase !== 'focus' && !g.walk && !g.reach) g.hop = clock; const sleeps = ['nap', 'lean', 'shoulder'].includes(g.act); if (g.act === 'shoulder') g.next = clock + .8;      // a tap wakes them up
    if (g.peer) { $('bubble').textContent = g.peer.name + ': ' + mateStatus(g.peer); return; }
    const line = $('bubble').textContent = nextLine(sleeps ? 'nap' : g.walk ? 'wait' : S.phase); try { tapSaid?.stop(); } catch (e) {} tapSaid = sleeps ? null : say(g.voice, line, .6, headOf(g).clone().lerp(eye, Math.max(0, 1 - 1.6 / near2(g)))); if (tapSaid) tapFree = now + Math.max(1.6, tapSaid.buffer.duration + .5);      // you tapped them, so you hear them from far away too
  }
  const pin = (el, p, edge) => { const q = p.project(cam), w = canvas.clientWidth, h = canvas.clientHeight, back = q.z > 1; let x = (q.x * .5 + .5) * w, y = (.5 - q.y * .5) * h; if (back && !edge) return false; if (edge) { const hw = el.offsetWidth / 2 + 12, hh = el.offsetHeight; if (back) x = w - x; x = Math.max(hw, Math.min(w - hw, x)); y = Math.max(hh + 70, Math.min(h - 200, y)); } else { const hw = el.offsetWidth / 2 + 8; x = Math.max(hw, Math.min(w - hw, x)); y = Math.max(el.offsetHeight + 8, y); } el.style.left = x + 'px'; el.style.top = y + 'px'; return true; };

  /* small bumps in the air: everything loose moves a little. Rare and gentle */
  let bumpAt = 60 + Math.random() * 60, bumpT = -99, shake = 0, coughAt = 30;
  function wobble(t) {
    if (clock > bumpAt && !still) { bumpT = clock; bumpAt = clock + 130 + Math.random() * 170; if (S.phase !== 'idle') setTimeout(() => sfx('rattle', S.phase === 'focus' ? .35 : .7, V(eye.x + .5, 1.2, eye.z - 1)), 500); }
    const e = clock - bumpT < 4.5 ? Math.sin((clock - bumpT) / 4.5 * PI) * (S.phase === 'focus' ? .55 : 1) : 0; shake = e * (Math.sin(t * 9) + .6 * Math.sin(t * 14.3));
    drapes.forEach((d, i) => { d.rotation.x = Math.sin(t * .7 + i) * .012 + shake * .05; }); for (const k in items) items[k].rotation.z = shake * .035; myMeal.rotation.z = shake * .006; tray.rotation.z = shake * .008;
  }

  /* lights look at the cabin a few times a second, one at a time. This tiny camera points at nothing, so only the shadows are drawn */
  const darkCam = new T.OrthographicCamera(-.01, .01, .01, -.01, .01, .02), speck = new T.WebGLRenderTarget(1, 1); darkCam.position.set(0, 500, 0); darkCam.layers.set(1); scene.traverse(o => { if (o.isLight) o.layers.enable(1); });
  let shadowAt = 0, turnOf = 0; const shadows = () => { for (const l of shadowAt ? [[sun, key][turnOf ^= 1]] : [sun, key]) l.shadow.needsUpdate = true; renderer.shadowMap.needsUpdate = true; crowd.light(); renderer.setRenderTarget(speck); renderer.render(scene, darkCam); renderer.setRenderTarget(null); shadowAt = clock + (S.phase === 'focus' ? .1 : .05) * perf().rest; };

  /* Speed. Every effect stays on; Automatic only changes how big the picture is drawn before the frames are added up, and how many pictures a second */
  const SIZE = {high: 1, medium: .7, low: .5}, AUTO = [[1, 60], [.85, 60], [.7, 60], [.6, 60], [.7, 30], [.6, 30], [.5, 30]], PERF = {high: {size: 1, fps: 60, rest: 1, mirror: true, steps: [12, 7, 8]}, mid: {size: .7, fps: 30, rest: 2, mirror: true, steps: [8, 5, 5]}, low: {size: .5, fps: 30, rest: 2.5, mirror: false, steps: [6, 4, 0]}, phone: {size: .7, fps: 60, rest: 2, mirror: false, steps: [6, 5, 0], swipe: [4, 4, 0]}}, perf = () => PERF[S.perf] || PERF.high, gl = renderer.getContext(), timer = able && gl.getExtension('EXT_disjoint_timer_query_webgl2');
  let step = perf().size < 1 ? 0 : 2, top = 0, topAt = 0, late = 0, busy = 0, checkAt = 0, asked = null, spent = 0, told = false;
  const plan = () => S.fps === 'auto' ? AUTO.filter(([k, f]) => k <= perf().size && f <= perf().fps) : [1, .85, .7, .6, .5].filter(k => k <= perf().size).map(k => [k, +S.fps]), now2 = () => plan()[Math.min(step, plan().length - 1)], drawn = () => Math.min(S.quality === 'auto' ? now2()[0] : SIZE[S.quality] || .7, Math.sqrt(4.2e6 / (canvas.width * canvas.height || 1)));
  const turning = () => grab || jump || clock - seen < 1.5, close = () => [crew, ...strollers().map(g => g.seat)].some(o => o.visible && o.position.distanceTo(eye) < 3 && (o !== crew || job.at !== 'home'));
  const pace = () => S.fps !== 'auto' ? +S.fps : S.perf === 'phone' && !turning() && !(S.phase !== 'focus' && close()) ? 30 : S.phase === 'focus' && !grab && clock - seen > 1.5 && !jump || !hover && !document.hasFocus() ? 30 : S.quality === 'auto' ? now2()[1] : perf().fps;      // nothing fast happens while you study, so 30 are enough and the fan stays quiet. Same while you work in another window, but never less, so it stays smooth there
  let hover = false; for (const [e, on] of [['pointerenter', true], ['pointerleave', false]]) canvas.parentNode.addEventListener(e, () => { hover = on; });
  function tune(dt) {
    late = late * .95 + dt * pace() * .05; if (document.hidden || clock < checkAt) return; checkAt = clock + 1.2; if (clock - topAt > 300) { top = 0; topAt = clock; }
    busy = late > 1.3 ? busy + 1 : 0; const list = plan(), k = drawn(); step = Math.min(step, list.length - 1);
    if (busy > 1) { busy = 0; late = 1; if (!post) { if (renderer.getPixelRatio() > 1) { renderer.setPixelRatio(1); size(); } } else if (S.quality === 'auto' && step < list.length - 1) { step++; top = step; topAt = clock; } else if (S.shader && !told && dt > .09) { told = true; S.msg = PHONE ? 'your phone is struggling lol, pick Saver in settings' : 'your computer is struggling lol, turn the shaders off in settings'; render(); } }
    else if (S.quality === 'auto' && spent && step > top && spent * (list[step - 1][0] / list[step][0]) ** 2 < 500 / list[step - 1][1]) { step--; spent = 0; }
    if (post && Math.abs(drawn() - k) > .01) post.size(drawn());
  }
  cabin.tune = () => { stale = true; step = perf().size < 1 ? 0 : 2; top = 0; late = 1; busy = 0; checkAt = clock + 2; if (post) post.size(drawn()); }; cabin.speed = () => [step, drawn(), pace(), spent];

  const dimmed = new Float32Array(84).fill(1), grey = C('#fff'); let screenAt0 = 0, creakAt = 100 + Math.random() * 80, airK = 0, leaned = 0, frames = 0, last = 0, shown = '', funOn = false, fade = 1, setTo = S.light + S.blue; const veilAt = V(9, 9, 9); scene.matrixWorldAutoUpdate = false;      // moved things are worked out once per picture, not again for every shadow and mirror
  const post = able ? makePost({small: SMALL, T, renderer, scene, cam, sun, key, outside: {out, near, group: outside}, still, panes: {z: mods[0].z, gap: GAP, open: panes0.open}}) : null; for (const id of ['shader', 'beams', 'blur']) $(id).parentNode.hidden = !post;
  /* The shaders are prepared in the background before the first picture, so nothing hangs while loading or when something shows up for the first time */
  /* the graphics card can lose everything (driver restart, laptop wakes up, phone out of memory). three.js rebuilds its part, this is ours */
  $('cabin').addEventListener('webglcontextrestored', () => { crowd.plug(); asked = null; spent = 0; soften(); shadowAt = 0; side6 = 0; picAt = clock; jump = true; });
  const ready = gl.getExtension('KHR_parallel_shader_compile'); let since = 0; cabin.ready = false;
  const lag = s => { if (globalThis.LAG) LAG.step = s; };      // for the start log in first.js: what this picture was busy with
  function warm(ms) {
    lag('the cabin gets its graphics programs ready'); if (!since) { since = ms; renderer.debug.checkShaderErrors = false; if (post) { post.use(S.shader); post.prepare(() => renderer.compile(scene, cam)); } else renderer.compile(scene, cam); const first = pmrem.fromCubemap(shown6.texture); shinyMat.envMap = first.texture; shinyMat.needsUpdate = true; if (post) post.prepare(() => renderer.compile(scene, cam)); shinyMat.envMap = null; shinyMat.needsUpdate = true; first.dispose(); }
    if (ready && ms - since < 9000 && renderer.info.programs.some(p => !gl.getProgramParameter(p.program, ready.COMPLETION_STATUS_KHR))) return false;
    if (post && renderer.info.programs.some(p => !gl.getProgramParameter(p.program, gl.LINK_STATUS))) { post.off = true; post.use(false); } renderer.debug.checkShaderErrors = true; return cabin.ready = true;      // a graphics driver that refuses a program gets the plain picture
  }
  function frame(ms) {
    lag(''); if (cabin.away) cabin.away(ms / 1000); if (cabin.away && !(shot && cabin.ready)) { last = ms; return requestAnimationFrame(frame); }      // you are in the shop: nothing is drawn here
    if (intro.on && intro.jumping?.()) return requestAnimationFrame(frame);      // the jump on the start screen has the graphics card for itself, the loading bar comes right after it
    if (!cabin.ready && !warm(ms)) return requestAnimationFrame(frame);
    if (intro.on && frames > 7) { intro.ready(); last = ms; return requestAnimationFrame(frame); }      // still behind the start screen: a few pictures to get everything onto the graphics card, then it waits
    if (frames && !shot && ms - last < 780 / pace()) return requestAnimationFrame(frame);
    if (intro.on) lag('the cabin draws its first pictures');
    const dt = Math.min(.1, Math.max(0, (ms - last) / 1000)); last = ms; clock = ms / 1000; const t = still ? 0 : clock, brk = S.phase === 'break' && !S.last, first = frames === 0, k9 = still || first ? 1 : 1 - Math.exp(-dt * 9);
    const m = shot ? 'day' : lightMode() === 'midnight' && S.blue ? 'blue' : lightMode(); if (m !== mode) { fade = S.light === 'auto' && setTo === 'auto' + S.blue && !shot && !first ? 0 : 1; mode = PAL[m] ? m : 'day'; for (const g of guys) if (g.act !== 'shoulder') g.next = Math.min(g.next, clock + 2 + Math.random() * 20); playSound(); } setTo = S.light + S.blue; if (bedtime() !== asleepNow) { asleepNow = bedtime(); playSound(); }
    let blend = still || first || jump ? 1 : 1 - Math.exp(-dt * 1.6); if (fade < 1 && blend < 1) { const f = x => x * x * (3 - 2 * x), was = f(fade); fade = Math.min(1, fade + dt / 60); blend = (f(fade) - was) / (1 - was); }      // when the hour changes the light, it takes a minute. When you change it in Settings (the light or the blue fog), a moment
    if (post) { post.use(S.shader && !post.off); post.blur = S.blur && S.perf !== 'low'; post.beams = S.beams; post.steps = perf().swipe && turning() ? perf().swipe : perf().steps; } wobble(t); moveBlinds(dt); light(blend, t, dt); signMat.map = brk ? signs.off : signs.on; bigMat.map = brk ? signs.bigOff : signs.bigOn;
    if (frames % 12 === 0) {
      wear = tired(S, Date.now()); aimSun(); { const n = Math.floor(wear * litter.full); if (n !== litter.n) { litter.n = n; litter.at.forEach((e, i) => { e.hide = i >= n; }); stale = true; } } for (const g of guys) g.p.setLod(near2(g) < (S.perf === 'phone' ? 2.6 : 4.7) || g.walk || g.reach ? 'near' : 'far'); aimSpots(); if (view === 'me' && noted !== S.subject) { noted = S.subject; noteTex.redraw(); } ends.forEach((e, i) => { wcSigns[i].map = freeTex[+e.lavs.every(l => l.busy)]; });
      loud = brk ? guys.filter(g => g.act === 'chat' && !g.walk && heard(g) && near2(g) < 5).sort((a, b) => near2(a) - near2(b)).slice(0, bedtime() ? 1 : 4) : [];
      engineSide(view === 'me' ? clampTo(-Math.cos(yaw) * (at.z > eye.z ? 1 : -1) * (eye.x / 3), .55) : 0);
      for (const g of guys) { const p = g.p, still0 = !g.walk && !g.reach, night = mode !== 'day', on = p.lod === 'near' || view === 'above' || view === 'cabin'; if (p.lod === 'near') { p.socks(still0 && g.f[4] < wear * .75); p.messy(g.f[5] < wear * .8); } p.wear('blanket', on && night && still0 && (g.f[6] < .55 || g === me), LAPS.blanket, p.g, clothMat); p.wear('pillow', on && still0 && !g.you && g !== me && (night ? g.f[7] < .34 : g.f[7] < .06), LAPS.pillow[Math.floor(g.f[3] * 3)], p.g); p.wear('mask', p.lod === 'near' && !g.you && night && g.act === 'nap' && g.f[8] < .6, LAPS.mask, p.head); if (g.teddy && !g.bear) { g.bear = one(teddyG, planeMat, .02, .655, .17, g.seat, true); } if (g.bear) g.bear.visible = still0 && !g.prop.visible && !g.table?.visible && !g.glow; }
      { const d = clock - screenAt0; screenAt0 = clock; let new_ = false; for (let i = 0; i < 84; i++) { const g = seats[i + 6]; if (g) g.slept = g.act === 'nap' && !g.walk ? (g.slept || 0) + d : 0; const off = g && g !== me && !g.peer && mode !== 'day' && mode !== 'morning' && g.slept > 12, was = dimmed[i], to = off ? .035 : 1; if (was !== to) { dimmed[i] = still || first ? to : to < was ? Math.max(to, was - d / 16) : Math.min(to, was + d / 4); idles.setColorAt(i, grey.setScalar(dimmed[i])); new_ = true; } const mine0 = me && view === 'me' && i === (MYROW - 1) * 6 + me.col; screens[i] = (mine0 ? lit * 1.2 : dimmed[i]) + 2 * Math.round(lampK[i] * 15); } lampsOut(d); if (new_) idles.instanceColor.needsUpdate = true; }      // whoever sleeps doesn't need a screen: it slowly goes dark
    } spots.forEach(s => s.intensity = cur.n[5] * 1.3);
    bulb.k += ((mode === 'day' || mode === 'morning' || !S.lamp || !S.desk ? 0 : 1) - bulb.k) * (first || still ? 1 : 1 - Math.exp(-dt * 1.6)); bulb.all += ((mode === 'day' || mode === 'morning' ? 0 : 1) - bulb.all) * (first || still ? 1 : 1 - Math.exp(-dt * .8)); bulb.visible = S.desk; bulb.position.x = myMeal.visible || bowlOn() ? -.165 : -.03; bulb.shade.material.emissiveIntensity = bulb.k * .85; shadeMat.emissiveIntensity = bulb.all * .85; if (me && S.desk && bulb.k > .02) spots[0].intensity = bulb.k * .8;
    if (!still && brk && clock > strollAt) { strollAt = clock + 2 + Math.random() * 4.5; if (job.at === 'home' && job.next - clock > 9 && !fun.blocks()) sendSomeone(); }
    if (!still && brk && clock > reachAt && !reaching) { reachAt = clock + 26 + Math.random() * 24; const c = guys.filter(g => (g.col === 2 || g.col === 3) && g.row > 0 && canGo(g) && near2(g) < 7 && !(view === 'me' && g.row === MYROW)); if (c.length && !fun.name()) { reaching = c[Math.floor(Math.random() * c.length)]; reaching.reach = .001; reaching.act = 'rest'; swapBin(reaching, true); } }
    if (clock > coughAt) { coughAt = clock + (brk ? 25 : 110) + Math.random() * (brk ? 40 : 160); const c = guys.filter(g => g !== me && heard(g) && near2(g) < 7 && !g.sleepy); if (c.length && S.phase !== 'idle') { const g = c[Math.floor(Math.random() * c.length)]; nearSound(g, 'cough', brk ? .5 : .16, 7); } }
    if (clock > creakAt) { creakAt = clock + 170 + Math.random() * 190; if (S.phase !== 'idle' && !fun.name()) sfx(Math.random() < .5 ? 'creak' : 'tick', S.phase === 'focus' ? .5 : .8, V(clampTo(eye.x + .9 + Math.random() * .8, 2.1), 1.5 + Math.random() * .7, eye.z - (view === 'me' ? 1 : -1) * (.8 + Math.random() * 1.6))); }      // the plane itself: one soft creak or tick every few minutes, from behind
    for (const l of lavs) { l.k += (l.want - l.k) * (still ? 1 : 1 - Math.exp(-dt * 5)); l.leaf.rotation.y = l.k * 1.45; l.lamp.material.color.set(l.busy ? '#ff7a6b' : '#7be08f'); }
    if (shot) Object.assign(mine(), {act: 'rest', next: clock + 2, watch: {p: seatView()[0], till: clock + .5, happy: true}});      // smile for the picture
    for (const g of guys) {
      const p = g.p;
      const stage = stageOf(g); if (g.stage !== stage) { const was = g.stage; g.stage = stage; g.fresh = stage === 'break'; if (first || still) choose(g); else g.next = clock + .3 + (g === me ? 1.2 : Math.random() * (stage === 'break' ? 9 : 5)); if (g.fresh && !g.peer && was !== 'final') { strollAt = Math.max(strollAt, clock + 3); reachAt = Math.max(reachAt, clock + 12); } if (stage === 'final' && g.mealAt) g.mealEnd = Math.min(g.mealEnd, clock + Math.random() * 4); }
      if (g.walk || g.reach) p.setLod('near'); else if (clock > g.next) choose(g);
      const nap = g.act === 'nap', meal = !!g.mealAt && clock > g.mealAt && clock < g.mealEnd; if (g.mealAt && clock >= g.mealEnd) g.mealAt = 0;
      if (g === me) { const bowl = serveBowl(); if (meal && !bowl && !myMeal.visible) peek = clock; myMeal.visible = meal && !bowl; } else if (meal && !g.table && near2(g) < 11 || g.party && !g.table) { g.table = new T.Group(); g.table.position.set(0, .672, .395); one(trayG, planeMat, 0, 0, 0, g.table, true); one(mealG, shinyMat, -.03, .009, 0, g.table); g.fork = one(forkG, shinyMat, 0, 0, .02, p.hold); g.fork.rotation.x = 2.6; g.seat.add(g.table); } if (g.table) { g.table.visible = (meal || !!g.party) && g !== me && !g.walk; g.table.children[1].visible = !g.party; g.fork.visible = g.table.visible && clock < g.eatTill && p.lod === 'near'; }
      if (frames % 12 === 0 && g.row === MYROW) { const f = g.peer ? g.peer.flower : g === mine() ? myFlower() : ''; const dry = g.peer ? g.peer.dry : g === mine() && mine4() === 'dry'; if (g === mine()) { myRose.visible = f === 'table' && !myMeal.visible && !bowlOn(); myRose.dry(dry); sip(); } else g.vase?.pot.dry(dry); p.wear('stem', f === 'hand' && !dry && !g.walk, stemG, p.left, shinyMat); p.wear('drystem', f === 'hand' && dry && !g.walk, dryStemG, p.left, shinyMat); }
      if (g.vase) g.vase.visible = g.rose && g !== me && !g.walk && !g.table?.visible;
      { const f = folds[(g.row - 1) * 6 + g.col], down = g === me ? tray.visible : !!(g.table?.visible || g.vase?.visible || g.glow); if (f && !!f.hide !== down) { f.hide = down; stale = true; } }      // there is only one table: when it is down, it is not folded up in front of you anymore
      if (g.bag && g.bagTill && clock > g.bagTill) { g.bag.visible = false; g.bagTill = 0; }
      const busy = g.walk || g.reach || meal || g.party || g.play || g.bag?.visible; g.prop.visible = !busy && (g.act === g.work || stage === 'focus' && !nap && g.act !== 'lean'); g.cup.visible = stage === 'break' && !!g.cupAt && clock > g.cupAt && !busy && !g.prop.visible && !nap; g.zz.visible = nap && !g.walk;
      if (g.walk || g.reach) { if (p.belt) p.belt.visible = false; p.show('strap', 0); p.show('dangle', 0); p.shut.visible = false; p.open.visible = true; if (g.walk) stroll(g, dt, t); else reachBin(g, dt, t); continue; }
      if (nap) { const k = (t * .4 + g.o) % 1; g.zz.position.set(.18 + k * .08, 1.24 + k * .2, .1); g.zz.material.opacity = Math.sin(k * PI) * .9; }
      const slow = p.lod === 'far' && frames > 9 && !still && !g.peer && !g.play && clock - g.hop > 1.6 && clock - (g.waveAt ?? -9) > 3 && !(g.watch && clock < g.watch.till); if (slow && (frames + g.row * 6 + g.col) % 3) continue;      // far away and only sitting: a third of the pictures is enough
      const dt3 = slow ? dt * 3 : dt, k5 = still || first ? 1 : 1 - Math.exp(-dt3 * 5), [hx, hy, hz, L, R, Ly, Ry, shut, face, brow] = pose(g, t, dt3), h = p.neck.rotation, up = clock - g.hop, slouch = g === me ? 0 : wear * g.f[2]; h.x += (hx + slouch * .1 - h.x) * k5; h.y += (hy - h.y) * k5; h.z += (hz - h.z) * k5;
      if (p.lod === 'near') {
        const [a, b] = p.arms; a.rotation.x += (L - a.rotation.x) * k9; b.rotation.x += (R - b.rotation.x) * k9; a.rotation.y += (-Ly - a.rotation.y) * k9; b.rotation.y += (Ry - b.rotation.y) * k9; g.cup.rotation.x = -b.rotation.x * .6; g.cup.rotation.z = shake * .06; p.belt.visible = g.buckled; p.setFace(face); p.brows.position.y += (brow - p.brows.position.y) * k9;
        const loose = !g.buckled; p.show('strap', loose, () => one(strapG, planeMat, 0, 0, 0, g.seat)); const d = p.show('dangle', loose, () => one(dangleG, planeMat, 0, .533, .222, g.seat)); if (loose) d.rotation.x = Math.sin(t * 1.3 + g.o) * .025 + shake * .22;
        if (loud.includes(g) && talking(g) && inTurn(g) % 1 < .4 && clock > (g.syl || 0)) { const s = nearSay(g, Math.random() < .06 ? laugh(g) : CHAT[Math.floor(Math.random() * CHAT.length)], bedtime() ? .1 : .18, 5); g.saying = clock + (s ? s.buffer.duration : 0); g.syl = clock + 1.6; }      // one line per turn, then it's the other one's turn
      } else p.arms.forEach(a => a.rotation.set(0, 0, 0));
      p.g.position.x += (Math.sign(me ? me.x - g.x : 0) * .015 * (g.to || 0) - p.g.position.x) * k5; g.low = (g.low || 0) + ((g.to || 0) * .085 - (g.low || 0)) * k5; p.g.position.z += ((me && cabin.call === 'here' && g !== me && g.row === MYROW ? -.09 : .01 + (g.to || 0) * .05) - p.g.position.z) * k5;             // neighbours lean back so you can talk to her
      p.g.rotation.z += ((g.tip || 0) + Math.sin(g.o * 5) * slouch * .07 - p.g.rotation.z) * k5; p.g.rotation.x += (-slouch * .1 - p.g.rotation.x) * k5;
      if (p.moves?.length) { const on = brk && !still, c = (t + g.o) % 24; for (const [k, m, j] of p.moves) { if (k === 'swing') m.rotation.z = on ? Math.sin(t * 2.1) * .16 : 0; else if (k === 'hand') m.quaternion.setFromAxisAngle(p.moves.find(q => q[1] === m)[3], AVATAR.hand(j)); else if (k === 'spin') { if (on) m.rotation.y += dt * .5; } else if (k === 'flapL' || k === 'flapR') m.rotation.y = on ? (k === 'flapL' ? -1 : 1) * (.09 - Math.sin(t * 1.9) * .09) : 0; else if (k === 'flame') { m.visible = on; m.scale.y = .9 + Math.sin(t * 23) * .08 + Math.sin(t * 37) * .06; } else if (k === 'lid') m.rotation.x = on ? 1.1 * k01((c - 18) / .7) * k01((22 - c) / .9) : 0; else if (k === 'bag') { const lap = g !== me && !g.prop.visible && !busy && !g.vase?.visible; m.scale.setScalar(lap ? .8 : .9); m.rotation.set(lap ? .06 : -.1, lap ? PI : .3, 0); m.position.set(lap ? 0 : -.1, lap ? -.34 : -3.62, lap ? .27 : 2.25); }      // on your lap when your hands are free, otherwise under the seat in front of you
 else if (k === 'float') m.position.y = on ? Math.sin(t * 1.3) * .05 : 0; else if (k === 'lamp') m.visible = mode !== 'day' && mode !== 'morning'; else { const q = on ? Math.max(0, Math.sin(t * 1.7 + j * 2.4)) ** 14 : 0; m.visible = q > .02; m.scale.setScalar(.75 * q + .001); } } }      // things that move hold still while you study
      if (p.lod === 'near') gaze(g, t, dt, hx, hy); p.shut.visible = shut || (!still && (t * g.blink + g.o) % 1 > .97); p.open.visible = !p.shut.visible;
      p.g.position.y = BY - g.low - slouch * .025 + (up < .5 ? Math.abs(Math.sin(up * PI * 4)) * .05 * (1 - up * 2) : 0); p.g.scale.y = SCALE * (1 + Math.sin(t * (nap ? 1.1 : 1.6) + g.o) * .007);
    }
    if (reaching && !reaching.reach) reaching = null;
    for (const l of leaves) { const k = (clock - l.t0) / .8; l.visible = k < 1 && l.g.prop.visible; if (l.visible) l.rotation.z = .2 + k * (PI - .4); }
    { const on = S.phase === 'break' && !S.last; if (on !== funOn) { funOn = on; if (on) fun.plan((S.endAt - S.startAt) / 1000); else fun.stop(); } fun.step(dt, clock, on && !still, left(S, Date.now()) / 1000); }
    attendant(dt, t);
    callLamp.material.color.set(cabin.call ? '#ffb03a' : '#8d97ad'); callGlow.visible = !!cabin.call;
    if (view === 'me') { const s = $('time').textContent + S.phase + !!S.pausedAt + S.last + S.subject + mode; if (s !== shown) { shown = s; myTex.redraw(); } }
    if (skies[skyNow]) { skies[skyNow].offset.x = -(t * .0035) % 1; thin[skyNow].offset.x = -(t * .035) % 1; } outside.rotation.z = Math.sin(t * .05) * .035;
    { const u = dust.material.uniforms; u.t.value = t; u.from.value = eye.z; u.dir.value = view === 'me' ? 1 : -1; u.big.value = (post ? canvas.height * drawn() : canvas.height) * cam.projectionMatrix.elements[5] * .5; u.sunMap.value = sun.shadow.map?.texture || null; dust.visible = !!u.sunMap.value; dust.geometry.setDrawRange(0, S.perf === 'low' ? 500 : DUST); }
    airK += ((S.phase === 'idle' && !still ? 1 : 0) - airK) * (first ? 1 : 1 - Math.exp(-dt / 5)); mist.visible = airK > .01; mist.material.uniforms.k.value = airK; mist.material.uniforms.t.value = steam.material.uniforms.t.value = t;
    { const roll = -outside.rotation.z; leaned += (roll - leaned) * (still ? 1 : 1 - Math.exp(-dt * 1.6)); sway.value.set(still ? 0 : leaned * .55 + shake * .02, t * .55); for (const k of ['water', 'tea', 'juice']) if (items[k]?.visible) items[k].wet.rotation.set(still ? 0 : Math.sin(t * .8) * .012, 0, still ? 0 : leaned * 2.2 + shake * .06); }      // drinks stay level while the plane leans

    const v = view === 'me' ? myView() : shot ? seatView() : VIEWS[view], cut = jump, k = still || jump ? 1 : 1 - Math.exp(-dt * 4), tall = cam.aspect < .8; jump = false;
    const looks = cabin.call === 'here' && (!job.ask || clock - job.askAt < 7);      // when she waits longer, you can look somewhere else
    if (view === 'me' && looks && clock - peek > 2.4) { v[0].add(V(-.12 * Math.sign(v[0].x - .5), .05, .3)); }                // lean forward to see past the neighbours
    eye.lerp(v[0], k); at.lerp(v[1], k); fov += (v[2] * (tall && !shot ? 1.3 : 1) - fov) * k;
    let toYaw = yawT, toPitch = pitchT; if (view === 'me' && clock - seen > 3) { if (looks) { const a = Math.atan2(crew.position.x - eye.x, job.z - eye.z) - Math.atan2(at.x - eye.x, at.z - eye.z); toYaw = a * .88; toPitch = -.12; } if (clock - peek < 2.4) { toYaw = 0; toPitch = -.85; } }
    if (shot) yaw = pitch = toYaw = toPitch = 0;                              // the picture doesn't care where you looked last
    const ky = still ? 1 : grab ? .2 : 1 - Math.exp(-dt * 5); yaw += (toYaw - yaw) * ky; pitch += (toPitch - pitch) * ky;
    const up = Math.max(0, 1 - (clock - lift) / 6), climb = still ? 0 : Math.sin(Math.min(1, up) * PI) * .07 * (view === 'me' ? -1 : 1);
    cam.position.copy(eye); cam.position.y += Math.sin(t * .45) * .008 + shake * .004 + (still ? 0 : Math.sin(t * 31) * .0025 * up); cam.lookAt(at); cam.rotateOnWorldAxis(V(0, 1, 0), yaw); cam.rotateX(pitch - climb); cam.rotateZ(Math.sin(t * .23) * .006 + shake * .0012);
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
    for (const g of guys) if (g.peer && g.tag) {      /* a friend's name: a small label above the head, kept inside the picture (from your own seat the head is right at the top). Only while they are in the picture, so nothing sticks to the edge while you study. And a friend you look at looks back at you */
      const q = LOOK.copy(headOf(g)).setY(1.37).project(cam), inView = !shot && q.z < 1 && Math.abs(q.x) < 1; g.tag.hidden = !inView || !pin(g.tag, headOf(g).setY(1.37));
      const sees = view === 'me' && !shot && !g.walk && headOf(g).sub(cam.position).normalize().dot(cam.getWorldDirection(LOOK)) > .86; g.seenAt = sees ? g.seenAt ?? clock : null;
      if (sees && clock - g.seenAt > .6 && !(g.watch?.happy && clock < g.watch.till)) { g.back ??= {p: V(0, 0, 0), till: 0}; g.back.p.copy(cam.position); g.back.till = clock + .8; g.watch = g.back; } }
    scene.updateMatrixWorld(); steaming(); crowd.step(); if (cut || veilAt.distanceToSquared(cam.position) > 1e-4) { veilAt.copy(cam.position); const near = q => q[0].distanceToSquared(veilAt); crowd.veils(veilAt, shot ? [] : seatBack.filter(q => near(q) > .09).sort((a, b) => near(a) - near(b)).slice(0, 10)); }
    if (clock > shadowAt) shadows(); if (clock > picAt && frames > 4 && (post?.on || mode !== 'day')) takePicture(); mirrorWindows(dt, cut); place(); crowd.view(cam); frames++;
    const b = $('bubble'), o = $('offer'), here = cabin.call === 'here'; b.hidden = !(talker && clock < talkEnd) || !pin(b, talker.seat.position.clone().setY(1.38));
    if (o.hidden === here) { o.hidden = !here; if (here) offer(); } if (here) { if (job.item && !o.dataset.done) offer(job.item); pin(o, V(crew.position.x, 1.42, job.z), true); }
    if (post && !post.off) {
      if (timer && !asked) { asked = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, asked); asked.open = true; }
      post.render({t, blend, mode, view, ray: RAY, sunCol: cur.sun, power: sun.intensity, cut});
      if (asked?.open) { gl.endQuery(timer.TIME_ELAPSED_EXT); asked.open = false; } else if (asked && gl.getQueryParameter(asked, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) spent = (spent || 0) * .7 + gl.getQueryParameter(asked, gl.QUERY_RESULT) / 1e6 * (spent ? .3 : 1); gl.deleteQuery(asked); asked = null; }
    } else renderer.render(scene, cam);
    if (shot) { if (++shot.n === 22) { const {done} = shot, c = document.createElement('canvas'), w = canvas.width, h = canvas.height, k = Math.min(w, h * 1.75); c.width = 560; c.height = 320; c.getContext('2d').drawImage(canvas, (w - k) / 2, (h - k / 1.75) / 2, k, k / 1.75, 0, 0, 560, 320); shot = null; clearView(false); applyView(); done(c); } } else tune(dt);
    requestAnimationFrame(frame);
  }
  function size() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); stale = true; post?.size(drawn()); }
  if (typeof makeMoments === 'function') fun = makeMoments({T, V, piece, one, scene, cam, guys, eye, glow, flare, paper, mats: {plane: planeMat, shiny: shinyMat, cloth: clothMat}, sound: (k, v, p, hz) => sfx(k, v, p, hz), say, laugh, me: () => me, view: () => view, crewBody: body,
    soap: new T.MeshStandardMaterial({color: '#dff1ff', transparent: true, opacity: .36, roughness: .04, depthWrite: false}), aisleFree: () => job.at === 'home' && !cabin.call && !strollers().length && job.next - clock > 18, holdCart: () => { if (job.at === 'home') job.next = Math.max(job.next, clock + 30); }, crewFree: () => job.at === 'home' && !cabin.call && !strollers().length && job.next - clock > 26,
    sendCrew: g => { job.party = g; job.sing = false; }, crewHere: () => job.at === 'sing', crewAt: () => V(crew.position.x, 1.3, job.z), crewHands: () => { const q = lady.hold.getWorldPosition(V(0, 0, 0)); body.worldToLocal(q); return q.setX(0); }, crewSings: on => { job.sing = on; if (!on && !fun.name()) job.party = null; }, crewDone: () => { job.party = null; job.next = Math.max(job.next, clock + 20); }}); cabin.fun = fun;

  /* friends: everybody has a real seat in your row (takeSeat in friends.js), the people who sat there come back later */
  function dress(g, key, make) {
    if (g.wears === key) return; g.wears = key; if (g.walk) sitDown(g); if (g.reach) endReach(g); const a = g.p, b = make(); for (const m of Object.values(a.extra)) m.removeFromParent(); g.seat.remove(a.g); b.g.scale.setScalar(SCALE); b.g.position.set(0, BY, .01); g.seat.add(b.g); b.hold.add(g.cup); if (g.fork) b.hold.add(g.fork);
    if (!a.neck.visible) hideFace(b); Object.assign(g, b, {p: b, head: b.name}); g.voice = g.peer ? {...voiceOf('', g.peer.name.length), who: lookOf(g.peer.who).girl ? 'girl' : 'boy'} : g.own; b.setLod(a.lod || 'far'); stale = true;
  }
  const dressUp = (g, who, wear) => { const l = [...Object.values(wear), hairOf(who)]; need(l, () => seatFriends()); const h = g.peer ? undefined : Math.floor(S.mins / 60); dress(g, who + wearText(wear) + missing(l).length + (l.includes('studymedal') ? h : ''), () => avatar(who, wear, h)); };      // a thing that is still loading is put on as soon as it's here
  function seatFriends(list = mates) {
    const my = mine(), row = guys.filter(g => g.row === MYROW), colOf = m => m.near ? MYCOL[m.kind] : 5 - MYCOL[m.kind];      /* near: on your side of the aisle. The other side is the same three seats mirrored */
    for (const g of row) { const p = g === my ? null : list.find(m => colOf(m) === g.col); if (g.peer && g.peer.id !== p?.id) { g.tag.remove(); g.peer = g.tag = null; g.stage = ''; } if (p) { if (!g.peer || g.peer.name !== p.name) { g.tag?.remove(); g.tag = document.createElement('div'); g.tag.className = 'nameTag'; g.tag.textContent = p.name; g.tag.hidden = true; $('bubble').before(g.tag); } g.peer = p; dressUp(g, p.who, p.wear); } else if (g === my) dressUp(g, S.who, shot ? shot.wear : S.wear); else dress(g, g.npc.join(''), () => person(...g.npc));
      /* a friend's table, laid out like your own: the rose on the left, what they ordered on the right, the bowl of beans and the dessert in the middle. The lamp is one of the cabin's lamps (lampsOut) */
      const has = g.peer?.flower === 'table', t = (g.peer?.tray || '').split(','), things = t.filter(q => items[q] || q === 'bowl' || q === 'treat').join();
      if ((has || things) && !g.vase) { g.vase = new T.Group(); g.vase.position.set(0, .672, .395); one(trayG, planeMat, 0, 0, 0, g.vase, true); g.vase.pot = vase(-.14, .055, g.vase); g.vase.extra = []; g.vase.has = ''; g.seat.add(g.vase); }
      if (g.vase && g.vase.has !== things) { g.vase.has = things; for (const o of g.vase.extra) o.removeFromParent(); const copy = o => { const c = o.clone(); c.visible = true; g.vase.add(c); return c; }, k = t.find(q => items[q]); g.vase.extra = [];
        if (k) { items[k].fill(.7); g.vase.extra.push(copy(items[k])); items[k].fill(items[k].visible ? snack.left : 1); } if (t.includes('bowl')) g.vase.extra.push(copy(served.fresh)); if (t.includes('treat')) g.vase.extra.push(copy(served.treat)); stale = true; }
      if (g.vase) g.vase.pot.visible = !!has && !t.includes('bowl'); g.rose = !!(has || things); }
  }
  /* you in your seat with other clothes on. A few pictures are added up first, one with every picture of the shop, so nothing hangs */
  let away = []; const clearView = on => {        // the camera is where the two rows in front of you are, so they step aside for the picture, with their seats and bags
    for (const g of guys) if (g.row === MYROW - 1 || g.row === MYROW - 2) g.seat.visible = !on && !(g.walk?.at === 'in' && g.walk.lav?.k < .05);
    for (const e of away) e.hide = false; away = on ? fields.flatMap(f => f.at).filter(e => !e.hide && e.c.z > myZ + .5 && e.c.z < myZ + 2.4 && e.c.y < 1.2 && Math.abs(e.c.x) < 2.1) : []; for (const e of away) e.hide = true; stale = true;
  };
  cabin.seatPic = (wear, done) => { if (wear || shot) { shot = wear && {wear, done, n: 0}; clearView(!!shot); applyView(); } };
  cabin.friends = seatFriends; cabin.wave = id => { const g = guys.find(q => id ? q.peer?.id === id : q === mine()); if (g && !g.walk) { g.waveAt = clock; if (!id) for (const q of guys) if (q.peer) q.watch = {p: headOf(g).clone(), till: clock + 2.8, happy: true};      // friends look at you when you wave
    if (id && S.phase === 'break') nearSay(g, laugh(g), .18, 6); } };
  const photo = (w, list, tune) => {             // small pictures made with the same models
    const room = new T.Scene(), eye2 = new T.PerspectiveCamera(24, 1, .1, 50), to = new T.WebGLRenderTarget(w, w), sun2 = new T.DirectionalLight('#fff4e2', .85), skin = std({roughness: .6}), out = [], px = new Uint8Array(w * w * 4); eye2.position.set(0, .05, 7.6); eye2.lookAt(0, -.12, 0); sun2.position.set(2, 3, 5); room.add(new T.HemisphereLight('#ffffff', '#b9a9b4', .75), sun2); tune?.(room, eye2);
    for (const q of list) { const parts = []; q.traverse(o => { if (o.isMesh && !o.material.map) o.material = skin; else if (o.d) parts.push(o); }); const lent = parts.filter(o => !o.look.geo); for (const o of parts) o.add(new T.Mesh(o.geometry, skin)); room.add(q); renderer.setRenderTarget(to); renderer.render(room, eye2); renderer.readRenderTargetPixels(to, 0, 0, w, w, px); room.remove(q); for (const o of lent) { o.look.geo?.dispose(); o.look.geo = null; } const c = document.createElement('canvas'); c.width = c.height = w; const x = c.getContext('2d'), d = x.createImageData(w, w); for (let y = 0; y < w; y++) for (let i = 0; i < w * 4; i++) { const v = px[(w - 1 - y) * w * 4 + i] / 255; d.data[y * w * 4 + i] = i % 4 === 3 ? 255 : 255 * (v < .0031 ? v * 12.92 : 1.055 * v ** .4167 - .055); } x.putImageData(d, 0, 0); out.push(c); }
    renderer.setRenderTarget(null); to.dispose(); return out;
  };
  cabin.portraits = (list, w = 128) => photo(w, list.map(([who, wear]) => avatar(who, wear).g), (r, c) => { r.background = C('#8fb2e6'); c.position.set(0, .1, 9.2); c.lookAt(0, -.1, 0); });
  cabin.rosePic = () => photo(240, [new T.Mesh(roseG)], (r, c) => { r.background = C('#ffffff'); c.position.set(.12, .34, .92); c.lookAt(0, .155, 0); c.updateMatrixWorld(); })[0];
  for (const k in items) items[k].visible = false; myMeal.visible = false; applyView();
  new ResizeObserver(size).observe(canvas); requestAnimationFrame(frame);
}
