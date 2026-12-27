/* The "Shader" look: real sunbeams, soft shadows, 3D clouds, glow, far blur and film colours. Off = the plain picture from cabin.js.
   Order per frame: scene (HDR) -> air at half size (sunbeams + contact shadows) -> glow -> mix -> add to the last pictures -> screen.
   The cabin barely moves, so every frame only takes a few samples, each time different ones, and the frames add up to a full, sharp picture.
   That is also why the scene can be drawn smaller than the screen (post.scale) without looking smaller. */
function makePost({small = 1, T, renderer, scene, cam, sun, key, outside, still, panes = {z: 0, gap: 1, open: [0]}}) {      // panes: where the sunny windows are and how far each blind is up
  const gl = renderer.getContext(); if (!renderer.capabilities.isWebGL2 || !gl.getExtension('EXT_color_buffer_float')) return null;
  const V2 = (x = 1, y = 1) => new T.Vector2(x, y), V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), C = (r, g, b) => new T.Color(r, g, b);

  /* ---- soft shadows: sharp where something touches, softer further away. Added to every lit material while the shader is on ---- */
  const SOFT = [[sun, 94 / small], [key, 90 / small]], LOOKS = small > 1 ? [4, 5] : [5, 7], LEAST = (2.2 / small ** .5).toFixed(2), MOST = (34 / small).toFixed(1);                                    // how fast a shadow gets soft, in shadow-map pixels per depth unit. The part after the comma carries the frame number into the shader
  const chunk = 'shadowmap_pars_fragment', mark = '#if defined( SHADOWMAP_TYPE_PCF )';
  if (!T.ShaderChunk[chunk].includes('BEAN_SOFT')) T.ShaderChunk[chunk] = T.ShaderChunk[chunk].replace(mark, `#if defined( BEAN_SOFT )
    { vec2 px = 1. / shadowMapSize; float seed = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), frame = floor(fract(shadowRadius) * 16. + .5), a0 = 6.2832 * fract(seed + frame * .618034), r0 = fract(seed * 7.31 + frame * .754878), n = 0., z = 0., wide = min(${MOST}, shadowRadius * .22);
      for (int i = 0; i < ${LOOKS[0]}; i++) { float f = float(i), a = a0 + f * 2.399963; float d = unpackRGBAToDepth(texture2D(shadowMap, shadowCoord.xy + vec2(cos(a), sin(a)) * sqrt((f + r0) / ${LOOKS[0]}.) * wide * px)); if (d < shadowCoord.z - .0008) { n++; z += d; } }
      if (n > 0.) { float r = clamp((shadowCoord.z - z / n) * shadowRadius, ${LEAST}, ${MOST}), s = 0.;
        for (int i = 0; i < ${LOOKS[1]}; i++) { float f = float(i), a = a0 + f * 2.399963; s += texture2DCompare(shadowMap, shadowCoord.xy + vec2(cos(a), sin(a)) * sqrt((f + r0) / ${LOOKS[1]}.) * r * px, shadowCoord.z); }
        shadow = s / ${LOOKS[1]}.; } }
  #elif defined( SHADOWMAP_TYPE_PCF )`);

  /* ---- clouds: a small 3D noise block, marched through for every window pixel ---- */
  const N = 64, vol = new Uint8Array(N * N * N * 2); {
    let r = 9173; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, cells = n => { const p = new Float32Array(n * n * n * 3); for (let i = 0; i < p.length; i++) p[i] = rnd(); return {n, p}; }, grid = n => { const p = new Float32Array(n * n * n); for (let i = 0; i < p.length; i++) p[i] = rnd(); return {n, p}; };
    const worley = ({n, p}, x, y, z) => { const X = x * n, Y = y * n, Z = z * n, a = X | 0, b = Y | 0, c = Z | 0; let m = 9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const q = (((a + i + n) % n) * n + (b + j + n) % n) * n + (c + k + n) % n, u = a + i + p[q * 3] - X, v = b + j + p[q * 3 + 1] - Y, w = c + k + p[q * 3 + 2] - Z, d = u * u + v * v + w * w; if (d < m) m = d; } return 1 - Math.min(1, Math.sqrt(m)); };
    const value = ({n, p}, x, y, z) => { const X = x * n, Y = y * n, Z = z * n, a = X | 0, b = Y | 0, c = Z | 0, s = t => t * t * (3 - 2 * t), u = s(X - a), v = s(Y - b), w = s(Z - c), g = (i, j, k) => p[(((a + i) % n) * n + (b + j) % n) * n + (c + k) % n], m = (q, e, t) => q + (e - q) * t; return m(m(m(g(0, 0, 0), g(1, 0, 0), u), m(g(0, 1, 0), g(1, 1, 0), u), v), m(m(g(0, 0, 1), g(1, 0, 1), u), m(g(0, 1, 1), g(1, 1, 1), u), v), w); };
    const w1 = cells(4), w2 = cells(9), w3 = cells(16), v1 = grid(4), v2 = grid(8);
    for (let k = 0, o = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / N, y = j / N, z = k / N, b = worley(w2, x, y, z); vol[o++] = 255 * Math.min(1, .5 * worley(w1, x, y, z) + .22 * b + .28 * (.65 * value(v1, x, y, z) + .35 * value(v2, x, y, z)) + .06); vol[o++] = 255 * (.5 * b + .5 * worley(w3, x, y, z)); }
  }
  const noise = new T.Data3DTexture(vol, N, N, N); noise.format = T.RGFormat; noise.minFilter = noise.magFilter = T.LinearFilter; noise.wrapS = noise.wrapT = noise.wrapR = T.RepeatWrapping; noise.unpackAlignment = 1; noise.needsUpdate = true;
  const LOOK = {                                                          // sky and film colours per time of day
    day:      {top: C(.035, .2, .72), hor: C(.4, .7, 1.0), sunC: C(2.5, 2.2, 1.8), amb: C(.34, .5, .82), stars: 0, dark: C(.95, .985, 1.06), light: C(1.035, 1.0, .955), film: [1.1, 1.17, 1.06, .1], haze: .034},
    night:    {top: C(.045, .05, .26), hor: C(.95, .3, .16), sunC: C(3.1, 1.15, .4), amb: C(.17, .1, .3), stars: .25, dark: C(.86, .87, 1.13), light: C(1.1, .99, .87), film: [1.08, 1.12, 1.08, .24], haze: .066},
    midnight: {top: C(.002, .006, .035), hor: C(.014, .04, .15), sunC: C(.3, .42, .8), amb: C(.01, .022, .08), stars: 1, dark: C(.82, .93, 1.17), light: C(1.05, 1.0, .94), film: [1.16, 1.12, 1.1, .3], haze: .085}};
  LOOK.morning = {top: C(.1, .17, .46), hor: C(1.15, .5, .4), sunC: C(3.0, 1.5, .85), amb: C(.32, .24, .4), stars: 0, dark: C(.93, .91, 1.07), light: C(1.07, .995, .93), film: [1.1, 1.13, 1.06, .2], haze: .05};
  LOOK.blue = {...LOOK.midnight, dark: C(.62, .84, 1.36), light: C(.88, 1.0, 1.12), film: [1.12, 1.4, 1.12, .3], haze: .05};
  Object.assign(LOOK.midnight, {dark: C(.92, .92, 1.08), light: C(1.12, 1.0, .85), film: [1.1, 1.12, 1.08, .3], haze: .05});
  LOOK.midnight.city = LOOK.blue.city = 1; LOOK.night.city = .45; LOOK.day.city = LOOK.morning.city = 0; LOOK.day.neon = LOOK.morning.neon = LOOK.night.neon = LOOK.midnight.neon = 0; LOOK.blue.neon = 1;
  const now = {}; for (const [k, v] of Object.entries(LOOK.day)) now[k] = v.isColor ? v.clone() : Array.isArray(v) ? new T.Vector4(...v) : {value: v};
  const sunDir = V3(1, .4, .2), sky = new T.ShaderMaterial({uniforms: {vol: {value: noise}, t: {value: 0}, roll: {value: 0}, dir: {value: sunDir}, top: {value: now.top}, hor: {value: now.hor}, sunC: {value: now.sunC}, amb: {value: now.amb}, stars: now.stars, city: now.city, moon: {value: 0}, stride: {value: 2.2}, tick: {value: 0}},
    vertexShader: 'varying vec3 w; void main() { vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `precision highp sampler3D; uniform sampler3D vol; uniform float t, roll, stars, city, moon, stride, tick; uniform vec3 dir, top, hor, sunC, amb; varying vec3 w;
      float thick(vec3 p, float fine) {                                    // kilometres; a sea of clouds below us with some towers rising up to eye level and above
        vec3 q = p + vec3(0., 0., t * .055); float h = (p.y + 1.25) / 2.1, big = texture(vol, vec3(q.x * .043, .37, q.z * .037)).r, d = texture(vol, q * vec3(.27, .33, .27) + .13).r * .8 + big * 1.05 - (.6 + .66 * pow(clamp(h, 0., 1.), .72)) - city * .5 * smoothstep(.56, .42, texture(vol, vec3(q.x * .021, .8, q.z * .017)).r);
        if (fine > .02 && d > 0.) d -= (1. - texture(vol, q * .8).g) * .3 * fine; return clamp(d * 6.5, 0., 1.) * smoothstep(1.15, .8, h); }
      float dice(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec3 town(vec3 r) {                                                  // far below: towns as heaps of small lights, and roads between them like strings of pearls
        float x = 6.5 / max(-r.y, .02); vec2 g = r.xz * x + vec2(0., t * .055); float a = texture(vol, vec3(g.x * .013, .21, g.y * .013)).r, b = texture(vol, vec3(g.x * .05, .64, g.y * .05)).r, many = smoothstep(.52, .74, a * .8 + b * .3), road = 1. - smoothstep(0., .014, abs(texture(vol, vec3(g.x * .017, .47, g.y * .017)).r - .52));
        vec3 sum = vec3(0.); for (int k = 0; k < 2; k++) { float size = k == 0 ? .17 : .4; vec2 q = g / size, id = floor(q), f = fract(q) - .5; float d1 = dice(id + float(k) * 17.), d2 = dice(id + 31.7), wide = x * .0011 / size, far = clamp(wide / max(-r.y, .05) * .9, 0., 1.), on = step(1. - (k == 0 ? many * .62 + road * .5 : many * .3 + .012), d1);
          f -= (vec2(d2, dice(id + 5.3)) - .5) * .5; float rad = .055 + wide * .8, spot = smoothstep(rad, rad * .25, length(f)) * min(3.2, .05 / (rad * rad)), even = (k == 0 ? many * .62 + road * .5 : many * .3) * .11; vec3 c = d2 < .62 ? vec3(1., .55, .2) : d2 < .9 ? vec3(1., .78, .5) : vec3(.75, .88, 1.); sum += mix(c * spot * on * (.5 + d2), vec3(1., .62, .3) * even, far) * (k == 0 ? 1. : 1.7); }
        return sum * exp(-x * .021) * smoothstep(-.035, -.12, r.y); }
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      void main() {
        vec3 r = normalize(w - cameraPosition); float cr = cos(roll), sr = sin(roll); r.xy = mat2(cr, -sr, sr, cr) * r.xy; float up = r.y, s = max(0., dot(r, dir));
        vec3 far = hor * (1. + .4 * pow(s, 5.)) , c = mix(far, top, pow(clamp(up * 2.4 + .015, 0., 1.), .6)); c += sunC * (pow(s, 24.) * .22 + pow(s, 420.) * 1.6) * (1. - moon) + moon * vec3(1.5, 1.45, 1.25) * smoothstep(.99955, .9997, s) + moon * sunC * pow(s, 60.) * .25;
        if (stars > .01 && up > -.02) { vec3 g = r * 110., f = floor(g); float k = hash(f); if (k > .975) { float d = length(fract(g) - .5 - .28 * vec3(hash(f + 1.) - .5, hash(f + 2.) - .5, hash(f + 3.) - .5)); c += stars * smoothstep(.13, .0, d) * (k - .975) * 70. * vec3(.9, .95, 1.1) * smoothstep(0., .2, up); } }
        float end = up > 0. ? .85 / max(up, .001) : 1.25 / max(-up, .001), jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + tick * .618034), x = 1.15, vis = 1.; vec3 sum = vec3(0.); end = min(end, 30.); x += jit * .1 * stride;
        float face = .55 + .9 * pow(s, 6.);
        for (int i = 0; i < 84; i++) {
          if (x > end || vis < .03) break; float dt = (.06 + x * .031) * stride; vec3 p = r * x; float d = thick(p, exp(-x * .13)) * smoothstep(1.1, 2.6, x);
          if (d > .004) { float sh = thick(p + dir * .11, .5) * .9 + thick(p + dir * .32, 0.) + thick(p + dir * .8, 0.) * .9, lit = exp(-sh * 1.5) * .95 + exp(-sh * .35) * .16, a = 1. - exp(-d * dt * 5.2), h = clamp((p.y + 1.25) / 1.7, 0., 1.);
            vec3 col = sunC * lit * face * (1. - exp(-d * 5. - .55)) + amb * (.5 + .75 * h); col = mix(col, far, 1. - exp(-x * x * .0021)); sum += vis * a * col; vis *= 1. - a; }
          x += dt; }
        c = mix(far * vec3(.86, .9, .96), c, smoothstep(-.13, .015, up)); if (city > .01 && up < -.03 && vis > .03) c += town(r) * city * 1.5; gl_FragColor = vec4(c * vis + sum, 1.); }`});
  const plainSky = outside.out.map(m => m.material); outside.out.forEach(m => m.renderOrder = 5);      // after the cabin, so only pixels inside a window cost time

  /* ---- full-screen passes ---- */
  const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const quad = new T.Mesh(tri); quad.frustumCulled = false; const flat = new T.Scene(), eye = new T.Camera(); flat.add(quad);
  const tick = {value: 0}, HEAD = 'varying highp vec2 u; uniform highp vec2 px; uniform float tick; float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715))) + tick * .618034); }\n', pass = (uniforms, fragmentShader, o) => new T.ShaderMaterial({uniforms: {px: {value: V2()}, tick, ...uniforms}, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 u; void main() { u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: HEAD + fragmentShader, ...o});
  const draw = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(flat, eye); };
  const target = o => new T.WebGLRenderTarget(4, 4, {type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, ...o});
  const main = target({depthBuffer: true, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType)}), airA = target(), airB = target(), glow = Array.from({length: 6}, () => target());
  const depth = {value: main.depthTexture}, back = {value: cam.projectionMatrixInverse}, world = {value: cam.matrixWorld}, picture = {value: main.texture};
  const VIEW = 'uniform sampler2D dep; uniform mat4 back; vec3 at(vec2 q) { vec4 p = back * vec4(vec3(q, texture2D(dep, q).r) * 2. - 1., 1.); return p.xyz / p.w; }\n';
  const air = pass({dep: depth, back, world, sunMap: {value: null}, sunM: {value: sun.shadow.matrix}, ray: {value: V3()}, up: {value: 1}, t: {value: 0}, beams: {value: 1}, n: {value: 12}, taps: {value: 7}, open: {value: panes.open}, row: {value: V2(panes.z, panes.gap)}}, `#include <packing>
    ${VIEW} uniform mat4 world, sunM; uniform sampler2D sunMap; uniform vec3 ray; uniform float up, t, beams, open[${panes.open.length}]; uniform vec2 row; uniform int n, taps;
    float through(vec3 p) {                                              // does the sun reach this point through one of the windows? Follows the light back to the wall
      float k = (p.x - 2.34) / ray.x; if (k < 0.) return 0.; vec3 w = p - ray * k; float i = floor((row.x - w.z) / row.y + .5), top = i < 0. || i > ${panes.open.length - 1}. ? 0. : open[int(i)], soft = .012 + .03 * k; vec2 q = abs(vec2(w.z - row.x + i * row.y, w.y - 1.08)) - vec2(.03, .075);
      return smoothstep(soft, -soft, length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .095) * smoothstep(top + soft, top - soft, w.y); }
    float shade(vec3 p) { vec4 q = sunM * vec4(p, 1.); return step(q.z - .0015, unpackRGBAToDepth(texture2D(sunMap, q.xy))); }
    void main() {
      vec3 P = at(u); float far = -P.z, j = ign(gl_FragCoord.xy); vec3 e = (world * vec4(P, 1.)).xyz, o = world[3].xyz;
      vec3 a = at(u + vec2(px.x, 0.)) - P, b = P - at(u - vec2(px.x, 0.)), c = at(u + vec2(0., px.y)) - P, d = P - at(u - vec2(0., px.y)), N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d)); float ao = 0., R = .3, sr = min(R * up * .5 / far, .15);
      for (int i = 0; i < taps; i++) { float f = float(i), k = sqrt((f + .5) / float(taps)), g = j * 6.2832 + f * 2.399963; vec3 v = at(u + vec2(cos(g) * px.x / px.y, sin(g)) * sr * k) - P; float l = length(v); ao += max(0., dot(v, N) / (l + .0001) - .1) * max(0., 1. - l * l / (R * R)); }
      ao = abs(e.x) > 2.46 ? 1. : 1. - clamp(ao / float(taps) * 2.5, 0., .92);
      vec3 r = e - o; float L = length(r); r /= L; L = min(min(L, 14.), (sign(r.x) * 2.36 - o.x) / (abs(r.x) < .0001 ? .0001 : r.x)); float s = 0.;
      if (beams > 0.) for (int i = 0; i < n; i++) { float x = L * (float(i) + j) / float(n); vec3 p = o + r * x; float lit = through(p); if (lit > .01) s += lit * smoothstep(.1, 1.3, x) * mix(.55, 1., shade(p)) * (.8 + .45 * sin(p.x * 2.9 + t * .13 + sin(p.z * 2.1)) * sin(p.y * 4. - t * .08 + p.z * 1.6)) * exp(-x * .05); }
      float dim = 0.; if (beams > 0. && through(e) > .001) { vec3 q = e + mat3(world) * N * .02; for (int i = 0; i < 4; i++) { float g = j * 6.2832 + float(i) * 2.399963; dim += .25 * (1. - shade(q + vec3(0., cos(g), sin(g)) * .034 * sqrt((float(i) + j) / 4.))); } }      // a soft edge, one look alone would show the steps of the shadow picture
      float k = dot(r, -ray), hg = .7 / pow(1.3 - 1.1 * k, 1.5); float spot = beams * through(e) * max(0., dot(mat3(world) * N, -ray)) * dim * exp((e.x - 2.34) * .22);      // sun patches further inside, dimmer than the direct ones
      gl_FragColor = vec4(s * L / float(n) * (.4 + hg * .55), ao, far, spot); }`);
  const smooth = pass({src: {value: null}, way: {value: V2()}}, 'uniform sampler2D src; uniform vec2 way; void main() { vec4 m = texture2D(src, u); vec3 s = vec3(0.); float w = 0., z = 1. / m.z, a = 1. / texture2D(src, u + way * px).z - z, b = z - 1. / texture2D(src, u - way * px).z, slope = abs(a) < abs(b) ? a : b; /* follows the slope of the surface (1 / distance is a straight line on every flat one), or walls seen from the side get stripes */ for (int i = -4; i <= 4; i++) { vec4 q = texture2D(src, u + way * px * float(i)); float k = exp(-float(i * i) * .09 - abs(1. / q.z - z - slope * float(i)) * m.z * m.z / (.02 + m.z * .035)); s += q.xyw * k; w += k; } s /= w; gl_FragColor = vec4(s.xy, m.z, s.z); }');
  /* light that bounces off things carries their colour with it: sun on a blue seat makes everything next to it a bit blue. Worked out very small and spread softly */
  const tintA = target(), tintB = target(), bounce = pass({dep: depth, pic: picture, back, world, up: {value: 1}, taps: {value: 8}}, `uniform sampler2D pic; uniform mat4 world; uniform float up; uniform int taps; ${VIEW}
    void main() { vec3 P = at(u); float far = -P.z, j = ign(gl_FragCoord.xy); vec3 a = at(u + vec2(px.x, 0.)) - P, b = P - at(u - vec2(px.x, 0.)), c = at(u + vec2(0., px.y)) - P, d = P - at(u - vec2(0., px.y)), N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d)), sum = vec3(0.); float R = .55, sr = min(R * up * .5 / far, .3);
      if (far < 14.) for (int i = 0; i < taps; i++) { float f = float(i), k = (f + j) / float(taps), g = j * 6.2832 + f * 2.399963; vec2 q = u + vec2(cos(g) * px.x / px.y, sin(g)) * sr * k; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) continue; vec3 w = at(q), v = w - P; float l = length(v) + .0001, m = max(0., dot(v, N) / l - .04) * max(0., 1. - l * l / (R * R)); if (m <= 0. || abs((world * vec4(w, 1.)).x) > 2.47) continue; vec3 col = texture2D(pic, q).rgb; if (!(col.r + col.g + col.b >= 0.)) continue; sum += min(col, vec3(3.)) * m; }
      sum /= float(taps); gl_FragColor = vec4(sum.rg, far, sum.b); }`);
  const EASY = small > 1 ? 'precision mediump float;\n' : '';      // phones work out rough numbers faster, and a glow doesn't need exact ones
  const down = pass({src: {value: null}, first: {value: 0}}, `${EASY}uniform sampler2D src; uniform float first; vec3 s(vec2 o) { vec3 c = min(texture2D(src, u + o * px).rgb, vec3(12.)); if (!(c.r + c.g + c.b >= 0.)) c = vec3(0.); if (first > .5) { float m = max(c.r, max(c.g, c.b)), k = clamp(m - .75, 0., .7); c *= max(k * k / 1.4, m - 1.1) / max(m, .001); c /= 1. + m * .12; } return c; }
    void main() { gl_FragColor = vec4(s(vec2(0.)) * .25 + (s(vec2(1.)) + s(vec2(-1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.))) * .125 + (s(vec2(2., 0.)) + s(vec2(-2., 0.)) + s(vec2(0., 2.)) + s(vec2(0., -2.))) * .0625, 1.); }`);
  const rise = pass({src: {value: null}, k: {value: 1}}, EASY + 'uniform sampler2D src; uniform float k; vec3 s(float x, float y) { return texture2D(src, u + vec2(x, y) * px).rgb; } void main() { gl_FragColor = vec4((s(0., 0.) * 4. + (s(1., 0.) + s(-1., 0.) + s(0., 1.) + s(0., -1.)) * 2. + s(1., 1.) + s(-1., 1.) + s(1., -1.) + s(-1., -1.)) / 16. * k, 1.); }', {blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, transparent: true});
  const mixer = pass({pic: picture, dep: depth, back, world, air: {value: null}, glow: {value: null}, tint: {value: tintA.texture}, tints: {value: 1}, qpx: {value: V2()}, hpx: {value: V2()}, beam: {value: C(1, 1, 1)}, dark: {value: now.dark}, light: {value: now.light}, film: {value: now.film}, neon: now.neon, focus: {value: 5}, blur: {value: 1}, aspect: {value: 1}}, `uniform sampler2D pic, air, glow, tint; uniform mat4 world; uniform float tints; uniform vec2 hpx, qpx; uniform vec3 beam, dark, light; uniform vec4 film; uniform float neon, focus, blur, aspect;
    ${VIEW} void main() {
      vec3 P = at(u); float far = -P.z, j = ign(gl_FragCoord.xy); vec3 c = min(texture2D(pic, u).rgb, vec3(12.)); if (!(c.r + c.g + c.b >= 0.)) c = vec3(0.); float in_ = step(abs((world * vec4(P, 1.)).x), 2.5);
      float coc = blur * smoothstep(focus, focus + 9., far) * mix(.6, 1., in_) * .0034;
      if (coc > .0004) { float w = 1.; for (int i = 0; i < 7; i++) { float f = float(i), g = f * 2.399963 + j * 6.2832; vec2 q = u + vec2(cos(g) * aspect, sin(g)) * sqrt((f + j) / 7.) * coc; float k = smoothstep(far * .72, far * .86, -at(q).z); c += min(texture2D(pic, q).rgb, vec3(4.)) * k; w += k; } c /= w; }
      vec3 a = vec3(0.); float w = 0., steep = min(fwidth(far) * 2., .03); for (int i = 0; i < 4; i++) { vec4 q = texture2D(air, u + (vec2(i & 1, i >> 1) - .5) * hpx); float k = 1. / (.004 + steep + abs(q.z - far)); a += q.xyw * k; w += k; } a /= w;       // half-size air back to full size without halos
      float hot = max(c.r, max(c.g, c.b)), ao = mix(a.y, 1., smoothstep(.9, 1.8, hot) * .8); c *= mix(vec3(.5, .42, .5) * ao + vec3(.5, .58, .5) * ao * ao, vec3(1.), ao);
      if (tints > 0.) { vec3 s = vec3(0.); float w2 = 0.; for (int i = 0; i < 4; i++) { vec4 q = texture2D(tint, u + (vec2(i & 1, i >> 1) - .5) * qpx); float k = 1. / (.01 + steep * 2. + abs(q.z - far)); s += q.xyw * k; w2 += k; } s /= w2; float m = max(c.r, max(c.g, c.b)); c += s * mix(vec3(.3), c / (m + .04), .6) * tints * in_; }
      c *= 1. + beam * a.z * 24.; c += beam * a.x * 6. / (1. + a.x * 1.2); c += texture2D(glow, u).rgb * film.w; c *= film.x;
      vec3 raw = c; float m = max(c.r, max(c.g, c.b)), s = m < .66 ? m : .66 + .34 * (1. - exp(-(m - .66) / .42)); c *= s / max(m, .0001); c = mix(c, vec3(s), smoothstep(1.2, 5., m) * .55);      // highlights roll off softly and keep their colour
      float blue = neon > .01 ? neon * smoothstep(.06, .5, (raw.b - max(raw.r, raw.g)) / max(raw.b, .0001)) : 0.; c = pow(c, vec3(.4545)); float y = dot(c, vec3(.3, .59, .11)); c = mix(vec3(y), c, film.y); c *= mix(dark, light, smoothstep(.1, .8, y)); c = mix(vec3(.46), c, film.z);
      if (blue > 0.) { float t = pow(max(raw.b, 0.), .6) * 1.2; vec3 e = mix(vec3(0., .004, .05), vec3(.004, .03, .3), smoothstep(0., .5, t)); e = mix(e, vec3(.015, .09, .52), smoothstep(.45, 1.2, t)); e = mix(e, vec3(.07, .26, .8), smoothstep(1.2, 2.2, t)); e = mix(e, vec3(.5, .7, 1.), smoothstep(2.2, 3.6, t)); c = mix(c, e, blue * .86); }      // at midnight brightness turns into colour: nearly black blue in the dark, deep blue in the light
      if (neon > .01) {                                              // and a dark blue fog hangs in the cabin: a little thicker in some places, it swallows the back rows, lamps shine through it
        vec3 A = (world * vec4(0., 0., 0., 1.)).xyz, B = (world * vec4(P, 1.)).xyz; float len = min(length(B - A), 14.), sum = 0.; B = A + (B - A) * len / max(length(B - A), .001);
        for (int i = 0; i < 6; i++) { vec3 q = mix(A, B, (float(i) + j) / 6.); sum += (.8 + .5 * sin(q.x * 1.9 + q.z * 1.3 + 2. * sin(q.y * 2.1 + q.z * .7)) * sin(q.y * 2.6 - q.z * .9 + q.x)) * smoothstep(.2, 1.6, distance(q, A)) * step(abs(q.x), 2.35); }
        float f = 1. - exp(-sum / 6. * len * .24); vec3 lit = texture2D(glow, u).rgb; c = mix(c, vec3(.012, .045, .27) + vec3(.03, .11, .45) * (1. - exp(-lit.b * 1.4)), f * neon * (1. - .75 * smoothstep(.45, .95, max(c.r, c.g)))); }
      vec2 v = (u - .5) * vec2(1., .9); c *= 1. - dot(v, v) * .34; gl_FragColor = vec4(c, texture2D(pic, u).a); }`);

  const plain = pass({pic: picture}, 'uniform sampler2D pic; void main() { vec4 q = texture2D(pic, u); vec3 c = clamp(q.rgb, 0., 1.); gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(.41666)) - .055, step(.0031308, c)), q.a); }');      // shader off: only turned into screen colours
  /* the new small picture is laid over the ones before. Where something moved, old colours that no longer fit are pulled to the new ones */
  const mixed = target(), past = [target(), target()], resolve = pass({cur: {value: mixed.texture}, old: {value: null}, dep: depth, re: {value: new T.Matrix4()}, j: {value: V2()}, small: {value: V2()}, n: {value: 1}}, `uniform sampler2D cur, old, dep; uniform mat4 re; uniform vec2 j, small; uniform float n;
    vec3 yc(vec3 c) { return vec3(dot(c, vec3(.25, .5, .25)), dot(c, vec3(.5, 0., -.5)), dot(c, vec3(-.25, .5, -.25))); } vec3 rgb(vec3 c) { return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }
    vec3 before(vec2 q) { vec2 p = q / px, c = floor(p - .5) + .5, f = p - c, a = f * (-.5 + f * (1. - .5 * f)), b = 1. + f * f * (-2.5 + 1.5 * f), d = f * (.5 + f * (2. - 1.5 * f)), e = f * f * (-.5 + .5 * f), m = b + d, x = (c - 1.) * px, y = (c + d / m) * px, z = (c + 2.) * px;      // sharp bicubic lookup
      vec4 r = vec4(texture2D(old, y).rgb, 1.) * m.x * m.y + vec4(texture2D(old, vec2(y.x, x.y)).rgb, 1.) * m.x * a.y + vec4(texture2D(old, vec2(x.x, y.y)).rgb, 1.) * a.x * m.y + vec4(texture2D(old, vec2(z.x, y.y)).rgb, 1.) * e.x * m.y + vec4(texture2D(old, vec2(y.x, z.y)).rgb, 1.) * m.x * e.y; return max(r.rgb / r.a, 0.); }
    void main() {
      vec2 at = (u - j) / small, c0 = floor(at) + .5; vec3 sum = vec3(0.), m = vec3(0.), q = vec3(0.); float w = 0., top = 0., z = 1., moves = 0.;
      for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 t = c0 + vec2(x, y), d = t - at; vec4 g = texture2D(cur, t * small); vec3 c = yc(g.rgb); moves = max(moves, 1. - g.a); float k = exp(-dot(d, d) * 2.3); sum += c * k; w += k; m += c; q += c * c; top = max(top, k); z = min(z, texture2D(dep, t * small).r); }
      sum /= w; m /= 9.; vec4 h = re * vec4(vec3(u, z) * 2. - 1., 1.); vec2 p = h.xy / h.w * .5 + .5; vec3 o = yc(before(p)), d = o - m, k = abs(d) / (sqrt(max(q / 9. - m * m, 0.)) * 1.4 + .004); float off = max(k.x, max(k.y, k.z)); o = m + d / max(1., off); sum = mix(sum, m, smoothstep(1., 2.6, off) * .55);      // moving edges get a touch softer instead of jagged
      float fresh = any(lessThan(p, vec2(0.))) || any(greaterThan(p, vec2(1.))) ? 1. : max(max(1. / n, .1 * top), moves * .5); gl_FragColor = vec4(rgb(mix(o, sum, fresh)), 1.); }`);
  const show = pass({pic: {value: null}, sharp: {value: .2}}, 'uniform sampler2D pic; uniform float sharp; void main() { vec3 c = texture2D(pic, u).rgb, a = texture2D(pic, u + vec2(px.x, 0.)).rgb, b = texture2D(pic, u - vec2(px.x, 0.)).rgb, d = texture2D(pic, u + vec2(0., px.y)).rgb, e = texture2D(pic, u - vec2(0., px.y)).rgb; c = clamp(c + (c * 4. - a - b - d - e) * sharp, min(c, min(min(a, b), min(d, e))), max(c, max(max(a, b), max(d, e)))); gl_FragColor = vec4(c + (ign(gl_FragCoord.xy) - .5) / 255., 1.); }');

  let scale = 0, checked = 0, frame = 0, seen = 0; const post = {on: false, off: false, blur: true, beams: true, steps: [12, 7]}, out = V2(), was = new T.Matrix4(), clean = new T.Matrix4(), flat4 = new T.Matrix4();      // on = shader look, off = this graphics card refused it
  const halton = (i, b) => { let f = 1, r = 0; for (; i; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r - .5; }, DOTS = Array.from({length: 16}, (_, i) => [halton(i + 1, 2), halton(i + 1, 3)]);
  post.size = (k = scale) => {                                            // k = drawn size / screen size
    scale = k; renderer.getDrawingBufferSize(out); const w = Math.max(8, Math.round(out.x * k)), h = Math.max(8, Math.round(out.y * k)), a = w >> 1, b = h >> 1;
    main.setSize(w, h); mixed.setSize(w, h); past.forEach(p => p.setSize(out.x, out.y)); airA.setSize(a, b); airB.setSize(a, b); { const e = Math.max(4, w >> 2), f = Math.max(4, h >> 2); for (const g of [tintA, tintB]) g.setSize(e, f); bounce.uniforms.px.value.set(1 / e, 1 / f); mixer.uniforms.qpx.value.set(1 / e, 1 / f); } glow.forEach((g, i) => g.setSize(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1)));
    air.uniforms.px.value.set(1 / a, 1 / b); smooth.uniforms.px.value.set(1 / a, 1 / b); mixer.uniforms.hpx.value.set(1 / a, 1 / b); mixer.uniforms.aspect.value = h / w; resolve.uniforms.small.value.set(1 / w, 1 / h); resolve.uniforms.px.value.set(1 / out.x, 1 / out.y); show.uniforms.px.value.set(1 / out.x, 1 / out.y); show.uniforms.sharp.value = .12 + .16 * (1 - k); seen = 0;
  };
  post.use = v => {
    if (v === post.on) return; post.on = v; seen = 0; const done = new Set();
    scene.traverse(o => { const m = o.material; if (!m?.isMeshStandardMaterial || done.has(m)) return; done.add(m); if (v) m.defines.BEAN_SOFT = 1; else delete m.defines.BEAN_SOFT; m.needsUpdate = true; });
    outside.out.forEach((m, i) => m.material = v ? sky : plainSky[i]); outside.near.forEach(m => m.visible = !v);
  };
  post.prepare = all => { renderer.setRenderTarget(main); all(); for (const m of [air, smooth, bounce, down, rise, mixer, plain, resolve]) { quad.material = m; renderer.compile(flat, eye); } renderer.setRenderTarget(null); quad.material = show; renderer.compile(flat, eye); };
  const FOCUS = {me: 2.6, cabin: 5, buddy: 3.4, window: 3, above: 5.5, back: 5};
  post.render = ({t, blend: k, mode, view, ray, sunCol, power, cut}) => {
    if (cut) seen = 0; frame = (frame + 1) % 16; tick.value = frame; seen++;
    const P = cam.projectionMatrix, [x, y] = DOTS[frame]; clean.copy(P); P.elements[8] += 2 * x / main.width; P.elements[9] += 2 * y / main.height; cam.projectionMatrixInverse.copy(P).invert();      // every frame looks past the pixel centres by a different bit
    if (post.on) {
      const L = LOOK[mode]; for (const q of ['top', 'hor', 'sunC', 'amb', 'dark', 'light']) now[q].lerp(L[q], k); for (const q of ['stars', 'haze', 'city', 'neon']) now[q].value += (L[q] - now[q].value) * k; now.film.lerp(new T.Vector4(...L.film), k);
      sunDir.copy(ray).negate(); const s = sky.uniforms; s.t.value = t; s.tick.value = frame; s.roll.value = outside.group.rotation.z; s.moon.value += ((mode === 'midnight' || mode === 'blue' ? 1 : 0) - s.moon.value) * k; for (const [l, r] of SOFT) l.shadow.radius = r + frame / 16;
    }
    renderer.setRenderTarget(main); renderer.render(scene, cam);
    if (post.on) {
      const a = air.uniforms, map = post.beams && sun.castShadow && sun.shadow.map; a.beams.value = map ? 1 : 0; a.sunMap.value = map ? sun.shadow.map.texture : null; a.ray.value.copy(ray); a.up.value = P.elements[5]; a.t.value = t; [a.n.value, a.taps.value] = post.steps; draw(air, airA);
      smooth.uniforms.src.value = airA.texture; smooth.uniforms.way.value.set(1, 0); draw(smooth, airB); smooth.uniforms.src.value = airB.texture; smooth.uniforms.way.value.set(0, 1); draw(smooth, airA);
      const taps = post.steps[2] || 0; mixer.uniforms.tints.value = taps ? 1.1 : 0; if (taps && (frame & 1 || seen < 3)) {      // soft and slow, every second picture is enough
        bounce.uniforms.taps.value = taps; bounce.uniforms.up.value = P.elements[5]; draw(bounce, tintA); const p = smooth.uniforms.px.value, x = p.x, y = p.y; p.copy(bounce.uniforms.px.value); smooth.uniforms.src.value = tintA.texture; smooth.uniforms.way.value.set(1, 0); draw(smooth, tintB); smooth.uniforms.src.value = tintB.texture; smooth.uniforms.way.value.set(0, 1); draw(smooth, tintA); p.set(x, y); }
      glow.forEach((g, i) => { const from = i ? glow[i - 1] : main; down.uniforms.src.value = from.texture; down.uniforms.px.value.set(1 / from.width, 1 / from.height); down.uniforms.first.value = i ? 0 : 1; draw(down, g); });
      renderer.autoClear = false; for (let i = glow.length - 1; i > 0; i--) { rise.uniforms.src.value = glow[i].texture; rise.uniforms.px.value.set(1 / glow[i].width, 1 / glow[i].height); draw(rise, glow[i - 1]); } renderer.autoClear = true;
      const m = mixer.uniforms; m.air.value = airA.texture; m.glow.value = glow[0].texture; m.beam.value.copy(sunCol).multiplyScalar(power * now.haze.value); m.focus.value = FOCUS[view] || 5; m.blur.value = post.blur ? 1 : 0; draw(mixer, mixed);
    } else draw(plain, mixed);
    P.copy(clean); cam.projectionMatrixInverse.copy(P).invert(); const r = resolve.uniforms; flat4.copy(cam.matrixWorld).multiply(cam.projectionMatrixInverse); r.re.value.copy(was).multiply(flat4); was.copy(P).multiply(cam.matrixWorldInverse);
    r.n.value = seen; r.j.value.set(x / main.width, y / main.height); past.reverse(); r.old.value = past[1].texture; draw(resolve, past[0]); show.uniforms.pic.value = past[0].texture; draw(show, null);
    if (checked < 3 && ++checked === 3 && renderer.info.programs.some(p => p.diagnostics && !p.diagnostics.runnable)) { post.off = true; post.use(false); }       // a graphics driver that refuses a program gets the plain picture
  };
  return post;
}
