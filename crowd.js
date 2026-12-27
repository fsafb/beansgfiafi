/* Everybody on board, drawn in one go. A person is made of many small parts (head, hair, arms, shoes, the book in their hands).
   Drawing each part by itself means hundreds of small jobs per picture. Here all shapes lie in one big list, and every part only has
   one row in a small table: where it is, which colours it has, where the eyes look. Closest first, so hidden pixels are never coloured in. */
function makeCrowd({T, renderer, scene, shapeOf, geo}) {
  let ext = null; const gl = renderer.getContext(), plug = () => { ext = gl.getExtension('WEBGL_multi_draw'); }, WIDE = 48, ROWS = 512, colours = new Float32Array(WIDE * ROWS * 4), rowOf = new Map(), spots = new Map(), KIND = {skin: 1, blush0: 1, blush1: 1, blush2: 1, blush3: 1, hair: 2, hat: 2, white: 3, ink: 4, iris: 5};
  plug();
  const table = (data, w, h) => { const t = new T.DataTexture(data, w, h, T.RGBAFormat, T.FloatType); t.needsUpdate = true; return t; }, inks = {value: table(colours, WIDE, ROWS)};

  /* the big list. More shapes can come later, then it grows */
  let pos = [], nor = [], tag = [], idx = [], points = 0, marks = 0, used = 0, dirty = true; const SHARED = new T.BufferGeometry(), LIGHT = new T.BufferGeometry();
  function spot(d, ears) {                        // where a shape lies in the list, and how big it is. ears: which slots are skin, because light shines through ears
    let e = spots.get(d); if (e) return e; const s = shapeOf(d), n = s.slot.length, box = new T.Box3().setFromBufferAttribute(s.pos), ball = box.getBoundingSphere(new T.Sphere()), N = new Int8Array(n * 4), G = new Uint8Array(n * 4); ball.radius = 0; const v = new T.Vector3();
    for (let i = 0; i < n; i++) { N[i * 4] = s.nor.array[i * 3]; N[i * 4 + 1] = s.nor.array[i * 3 + 1]; N[i * 4 + 2] = s.nor.array[i * 3 + 2]; G[i * 4] = s.slot[i]; G[i * 4 + 1] = s.ao[i]; if (ears?.[s.slot[i]]) G[i * 4 + 2] = 255 * Math.min(1, Math.max(0, (Math.abs(s.pos.array[i * 3]) - .85) / .07)); ball.radius = Math.max(ball.radius, v.fromBufferAttribute(s.pos, i).distanceTo(ball.center)); }
    const add = I => { const at = marks, q = new Uint32Array(I.length); for (let i = 0; i < I.length; i++) q[i] = I[i] + points; idx.push(q); marks += q.length; return [at * 4, q.length]; };
    e = {ball, full: add(s.idx.array)}; e.less = s.less ? add(s.less) : e.full; pos.push(s.pos.array); nor.push(N); tag.push(G); points += n; dirty = true; spots.set(d, e); return e;
  }
  function pack() {
    const join = (list, A, n) => { const q = new A(n); let at = 0; for (const a of list) { q.set(a, at); at += a.length; } return q; }; pos = [join(pos, Float32Array, points * 3)]; nor = [join(nor, Int8Array, points * 4)]; tag = [join(tag, Uint8Array, points * 4)]; idx = [join(idx, Uint32Array, marks)];
    SHARED.dispose(); LIGHT.dispose(); const at = {position: new T.BufferAttribute(pos[0], 3), normal: new T.BufferAttribute(nor[0], 4, true), tag: new T.BufferAttribute(tag[0], 4)}, index = new T.BufferAttribute(idx[0], 1); for (const g of [SHARED, LIGHT]) { for (const k in at) g.setAttribute(k, at[k]); g.setIndex(index); } LIGHT.setDrawRange(0, marks - 3); dirty = false;      // the two lengths tell the drawing call below which list is meant
  }
  /* the last used colours stand at the end. When the table is full, the oldest looks of friends and yourself that nobody wears anymore make room */
  function room() { const worn = new Set(); scene.traverse(o => { if (o.d) worn.add(o.row); }); const old = [...rowOf].filter(([k, r]) => /^(you|item)/.test(k) && !worn.has(r)); for (const [k, r] of old.slice(0, Math.max(1, old.length - 64))) { rowOf.delete(k); empty.push(r); } }
  const empty = []; function row(pal, names, key) { if (rowOf.has(key)) { const r = rowOf.get(key); rowOf.delete(key); rowOf.set(key, r); return r; } if (!empty.length && used >= ROWS) room(); const r = empty.length ? empty.pop() : used++; if (r >= ROWS) throw new Error('too many colours'); pal.forEach((c, i) => colours.set([c.r, c.g, c.b, KIND[names[i]] || 0], (r * WIDE + i) * 4)); inks.value.needsUpdate = true; rowOf.set(key, r); return r; }

  /* one part of somebody. It behaves like any other object in the cabin, only the drawing happens here */
  class Part extends T.Object3D {
    constructor(look) { super(); this.x = this.y = 0; this.wear(look); }
    wear(look) { Object.assign(this, {d: look.d, look, row: look.row, rough: look.rough, eye: !!look.eye, at: spot(look.d), less: false}); return this; }
    get geometry() { return this.look.geo ||= geo(this.look.d, this.look.pal); }                  // a normal mesh, for the small portraits
  }
  const look = (d, pal, names, key, rough, eye) => ({d, pal, row: row(pal, names, key), rough, eye});

  /* the tables: one row per drawn part = 4 texels. Main picture, window mirror, all-round picture and shadows each have their own */
  let MAX = 1024; const list = kind => { const l = {kind, data: new Float32Array(MAX * 16), counts: new Int32Array(MAX), starts: new Int32Array(MAX), n: 0}; l.tex = table(l.data, 4, MAX); return l; }, lists = {view: list('view'), mirror: list('mirror'), all: list('all'), light: list('light')}, rows = {value: lists.view.tex}, rowsL = {value: lists.light.tex}; let now = lists.view;
  const HEAD = 'uniform highp sampler2D rows, inks; attribute vec4 tag; varying vec4 vPart;\n', SPOT = `
    vec4 r0 = texelFetch(rows, ivec2(0, gl_DrawID), 0), r1 = texelFetch(rows, ivec2(1, gl_DrawID), 0), r2 = texelFetch(rows, ivec2(2, gl_DrawID), 0), r3 = texelFetch(rows, ivec2(3, gl_DrawID), 0);`, SLIDE = `
    { vec4 ink = texelFetch(inks, ivec2(int(tag.x), int(r3.x)), 0); if (fract(r3.x) > .25) { vec2 k = r3.zw * (ink.a > 2.5 && ink.a < 3.5 ? .74 : 1.); transformed += vec3(k, -dot(k, normal.xy) / max(.35, normal.z)); } }`;      // eyes slide over the face; the light in them stays behind a little
  /* only with the shader: a thin line of light around the edges, skin that turns a bit red where sunlight fades out, ears that glow when the sun is behind them, a bright window in the eyes */
  const lit = {rim: {value: new T.Color(0, 0, 0)}, glint: {value: new T.Color(0, 0, 0)}}, LIT = `varying vec4 vPart; uniform vec3 rim, glint;
    vec3 bleed(float s) {
      #ifdef BEAN_SOFT
      if (vPart.y > .5 && vPart.y < 1.5 && vPart.z < .5) return vec3(pow(s, .55), s, s * (.9 + .1 * s));
      #endif
      return vec3(s); }\n`, GLOW = `
    #ifdef BEAN_SOFT
    if (vPart.z > .5) { if (vPart.y > 2.5 && vPart.y < 3.5) reflectedLight.directDiffuse += glint; }
    else { float edge = pow(1. - saturate(dot(normal, geometry.viewDir)), 2.6), high = smoothstep(-.35, .75, dot(normal, viewMatrix[1].xyz)); reflectedLight.directDiffuse += rim * edge * high * (vPart.y > .5 && vPart.y < 1.5 ? .45 : 1.) * (.12 + diffuseColor.rgb);
      #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
      if (vPart.w > .02) { vec4 q = vDirectionalShadowCoord[1]; q.z -= .0022; reflectedLight.directDiffuse += vPart.w * diffuseColor.rgb * vec3(1., .24, .13) * directionalLights[1].color * .16 * saturate(.35 - dot(normal, directionalLights[1].direction)) * getShadow(directionalShadowMap[1], directionalLightShadows[1].shadowMapSize, directionalLightShadows[1].shadowBias, directionalLightShadows[1].shadowRadius, q); }
      #endif
    }
    #endif`;
  const patch = (m, r, normals) => { m.onBeforeCompile = s => { s.uniforms.rows = r; s.uniforms.inks = inks; let v = HEAD + s.vertexShader;
      if (normals) v = v.replace('#include <color_vertex>', SPOT + '\nvec4 ink0 = texelFetch(inks, ivec2(int(tag.x), int(r3.x)), 0); vColor = ink0.rgb * (.22 + .78 * tag.y / 255.); vPart = vec4(r3.y, ink0.a, fract(r3.x) > .25 ? 1. : 0., tag.z / 255.);').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(dot(r0.xyz, normal), dot(r1.xyz, normal), dot(r2.xyz, normal));').replace('#include <begin_vertex>', 'vec3 transformed = position;' + SLIDE + ' { vec4 p = vec4(transformed, 1.); transformed = vec3(dot(r0, p), dot(r1, p), dot(r2, p)); }');
      else v = v.replace('#include <begin_vertex>', SPOT + ' vec3 transformed = position; vPart = vec4(0.); { vec4 p = vec4(transformed, 1.); transformed = vec3(dot(r0, p), dot(r1, p), dot(r2, p)); }'); s.vertexShader = v;
      if (normals) { Object.assign(s.uniforms, lit); s.fragmentShader = LIT + s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPart.z > .5 ? .3 : abs(vPart.x);').replace('#include <lights_fragment_begin>', T.ShaderChunk.lights_fragment_begin.replaceAll('receiveShadow', 'receiveShadow && vPart.x > 0.').replace(/directLight\.color \*= (\( directLight\.visible[^;]*directionalShadowMap[^;]*);/, 'directLight.color *= bleed( $1 );')).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + GLOW); } }; return m; };
  const mat = patch(new T.MeshStandardMaterial({vertexColors: true, roughness: .6}), rows, true), dark = patch(new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking}), rowsL, false);
  const body = new T.Mesh(SHARED, mat), shadow = new T.Mesh(LIGHT, mat); body.receiveShadow = true; shadow.castShadow = true; shadow.customDepthMaterial = dark; shadow.layers.set(1); let mute = false; shadow.onBeforeRender = () => { mute = true; }; shadow.onAfterRender = () => { mute = false; }; for (const o of [body, shadow]) { o.frustumCulled = false; o.matrixAutoUpdate = false; scene.add(o); }

  /* the graphics card gets the whole table with one call. Browsers that can't do that get the same rows one after the other */
  const draw = gl.drawElements.bind(gl), src = gl.shaderSource.bind(gl), places = new WeakMap(); gl.shaderSource = (s, t) => src(s, t.includes('gl_DrawID') ? ext ? t.replace('#version 300 es\n', '#version 300 es\n#extension GL_ANGLE_multi_draw : require\n') : t.replace('#version 300 es\n', '#version 300 es\nuniform highp int part_;\n').replaceAll('gl_DrawID', 'part_') : t);
  gl.drawElements = (mode, count, type, start) => { const l = count === marks ? now : count === marks - 3 ? lists.light : null; if (!l || type !== gl.UNSIGNED_INT) return draw(mode, count, type, start); if (!l.n || mute) return;
    if (ext) return ext.multiDrawElementsWEBGL(mode, l.counts, 0, type, l.starts, 0, l.n); const p = gl.getParameter(gl.CURRENT_PROGRAM); let u = places.get(p); if (!u) places.set(p, u = gl.getUniformLocation(p, 'part_')); for (let i = 0; i < l.n; i++) { gl.uniform1i(u, i); draw(mode, l.counts[i], type, l.starts[i]); } };

  /* which parts are in the picture */
  const parts = [], hits = [], see = new T.Frustum(), M = new T.Matrix4(), c = new T.Vector3(), ball = new T.Sphere(), veil = [];
  const collect = o => { if (o.d) parts.push(o); };
  /* A seat back hides what is completely behind it: between the four lines from the eye over its corners */
  function veils(eye, backs) { veil.length = 0; for (const q of backs) { const P = new T.Plane().setFromCoplanarPoints(q[0], q[1], q[2]); if (P.distanceToPoint(eye) > 0) P.negate(); const sides = q.map((a, i) => { const s = new T.Plane().setFromCoplanarPoints(eye, a, q[(i + 1) % 4]); if (s.distanceToPoint(q[(i + 2) % 4]) < 0) s.negate(); return s; }); veil.push([P, ...sides]); } }
  const veiled = () => veil.some(v => v.every(p => p.distanceToPoint(ball.center) > ball.radius));
  function fill(l, cam, extra) {                  // cam = null: everything, as for the all-round picture and the shadows
    hits.length = 0; const light = l.kind === 'light', all = !cam; if (cam) see.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const near = cam && 1.56 / Math.tan(cam.fov * Math.PI / 360) * (S.perf === 'phone' ? .55 : Math.max(1, renderer.domElement.height / 1080));
    const take = o => {
      if (light ? !o.castShadow || !(o.layers.mask & 2) : !(o.layers.mask & 1)) return; const e = o.at, m = o.matrixWorld.elements; ball.center.copy(e.ball.center).applyMatrix4(o.matrixWorld); let less = !light || !!o.thrift, far = 0;
      if (cam) { ball.radius = e.ball.radius * Math.hypot(m[4], m[5], m[6]) + (o.eye ? .02 : 0); if (!see.intersectsSphere(ball)) return; if (l === lists.view && veil.length && veiled()) return; far = ball.center.distanceTo(cam.position); const lim = near * (o.small ? 2.35 : 1); less = far > (l === lists.view && o.less ? lim * .95 : lim); if (l === lists.view) o.less = less; } hits.push([far, o, less]); };
    parts.forEach(take); extra?.forEach(take); if (cam) hits.sort((a, b) => a[0] - b[0]);
    if (hits.length > MAX) { MAX = hits.length + 256; for (const q of Object.values(lists)) { q.tex.dispose(); q.data = new Float32Array(MAX * 16); q.counts = new Int32Array(MAX); q.starts = new Int32Array(MAX); q.tex = table(q.data, 4, MAX); } rows.value = lists.view.tex; rowsL.value = lists.light.tex; }
    l.n = hits.length; for (let i = 0; i < l.n; i++) { const [, o, less] = hits[i], m = o.matrixWorld.elements, k = i * 16, e = less ? o.at.less : o.at.full, D = l.data; D[k] = m[0]; D[k + 1] = m[4]; D[k + 2] = m[8]; D[k + 3] = m[12]; D[k + 4] = m[1]; D[k + 5] = m[5]; D[k + 6] = m[9]; D[k + 7] = m[13]; D[k + 8] = m[2]; D[k + 9] = m[6]; D[k + 10] = m[10]; D[k + 11] = m[14]; D[k + 12] = o.row + (o.eye ? .5 : 0); D[k + 13] = o.receiveShadow ? o.rough : -o.rough; D[k + 14] = o.eye ? o.x : 0; D[k + 15] = o.eye ? o.y : 0; l.starts[i] = e[0]; l.counts[i] = e[1]; }
    l.tex.needsUpdate = true; if (!light) { now = l; rows.value = l.tex; }
  }
  return {Part, look, mat, plug, body, rim: lit.rim.value, glint: lit.glint.value, veils, know: spot,
    step() { if (dirty) pack(); parts.length = 0; scene.traverseVisible(collect); }, light: () => fill(lists.light, null), view: cam => fill(lists.view, cam), all: () => fill(lists.all, null),
    mirror(cam, root) { const more = []; for (const r of root || []) if (r) r.traverseVisible(o => { if (o.d) more.push(o); }); fill(lists.mirror, cam, more); }, count: () => lists.view.n, one: !!ext};
}
