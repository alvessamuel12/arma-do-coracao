/* Arma do Coração: protótipo de RPG visto de cima, baseado no caderno do "anime cristão sem nome".
   Partes: 1 utilidades · 2 mundo · 3 personagens · 4 efeitos · 5 herói · 6 frutos · 7 inimigos
           8 missões · 8b jardim · 9 controles · 10 painéis · 11 HUD · 12 laço principal */
(async () => {
'use strict';
const $ = s => document.querySelector(s);
const URLS = ['https://cdnjs.cloudflare.com/ajax/libs/three.js/0.170.0/three.module.min.js', 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js'];
let T;
for (const u of URLS) { try { T = await import(u); break; } catch (e) { /* tenta o próximo endereço */ } }
if (!T) { $('#jogar').textContent = 'Sem internet para carregar o 3D'; return; }

/* ───────── 1 · utilidades ───────── */
const { hypot, max, min, abs, sin, cos, atan2, PI, floor, random } = Math;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => max(a, min(b, v));
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const dist = (a, b) => hypot(a.x - b.x, a.z - b.z);
const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
const semente = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rnd = semente(77);
const hash = (x, z) => { let h = (x * 374761393 + z * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const ruido = (x, z) => { const i = floor(x), j = floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b); };
const girar = (a, b, t) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return a + d * min(1, t); };

let som = true, ac;
const bip = (f, t = .1, tipo = 'triangle', v = .05, ate = f) => {
  if (!som || !ac) return;
  const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime;
  o.type = tipo; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(max(20, ate), n + t);
  g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0001, n + t); o.connect(g).connect(ac.destination); o.start(); o.stop(n + t);
};
const acorde = (...f) => f.forEach((x, i) => setTimeout(() => bip(x, .5, 'triangle', .05), i * 90));

/* ───────── 2 · mundo ───────── */
const ACAMPA = { x: 73, z: 13 }; // clareira do acampamento, na trilha do leste
const JX = 1000, RJ = 25; // centro e raio do jardim, fora do mapa do Reino
const LADO = 240, CEL = 2.5, N = 192, AGUA = -1.2, LAGO = { x: 40, z: 128, r: 40 }, PORTAO = { x: 10, z: -188 };
const CAMINHOS = [[0, 0, -150, 8], [0, 0, 158, -6], [0, 0, 10, -186], [0, 0, 34, 96]];
const doCaminho = (x, z) => {
  let m = 99; x += (ruido(x * .05, z * .05) - .5) * 9; z += (ruido(x * .05 + 9, z * .05) - .5) * 9;
  for (const [a, b, c, d] of CAMINHOS) { const dx = c - a, dz = d - b, t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz), 0, 1); m = min(m, hypot(x - a - dx * t, z - b - dz * t)); }
  return m;
};
const doLago = (x, z) => hypot((x - LAGO.x) / 1.35, z - LAGO.z);
const bioma = (x, z) => {
  const w = (ruido(x * .04 + 3, z * .04) - .5) * 26;
  return { n: smooth(-88, -106, z + w), o: smooth(-58, -76, x + w), l: smooth(78, 96, x + w) };
};
const altura = (x, z) => {
  let h = (ruido(x * .018, z * .018) - .5) * 9 + (ruido(x * .07 + 50, z * .07) - .5) * 1.8;
  if (h < .2) h = .2 + (h - .2) * .15;
  h *= smooth(24, 60, hypot(x, z)) * lerp(.55, 1, smooth(2, 12, doCaminho(x, z)));
  h += smooth(85, 165, -z) * 7;
  h = lerp(h, 7, smooth(30, 18, hypot(x - PORTAO.x, z - PORTAO.z)));
  h = lerp(-4.2, h, smooth(LAGO.r * .55, LAGO.r * 1.12, doLago(x, z)));
  return h + smooth(208, 238, max(abs(x), abs(z))) * 24 * (.6 + ruido(x * .09, z * .09));
};
const alt = new Float32Array((N + 1) * (N + 1));
for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) alt[j * (N + 1) + i] = altura(i * CEL - LADO, j * CEL - LADO);
const chao = (x, z) => {
  if (x > 500) return 0;
  const u = clamp((x + LADO) / CEL, 0, N - .001), v = clamp((z + LADO) / CEL, 0, N - .001), i = floor(u), j = floor(v), fx = u - i, fz = v - j, k = j * (N + 1) + i;
  const a = alt[k], b = alt[k + 1], c = alt[k + N + 1], d = alt[k + N + 2];
  return fx + fz < 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
};

const cena = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, 1, 170);
const tela = $('#cena'), render = new T.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: 'high-performance' });
render.shadowMap.enabled = true; render.shadowMap.type = T.PCFShadowMap;
cena.background = new T.Color('#cfe3e6'); cena.fog = new T.Fog('#cfe3e6', 55, 130);
const ceu = new T.HemisphereLight('#c4dcff', '#8a7a5e', 1.45), sol = new T.DirectionalLight('#ffe3b4', 3);
sol.castShadow = true; sol.shadow.mapSize.set(1536, 1536); sol.shadow.bias = -.0006; sol.shadow.normalBias = .05;
Object.assign(sol.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 5, far: 130 });
cena.add(ceu, sol, sol.target);

/* tinta do cenário: um só ajuste nos materiais traz vento, sombra de nuvens, chão pintado e contorno de luz.
   Tudo sai de duas texturas pequenas, porque o vídeo integrado do notebook não aguenta efeitos de tela inteira */
const U = { uT: { value: 0 }, uH: { value: new T.Vector2() }, uR: { value: null }, uM: { value: null } };
{
  const n = 128, d = new Uint8Array(n * n * 4), sem = semente(9), g = [8, 16, 32].map(p => ({ p, v: Array.from({ length: p * p * 2 }, sem) }));
  const oitava = ({ p, v }, x, y, c) => { x *= p / n; y *= p / n; const i = floor(x), j = floor(y), u = x - i, w = y - j, a = u * u * (3 - 2 * u), b = w * w * (3 - 2 * w), q = (i, j) => v[((j % p) * p + i % p) * 2 + c]; return lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), b); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 2; c++) d[(y * n + x) * 4 + c] = 255 * (oitava(g[0], x, y, c) * .5 + oitava(g[1], x, y, c) * .3 + oitava(g[2], x, y, c) * .2);
  const t = U.uR.value = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
}
const NUVEM = 'diffuseColor.rgb *= mix(.8, 1.06, smoothstep(.38, .58, texture2D(uR, vW.xz * .0055 + uT * vec2(.0035, .002)).r));';
const pincel = (m, nome, { vert = '', frag = '', fim = '' }) => {
  m.onBeforeCompile = q => {
    Object.assign(q.uniforms, U);
    q.vertexShader = 'varying vec3 vW; uniform float uT; uniform vec2 uH;\n' + q.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      mat4 mW = modelMatrix;
      #ifdef USE_INSTANCING
        mW = modelMatrix * instanceMatrix;
      #endif
      vec3 base = mW[3].xyz; ${vert} vW = (mW * vec4(transformed, 1.)).xyz;`);
    q.fragmentShader = 'varying vec3 vW; uniform float uT; uniform sampler2D uR, uM;\n' + q.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + frag).replace('#include <opaque_fragment>', fim + '\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => nome; return m;
};
const MAT = pincel(new T.MeshLambertMaterial({ vertexColors: true }), 'mat', { frag: NUVEM });
const matCopa = pincel(new T.MeshLambertMaterial({ vertexColors: true }), 'copa', { frag: NUVEM, vert: 'float al = max(0., position.y - 1.); transformed.x += sin(uT * 1.3 + base.x * .3 + base.z * .2) * al * .035; transformed.z += cos(uT * 1.1 + base.x * .2) * al * .025;' });
const matCapim = pincel(new T.MeshLambertMaterial({ vertexColors: true }), 'capim', { frag: NUVEM, vert: 'float al = position.y * position.y; transformed.x += (sin(uT * 2.1 + base.x * .45 + base.z * .3) * .2 + .08) * al; transformed.z += cos(uT * 1.7 + base.z * .5) * .1 * al; transformed.y *= 1. - .65 * smoothstep(1.3, .3, distance(base.xz, uH));' });
const matChao = pincel(new T.MeshLambertMaterial(), 'chao', { frag: `
  vec2 ru = texture2D(uR, vW.xz * .055).rg; vec3 tt = texture2D(uM, (vW.xz + (ru - .5) * 3.2) / 480. + .5).rgb;
  float lv = smoothstep(.3, .6, tt.r - tt.g - tt.b); float fino = texture2D(uR, vW.xz * .23).g;
  diffuseColor.rgb = tt * (.87 + .22 * ru.g + .13 * smoothstep(.47, .62, fino) * ru.r); ${NUVEM}
  diffuseColor.rgb *= 1. - lv; totalEmissiveRadiance += lv * vec3(1.9, .5, .07) * (1.1 + .25 * sin(uT * 1.5 + vW.x * .3 + ru.r * 6.));` });
const matAgua = pincel(new T.MeshLambertMaterial({ transparent: true }), 'agua', { frag: `
  float fundo = -1.2 - (texture2D(uM, vW.xz / 480. + .5).a * 12. - 6.), f = clamp(fundo / 2.4, 0., 1.);
  float on = texture2D(uR, vW.xz * .045 + uT * vec2(.012, .007)).g + texture2D(uR, vW.xz * .07 - uT * vec2(.009, .013)).r;
  float espuma = smoothstep(.3 + .1 * sin(uT * 1.1 + on * 7.), .05, fundo), fio = smoothstep(.035, .0, abs(on - 1.)) * (.45 - .3 * f), brilho = smoothstep(.66, .74, texture2D(uR, vW.xz * .24 + uT * vec2(.02, -.014)).g) * smoothstep(.98, 1.12, on);
  diffuseColor.rgb = mix(mix(vec3(.2, .62, .56), vec3(.035, .27, .4), f), vec3(.9, .98, .95), clamp(espuma * .85 + fio, 0., 1.));
  totalEmissiveRadiance += brilho * vec3(.32, .36, .33); diffuseColor.a = clamp(mix(.5, .92, f) + espuma * .4 + fio, 0., 1.);` });
/* gente e bichos: um fio de luz no contorno separa a figura do chão */
const matVivo = () => pincel(new T.MeshLambertMaterial({ vertexColors: true }), 'vivo', { frag: NUVEM, fim: 'outgoingLight += pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.5) * vec3(.34, .3, .22) * (.4 + diffuseColor.rgb);' });
/* escurece a base e clareia o topo: volume sem custar nada por quadro */
const degrade = (g, y0, y1, a, b) => { const p = g.attributes.position, c = g.attributes.color; for (let i = 0; i < p.count; i++) { const k = lerp(a, b, smooth(y0, y1, p.getY(i))); if (max(c.getX(i), c.getY(i), c.getZ(i)) <= 1) c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } return g; };
const cor = c => c.isColor ? c : new T.Color(c);
/* junta várias formas simples em uma só geometria, com cor por vértice: menos trabalho para o vídeo integrado */
const juntar = partes => {
  const P = [], C = [], m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
  for (const [g, c, p = [0, 0, 0], r = [0, 0, 0], s = 1, brilho = 1] of partes) {
    const k = g.index ? g.toNonIndexed() : g.clone(), a = Array.isArray(s) ? s : [s, s, s], k2 = cor(c);
    k.applyMatrix4(m.compose(new T.Vector3(...p), q.setFromEuler(e.set(...r)), new T.Vector3(...a)));
    const v = k.attributes.position; for (let i = 0; i < v.count; i++) { P.push(v.getX(i), v.getY(i), v.getZ(i)); C.push(k2.r * brilho, k2.g * brilho, k2.b * brilho); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
};
const cx = (w, h, d) => new T.BoxGeometry(w, h, d), cil = (a, b, h, s = 7) => new T.CylinderGeometry(a, b, h, s), con = (r, h, s = 7) => new T.ConeGeometry(r, h, s), ico = (r, d = 0) => new T.IcosahedronGeometry(r, d);

/* terreno em 36 pedaços: só os que aparecem na câmera são desenhados. A cor vem de uma pintura feita uma vez, ao abrir */
const OBS = []; let pintarMapa;
{
  const K = { grama: '#86a94c', grama2: '#a3bb58', outono: '#a9823f', outono2: '#8d7638', ruina: '#cdb990', ruina2: '#b8a587', brasa: '#4a3f45', brasa2: '#5a4a4d', trilha: '#c49f6c', praca: '#cfb58a', praia: '#e3cd95', pedra: '#8b8378' };
  for (const k in K) K[k] = cor(K[k]);
  const c = new T.Color(), t = new T.Color(), S = 32;
  const pintar = (x, z, incl, h) => {
    const b = bioma(x, z), r = ruido(x * .11, z * .11), p = doCaminho(x, z), d = hypot(x, z);
    c.copy(K.grama).lerp(K.grama2, r);
    c.lerp(t.copy(K.outono).lerp(K.outono2, r), b.o); c.lerp(t.copy(K.ruina).lerp(K.ruina2, r), b.l); c.lerp(t.copy(K.brasa).lerp(K.brasa2, r), b.n);
    c.lerp(K.praia, smooth(LAGO.r * 1.16, LAGO.r * 1.0, doLago(x, z)));
    c.lerp(K.trilha, smooth(3.2, 1.6, p) * (1 - b.n * .6)); c.lerp(K.praca, smooth(24, 19, d + r * 4));
    c.lerp(K.pedra, smooth(.55, .95, incl) * (1 - b.n * .7));
    if (b.n > .8 && p > 4 && hypot(x - PORTAO.x, z - PORTAO.z) > 17 && abs(ruido(x * .06 + 20, z * .06) - .5) < .022) return c.setRGB(1, .2, .03);
    return c;
  };
  for (let cj = 0; cj < N; cj += S) for (let ci = 0; ci < N; ci += S) {
    const P = [], Q = [], I = [], w = S + 1, A = (i, j) => alt[clamp(j, 0, N) * (N + 1) + clamp(i, 0, N)], v = new T.Vector3();
    for (let j = cj; j <= cj + S; j++) for (let i = ci; i <= ci + S; i++) { P.push(i * CEL - LADO, A(i, j), j * CEL - LADO); v.set(A(i - 1, j) - A(i + 1, j), 2 * CEL, A(i, j - 1) - A(i, j + 1)).normalize(); Q.push(v.x, v.y, v.z); }
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const a = j * w + i; I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Q, 3)); g.setIndex(I);
    const m = new T.Mesh(g, matChao); m.receiveShadow = true; cena.add(m);
  }
  pintarMapa = () => {
    const n = 768, e = LADO * 2 / n, d = new Uint8Array(n * n * 4), curva = Uint8Array.from({ length: 1025 }, (_, i) => Math.round(255 * (i / 1024 <= .0031308 ? i / 1024 * 12.92 : 1.055 * (i / 1024) ** (1 / 2.4) - .055))), pe = new Float32Array(n * n).fill(1);
    for (const o of OBS) { if (o.x > 500 || o.r < 0) continue; const R = o.r * 1.7 + 1.1, u = (o.x + LADO) / e, w = (o.z + LADO) / e, k = Math.ceil(R / e); for (let j = max(0, floor(w - k)); j <= min(n - 1, w + k); j++) for (let i = max(0, floor(u - k)); i <= min(n - 1, u + k); i++) { const q = 1 - .42 * smooth(R, o.r * .5, hypot(i + .5 - u, j + .5 - w) * e); pe[j * n + i] = min(pe[j * n + i], q); } }
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 4) {
      const x = (i + .5) * e - LADO, z = (j + .5) * e - LADO, h = chao(x, z), c = pintar(x, z, max(abs(chao(x + 1.2, z) - chao(x - 1.2, z)), abs(chao(x, z + 1.2) - chao(x, z - 1.2))) / 2.4, h), q = pe[j * n + i];
      d[k] = curva[min(1024, c.r * q * 1024) | 0]; d[k + 1] = curva[min(1024, c.g * q * 1024) | 0]; d[k + 2] = curva[min(1024, c.b * q * 1024) | 0]; d[k + 3] = clamp((h + 6) / 12, 0, 1) * 255;
    }
    const t = U.uM.value = new T.DataTexture(d, n, n); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  };
}
const agua = new T.Mesh(new T.CircleGeometry(LAGO.r * 1.5, 24).rotateX(-PI / 2), matAgua);
agua.position.set(LAGO.x, AGUA, LAGO.z); agua.scale.x = 1.35; cena.add(agua);

/* obstáculos em grade, para a colisão consultar só os vizinhos */
const grade = new Map(), chave = (x, z) => floor(x / 8) * 1000 + floor(z / 8);
const obst = (x, z, r) => { const o = { x, z, r, r0: r }; OBS.push(o); for (let i = floor((x - r - 2) / 8); i <= floor((x + r + 2) / 8); i++) for (let j = floor((z - r - 2) / 8); j <= floor((z + r + 2) / 8); j++) { const k = i * 1000 + j; grade.has(k) ? grade.get(k).push(o) : grade.set(k, [o]); } return o; };

{ /* vegetação e pedras */
  const tronco = (h, c = '#7a5538') => [cil(.16, .28, h, 5), c, [0, h / 2, 0]];
  const G = {
    arvore: juntar([tronco(2), [ico(1.45, 1), '#5a9440', [0, 3, 0], [0, 0, 0], [1.05, .85, 1.05]], [ico(1, 1), '#79b14c', [.75, 3.7, .3]], [ico(.85, 1), '#6ca347', [-.85, 3.35, .35]], [ico(.75, 1), '#8dc257', [-.1, 4.2, -.25]]]),
    outono: juntar([tronco(2.4, '#5d4331'), [ico(1.5, 1), '#d9702b', [0, 3.3, 0], [0, 0, 0], [1, .95, 1]], [ico(1.05, 1), '#eda23c', [-.6, 4.2, .2]], [ico(.85, 1), '#e2852f', [.85, 3.8, .35]], [ico(.6, 1), '#f6be52', [.2, 4.75, -.1]]]),
    pinho: juntar([tronco(1.4, '#5d4331'), [con(1.5, 2.4), '#b5532a', [0, 2.3, 0]], [con(1.15, 2), '#cc6a2f', [0, 3.6, 0]], [con(.7, 1.6), '#e08a3a', [0, 4.8, 0]]]),
    seca: juntar([tronco(2.8, '#2f272b'), [cil(.05, .12, 1.8, 4), '#2f272b', [.55, 2.6, 0], [0, 0, -.8]], [cil(.05, .12, 1.5, 4), '#2f272b', [-.45, 2.9, .1], [.3, 0, .8]]]),
    rocha: juntar([[ico(1), '#99928a', [0, .4, 0], [.3, .4, 0], [1.2, .85, 1]], [ico(.55), '#aaa39a', [.9, .2, .5]]]),
    espinho: juntar([[con(.9, 4, 5), '#3a3136', [0, 1.7, 0], [0, 0, .1]], [con(.6, 2.6, 5), '#4b3f45', [.8, 1, .4], [.1, 0, -.25]]]),
    pilar: juntar([[cx(1.7, .4, 1.7), '#d8ccb4', [0, .2, 0]], [cil(.6, .68, 3.6, 9), '#e6dcc6', [0, 2.1, 0]], [cx(1.6, .4, 1.6), '#d8ccb4', [0, 4.1, 0]]]),
    toco: juntar([[cx(1.7, .4, 1.7), '#cfc2a8', [0, .2, 0]], [cil(.6, .68, 1.3, 9), '#e0d5bd', [0, 1, 0], [.05, 0, .06]], [cil(.55, .6, 2.2, 9), '#d8ccb4', [1.7, .5, .7], [PI / 2, 0, .6]]]),
    capim: (() => { const P = [], C = [], Q = [], b = cor('#5d8f3a'), t = cor('#b7da68'); for (let i = 0; i < 7; i++) { const a = i * 2.4, d = .08 + i * .055, x = cos(a) * d, z = sin(a) * d, g = i * 1.3, w = .055, hh = .45 + (i * 37 % 10) * .045, u = [x - cos(g) * w, 0, z - sin(g) * w], v = [x + cos(g) * w, 0, z + sin(g) * w], k = [x * 1.9, hh, z * 1.9]; for (const q of [u, v, k, v, u, k]) { P.push(...q); Q.push(0, 1, 0); const c = q === k ? t : b; C.push(c.r, c.g, c.b); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Q, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return g; })(),
    flor: juntar([[con(.05, .5, 3), '#7ea545', [0, .25, 0]], [ico(.15), '#f6efe0', [0, .55, 0]], [con(.05, .4, 3), '#7ea545', [.35, .2, .2]], [ico(.13), '#d63f4c', [.35, .45, .2]]]),
  };
  for (const k of ['arvore', 'outono', 'pinho']) degrade(G[k], 1.4, 4.8, .62, 1.18); for (const k of ['rocha', 'espinho', 'pilar', 'toco', 'seca']) degrade(G[k], 0, 1.6, .7, 1.06);
  const R = { arvore: .7, outono: .7, pinho: .7, seca: .5, rocha: 1.1, espinho: 1, pilar: 1, toco: 1.1 }, sacos = {}, m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
  const por = (tipo, x, z, s, giro = rnd() * 6.3) => {
    if (R[tipo] && hypot(x - ACAMPA.x, z - ACAMPA.z - 1) < 12) return;
    const k = floor((x + LADO) / 80) + '_' + floor((z + LADO) / 80) + '_' + tipo; (sacos[k] ??= []).push(m.clone().compose(new T.Vector3(x, chao(x, z) - .08, z), q.setFromEuler(e.set(0, giro, 0)), new T.Vector3(s, s, s)));
    if (R[tipo]) obst(x, z, R[tipo] * s);
  };
  for (let i = 0; i < 5200; i++) {
    const x = (rnd() * 2 - 1) * 226, z = (rnd() * 2 - 1) * 226, h = altura(x, z), b = bioma(x, z), borda = max(abs(x), abs(z)) > 200, s = .8 + rnd() * .6, u = rnd();
    if (hypot(x, z) < 31 || doCaminho(x, z) < 4 || doLago(x, z) < LAGO.r * 1.2 || hypot(x - PORTAO.x, z - PORTAO.z) < 22) continue;
    const dens = borda ? .8 : b.n > .5 ? .3 : b.o > .5 ? .5 : b.l > .5 ? .2 : .2; if (rnd() > dens) continue;
    por(b.n > .5 ? (u < .45 ? 'espinho' : u < .8 ? 'seca' : 'rocha') : b.o > .5 ? (u < .55 ? 'outono' : u < .92 ? 'pinho' : 'rocha') : b.l > .5 ? (u < .35 ? 'pilar' : u < .65 ? 'toco' : u < .85 ? 'rocha' : 'seca') : u < .82 ? 'arvore' : 'rocha', x, z, s);
  }
  for (let i = 0; i < 34000; i++) {
    const x = (rnd() * 2 - 1) * 210, z = (rnd() * 2 - 1) * 210, b = bioma(x, z); if (b.n > .3 || b.l > .6 || hypot(x, z) < 23 || doCaminho(x, z) < 3 || doLago(x, z) < LAGO.r * 1.2) continue;
    por(rnd() < .93 ? 'capim' : 'flor', x, z, .8 + rnd() * .8);
  }
  const tom = new T.Color();
  for (const k in sacos) {
    const tipo = k.split('_')[2], l = sacos[k], im = new T.InstancedMesh(G[tipo], tipo === 'capim' || tipo === 'flor' ? matCapim : ['arvore', 'outono', 'pinho'].includes(tipo) ? matCopa : MAT, l.length), mole = tipo === 'capim' || tipo === 'flor';
    l.forEach((a, i) => { im.setMatrixAt(i, a); const v = .86 + rnd() * .26; const o = tipo === 'capim' ? bioma(a.elements[12], a.elements[14]).o : 0; im.setColorAt(i, tom.setRGB(v * lerp(1, 1.75, o), v * (.95 + rnd() * .08) * lerp(1, .82, o), v * .97 * lerp(1, .6, o))); });
    im.castShadow = !mole; im.receiveShadow = true; cena.add(im);
  }
}

const fixo = (g, x, z, giro = 0, r = 0, y = chao(x, z)) => { if (!g.userData.d) { g.userData.d = 1; degrade(g, 0, 1.8, .8, 1.04); } const m = new T.Mesh(g, MAT); m.position.set(x, y, z); m.rotation.y = giro; m.castShadow = m.receiveShadow = true; cena.add(m); if (r) obst(x, z, r); return m; };
let brasaForja;
{ /* capital: Escola dos Armeiros, casas, fonte e aprisco */
  const telhado = (c, w, h) => [con(w, h, 4), c, [0, 3 + h / 2, 0], [0, PI / 4, 0]];
  const casa = c => juntar([[cx(4.6, 3, 4), '#f0e4cc', [0, 1.5, 0]], [cx(4.8, .3, 4.2), '#7a5538', [0, 2.9, 0]], [cx(.25, 3, .25), '#7a5538', [2.25, 1.5, 2]], [cx(.25, 3, .25), '#7a5538', [-2.25, 1.5, 2]], telhado(c, 3.9, 2.3), [cx(1, 1.9, .2), '#5d4331', [0, .95, 2.02]], [cx(.8, .8, .2), '#7fb0c9', [1.4, 1.7, 2.02]], [cx(.7, 1.6, .7), '#8b8378', [-1.2, 4.3, -.6]]]);
  const cs = [casa('#c9503f'), casa('#3f7f8f'), casa('#d98a35')];
  [[-15, -13, .8], [-19, 2, 1.5], [-13, 15, 2.4], [17, 10, -1.9], [5, 21, 3], [14, -17, -.6]].forEach(([x, z, r], i) => fixo(cs[i % 3], x, z, r, 3.2));
  fixo(juntar([[cx(8, 4, 5), '#d9d2c4', [0, 2, -1]], [cx(8.6, .5, 5.6), '#3f5fae', [0, 4.2, -1]], [con(3, 3.2, 4), '#3f5fae', [0, 6, -1], [0, PI / 4, 0], [1.6, 1, 1]], [cil(.2, .2, 3.4), '#7a5538', [-3.6, 1.7, 3.2]], [cil(.2, .2, 3.4), '#7a5538', [3.6, 1.7, 3.2]], [cx(8.4, .25, 3), '#7a5538', [0, 3.5, 2.6], [.12, 0, 0]], [cx(1.8, 1.6, 1.4), '#5b5560', [2.4, .8, 2.2]], [cx(1.2, .4, .6), '#3a3640', [-.8, 1, 3]], [cx(.6, .8, .5), '#5d4331', [-.8, .4, 3]], [cx(.16, 2.2, .1), '#f4efe4', [0, 6, 1.35]], [cx(.8, .16, .1), '#f4efe4', [0, 5.5, 1.35]]]), 0, -18, 0, 4.6);
  brasaForja = fixo(juntar([[cx(1.2, .5, .1), new T.Color(3, .9, .2), [2.4, .9, 2.95]]]), 0, -18); brasaForja.castShadow = false;
  fixo(juntar([[cil(2.6, 2.8, .7, 12), '#b9b0a0', [0, .35, 0]], [cil(2.2, 2.2, .1, 12), '#4fb0b8', [0, .7, 0]], [cil(.35, .5, 2, 8), '#cfc6b4', [0, 1.3, 0]], [cil(1, .3, .4, 10), '#cfc6b4', [0, 2.3, 0]]]), 0, 0, 0, 2.9);
  const cerca = juntar([[cx(3, .16, .12), '#8a6242', [0, .9, 0]], [cx(3, .16, .12), '#8a6242', [0, .5, 0]], [cx(.2, 1.2, .2), '#6d4c33', [-1.5, .6, 0]]]);
  for (let i = 0; i < 11; i++) { const a = i / 13 * 2 * PI + 3.5, x = 24 + cos(a) * 6, z = -4 + sin(a) * 6; fixo(cerca, x, z, -a + PI / 2, .7); }
  for (const [x, z] of [[7, 7], [-8, 7], [-7, -8], [8, -8]]) fixo(juntar([[cil(.09, .13, 2.8, 6), '#3a3640', [0, 1.4, 0]], [ico(.3), new T.Color(2.2, 1.5, .7), [0, 2.9, 0]]]), x, z, 0, .4);
  /* portão de Hell's Gate */
  fixo(juntar([[cx(3, 13, 3), '#2b2328', [-7, 6, 0], [0, 0, .06]], [cx(3, 13, 3), '#2b2328', [7, 6, 0], [0, 0, -.06]], [cx(20, 3, 3.4), '#362b31', [0, 13, 0]], [con(1.6, 5, 4), '#2b2328', [-8, 17, 0]], [con(1.6, 5, 4), '#2b2328', [8, 17, 0]], [con(2, 7, 4), '#2b2328', [0, 17.6, 0]], [cx(11.4, 12, .4), new T.Color(1.9, .28, .08), [0, 5.6, -.4]], [cx(.7, 12, .6), '#2b2328', [0, 5.6, -.2]], [cx(11, .7, .6), '#2b2328', [0, 7, -.2]]]), PORTAO.x, PORTAO.z - 17);
  for (let i = -4; i <= 4; i++) obst(PORTAO.x + i * 2.4, PORTAO.z - 17, 2);
}

/* ───────── 3 · personagens ───────── */
const grupo = (...f) => { const g = new T.Group(); g.add(...f); return g; };
const peca = (partes, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(juntar(partes), mat); m.position.set(x, y, z); m.castShadow = true; return m; };
const gente = o => {
  const mat = matVivo(), p = o.pele, t = o.roupa, k = o.calca || '#4b4048';
  const corpo = peca([[cil(.32, .42, .85, 8), t, [0, 1.05, 0]], [cil(.43, .43, .14, 8), o.cinto || '#5d4331', [0, .72, 0]], [cil(.36, .3, .16, 8), o.gola || t, [0, 1.5, 0]], [ico(.4, 1), p, [0, 1.92, 0], [0, 0, 0], [.95, 1, .95]],
    [cx(.08, .1, .05), '#1d1b20', [.14, 1.93, .36]], [cx(.08, .1, .05), '#1d1b20', [-.14, 1.93, .36]], ...(o.manto ? [[con(.62, 1.25, 8), t, [0, .72, 0]]] : []), ...(o.corpo || [])], mat);
  const braco = (s, ex = []) => peca([[cil(.12, .13, .6, 6), o.manga || t, [0, -.28, 0]], [ico(.13), p, [0, -.62, 0]], ...ex], mat, .47 * s, 1.42, 0);
  const perna = s => peca([[cil(.15, .14, .6, 6), k, [0, -.3, 0]], [cx(.25, .2, .42), o.bota || '#3b2c28', [0, -.6, .07]]], mat, .19 * s, .7, 0);
  const g = grupo(corpo); g.bE = braco(1, o.maoE); g.bD = braco(-1, o.maoD); g.pE = perna(1); g.pD = perna(-1); g.corpo = corpo; g.mat = mat;
  if (o.manto) g.pE.visible = g.pD.visible = false; g.add(g.bE, g.bD, g.pE, g.pD); g.scale.setScalar(o.escala || 1); return g;
};
const lobo = () => {
  const mat = matVivo(), c = '#4a4550', g = grupo(peca([[cx(.62, .62, 1.5), c, [0, .95, 0]], [cx(.74, .75, .6), '#5c5563', [0, 1.02, .45]], [cx(.5, .48, .5), c, [0, 1.35, .95]], [cx(.26, .24, .42), '#37323c', [0, 1.24, 1.32]], [con(.13, .32, 4), c, [.16, 1.7, .85]], [con(.13, .32, 4), c, [-.16, 1.7, .85]], [cx(.09, .08, .05), new T.Color(3, .4, .2), [.14, 1.42, 1.21]], [cx(.09, .08, .05), new T.Color(3, .4, .2), [-.14, 1.42, 1.21]], [con(.17, .95, 5), '#5c5563', [0, 1.1, -1.05], [-2.1, 0, 0]]], mat));
  const pe = (x, z) => peca([[cx(.18, .72, .2), '#37323c', [0, -.34, 0]]], mat, x, .72, z); g.pes = [pe(.22, .5), pe(-.22, .5), pe(.22, -.5), pe(-.22, -.5)]; g.add(...g.pes); g.mat = mat; return g;
};
const sombra = () => { const mat = matVivo(), v = new T.Color(3, .5, .35), g = grupo(peca([[ico(.75, 1), '#3d2c4e', [0, .6, 0], [0, 0, 0], [1, .85, 1]], [con(.3, .7, 6), '#3d2c4e', [0, 1.3, -.1], [-.3, 0, 0]], [con(.18, .5, 5), '#523b68', [.5, .95, -.1], [0, 0, -.5]], [con(.18, .5, 5), '#523b68', [-.5, .95, -.1], [0, 0, .5]], [cx(.17, .1, .06), v, [.24, .72, .66], [0, 0, .3]], [cx(.17, .1, .06), v, [-.24, .72, .66], [0, 0, -.3]]], mat)); g.mat = mat; return g; };
const golem = (e = 1) => {
  const mat = matVivo(), a = '#3b3238', b = '#54474e', f = new T.Color(3.2, .8, .15), g = grupo(peca([[cx(1.5, 1.3, 1), a, [0, 1.8, 0]], [cx(1.9, .6, 1.1), b, [0, 2.45, 0]], [cx(.7, .65, .65), a, [0, 3.05, .1]], [cx(.46, .1, .06), f, [0, 3.08, .44]], [cx(.1, .34, .06), f, [0, 2.92, .44]], [cx(.14, .9, .06), f, [.2, 1.85, .51], [0, 0, .4]], [cx(.1, .6, .06), f, [-.3, 1.7, .51], [0, 0, -.5]], ...(e > 1.5 ? [-.3, 0, .3].map(x => [con(.13, .8, 4), f, [x, 3.7 - abs(x) * .5, 0], [0, 0, -x]]) : [])], mat));
  const br = s => peca([[cx(.5, 1.2, .55), b, [0, -.5, 0]], [cx(.66, .7, .7), a, [0, -1.3, 0]], [cx(.4, .1, .06), f, [0, -1.2, .36]]], mat, 1.15 * s, 2.45, 0), pn = s => peca([[cx(.55, 1.2, .6), a, [0, -.6, 0]]], mat, .42 * s, 1.2, 0);
  g.bE = br(1); g.bD = br(-1); g.pE = pn(1); g.pD = pn(-1); g.add(g.bE, g.bD, g.pE, g.pD); g.scale.setScalar(e); g.mat = mat; return g;
};
const ovelha = () => { const g = grupo(peca([[ico(.55, 1), '#f7f2e6', [0, .75, 0], [0, 0, 0], [.9, .85, 1.25]], [cx(.32, .36, .42), '#3b3438', [0, .95, .75]], [ico(.24), '#f7f2e6', [0, 1.18, .66]]], MAT)); g.pes = [[.2, .35], [-.2, .35], [.2, -.35], [-.2, -.35]].map(([x, z]) => peca([[cx(.12, .42, .12), '#3b3438', [0, -.2, 0]]], MAT, x, .42, z)); g.add(...g.pes); return g; };
const T_VISOR = [[cil(.42, .44, .62, 8), '#6d6a78', [0, 1.95, 0]], [cx(.5, .1, .1), '#16141a', [0, 2, .4]], [cx(.1, .34, .1), '#16141a', [0, 1.83, .4]]];

const animar = (g, ph, anda, golpe, t) => { // golpe: 0..1 durante o ataque
  const s = sin(ph) * .75 * anda;
  if (g.pes) { g.pes.forEach((p, i) => p.rotation.x = (i % 3 ? -1 : 1) * s); return; }
  if (!g.pE) return; g.pE.rotation.x = s; g.pD.rotation.x = -s; g.bE.rotation.x = -s * .8; g.bE.rotation.z = .12;
  g.bD.rotation.x = golpe > 0 ? lerp(-2.9, .5, smooth(.25, .75, golpe)) : s * .8; g.bD.rotation.z = golpe > 0 ? lerp(.5, -.5, golpe) : -.12;
  if (g.corpo) { g.corpo.position.y = abs(cos(ph)) * .06 * anda + sin(t * 2) * .015; g.corpo.rotation.y = golpe > 0 ? lerp(.5, -.5, golpe) : 0; }
};

/* herói */
/* o trio: cada um vem de um povo de Shalém, com a lâmina e o dom dele */
const cabelo = (c, ...ex) => [[ico(.43, 1), c, [0, 2.05, -.08], [0, 0, 0], [1, .82, 1]], [cx(.3, .16, .2), c, [.08, 2.27, .22], [.4, 0, .2]], ...ex];
const TRIO = {
  haru: { n: 'Haru', povo: 'Povo da Serra', estilo: 'katana', dom: 'Fé', hist: 'Vem da maior família de mestres da katana. Treina até cair, com medo de ser a primeira falha da linhagem.', crista: ['#3f66c4', '#5f86e0'], d: n => `Com menos de metade da vida, ataca ${10 + n * 6}% mais forte e recebe ${n * 4}% menos dano.`,
    g: { pele: '#d9a37c', roupa: '#2f8f83', manga: '#f0e8d8', gola: '#d63f4c', calca: '#4a4452', corpo: [...cabelo('#2b2024'), [cx(.34, .9, .08), '#d63f4c', [0, 1.1, -.42], [.15, 0, 0]]] } },
  tariq: { n: 'Tariq', povo: 'Povo das Areias', estilo: 'cimitarra', dom: 'Cura', hist: 'Cresceu nas feiras, numa família de comerciantes honestos. Quando a cura apareceu em suas mãos, pensou em quanto cobrar.', crista: ['#d98a35', '#f0b45a'], d: n => `Cada golpe de lâmina devolve ${(.6 + n * .2).toFixed(1).replace('.', ',')}% da vida, e cada inimigo vencido, ${(2 + n * 1.2).toFixed(1).replace('.', ',')}%.`,
    g: { pele: '#9c6140', roupa: '#d08a3a', manga: '#f3e3c3', gola: '#f3e3c3', calca: '#6b4a3a', cinto: '#2f6f8f', corpo: [...cabelo('#1d1719', [ico(.2), '#1d1719', [.3, 2.2, -.05]], [ico(.2), '#1d1719', [-.28, 2.22, -.1]], [ico(.2), '#1d1719', [0, 2.36, -.12]]), [cx(.78, .16, .62), '#f3e3c3', [0, 1.44, 0]], [cx(.6, .8, .08), '#f3e3c3', [0, 1.1, -.42], [.18, 0, 0]]] } },
  elia: { n: 'Élia', povo: 'Povo do Mar', estilo: 'sabre', dom: 'Discernimento', hist: 'Lê qualquer pessoa num olhar e diz o que leu, sem rodeio. Só não percebeu ainda o que carrega.', crista: ['#2f8f83', '#7fd0c4'], d: n => `Percebe o golpe antes e se esquiva de ${4 + n * 4}% deles. Vê os Ocultos a ${Math.round(7.5 + n * 2.5)} passos e fere ${6 + n * 5}% mais Ocultos e Falsos mestres.`,
    g: { pele: '#c98f68', roupa: '#2d5f9a', manga: '#f4efe4', gola: '#f4efe4', calca: '#2b3550', cinto: '#caa24a', corpo: [...cabelo('#7a3b22', [ico(.17), '#7a3b22', [0, 1.75, -.42]], [ico(.15), '#7a3b22', [0, 1.5, -.46]], [ico(.13), '#7a3b22', [0, 1.27, -.48]], [ico(.08), '#caa24a', [0, 1.12, -.48]]), [cx(.12, .5, .05), '#f4efe4', [0, 1.15, .4]]] } },
};
const H = gente(TRIO.haru.g);
const BRANCO = new T.Color(2.4, 2.1, 1.6), FOGO = new T.Color(3.2, 1.1, .22);
const laminas = {
  katana: f => juntar([[cil(.05, .05, .42, 6), '#2b2024', [0, 0, 0]], [cx(.26, .06, .16), '#caa24a', [0, .22, 0]], [cx(.05, 1.5, .13), f ? FOGO : '#dfe5ea', [0, 1, 0], [.04, 0, 0]], [cx(.055, 1.4, .04), f ? BRANCO : '#fff', [0, 1, .07], [.04, 0, 0]]]),
  cimitarra: f => juntar([[cil(.05, .05, .36, 6), '#5d4331', [0, 0, 0]], [cx(.1, .08, .34), '#caa24a', [0, .2, 0]], ...[0, 1, 2, 3, 4].map(i => [cx(.06, .36, .2 + (i < 4 ? i * .05 : -.05)), i % 2 && f ? BRANCO : f ? FOGO : '#dfe5ea', [0, .4 + i * .29, i * i * .045], [i * .16, 0, 0]])]),
  sabre: f => juntar([[cil(.05, .05, .36, 6), '#5d4331', [0, 0, 0]], [new T.TorusGeometry(.2, .035, 4, 8, PI), '#caa24a', [0, .02, .02], [0, PI / 2, -PI / 2]], [cil(.02, .05, 1.8, 4), f ? FOGO : '#dfe5ea', [0, 1.1, 0]], [cil(.01, .02, 1.7, 4), f ? BRANCO : '#fff', [0, 1.1, .04]]]),
};
const espada = new T.Mesh(laminas.katana(0), MAT); espada.position.set(0, -.62, .08); espada.rotation.x = PI / 2 - .25; espada.castShadow = true; H.bD.add(espada);
const elmoPartes = (c1, c2) => [[cil(.45, .47, .6, 9), '#a9b2bd', [0, 2.02, 0]], [ico(.45, 1), '#bcc5cf', [0, 2.25, 0], [0, 0, 0], [1, .7, 1]], [cx(.2, .1, .1), new T.Color(.4, 1.1, 3), [.17, 2, .4], [0, 0, .2]], [cx(.2, .1, .1), new T.Color(.4, 1.1, 3), [-.17, 2, .4], [0, 0, -.2]], [cx(.1, .5, .1), '#7f8893', [0, 1.92, .45]], ...[0, 1, 2, 3, 4].map(i => [cx(.13, .5, .32), i % 2 ? c1 : c2, [0, 2.72 - i * i * .07, .28 - i * .25], [-.5 * i + .5, 0, 0]])];
const elmo3d = peca(elmoPartes('#3f66c4', '#5f86e0'), MAT);
const escudo3d = peca([[cil(.55, .55, .1, 10), '#8f2f38', [0, 0, 0], [PI / 2, 0, 0]], [cil(.2, .2, .16, 8), '#caa24a', [0, 0, 0], [PI / 2, 0, 0]]], MAT, 0, 1.15, -.55);
const couraca3d = peca([[cil(.4, .44, .62, 8), '#c9b27a', [0, 1.2, 0]], [cx(.1, .3, .05), '#8a6d2f', [0, 1.25, .42]], [cx(.26, .08, .05), '#8a6d2f', [0, 1.3, .42]]], MAT);
const matFogo = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false });
/* penas: cada uma é uma lâmina que vai do ouro ao vermelho e some na ponta */
const penas = l => { const P = [], C = [], a = cor('#fff0b0'), b = cor('#ff9a26'), c = cor('#ff3d12'); for (const [x, y, z, ang, comp, larg, zf = -.3] of l) { const dx = cos(ang), dy = sin(ang), m = comp * .55, A = [x, y, z], T1 = [x + dx * comp, y + dy * comp, z + zf], B = [x + dx * m - dy * larg, y + dy * m + dx * larg, z + zf * .4], D = [x + dx * m + dy * larg, y + dy * m - dx * larg, z + zf * .4]; for (const [v, k, o] of [[A, a, 1], [B, b, .95], [D, b, .95], [B, b, .95], [T1, c, .35], [D, b, .95]]) { P.push(...v); C.push(k.r, k.g, k.b, o); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 4)); return g; };
const asaGeo = penas([...Array.from({ length: 9 }, (_, i) => [.1 + (8 - i) * .06, .02, -.02 * i, .62 - i * .2, 2.75 - i * .19, .2]), ...Array.from({ length: 6 }, (_, i) => [.05, .05, .03 + i * .01, .7 - i * .22, 1.45 - i * .1, .17, -.1])]);
const asaD = new T.Mesh(asaGeo, matFogo), asaE = new T.Mesh(asaGeo, matFogo); asaE.scale.x = -1; asaD.position.set(.1, 1.4, -.35); asaE.position.set(-.1, 1.4, -.35);
/* mesma asa, outra luz: a do Amor é branca e rosada; a da falsa ave, dourada por dentro e roxa nas pontas */
const tingir = (g, a, b, c) => { g = g.clone(); const C = g.attributes.color, k = new T.Color(), [A, B, D] = [a, b, c].map(cor); for (let i = 0; i < C.count; i++) { const q = smooth(.03, .86, C.getY(i)); k.copy(q < .5 ? D : B).lerp(q < .5 ? B : A, q < .5 ? q * 2 : q * 2 - 1); C.setXYZ(i, k.r, k.g, k.b); } return g; };
const asaAmor = tingir(asaGeo, '#ffffff', '#ffe1e8', '#ff8fa6'); asaD.castShadow = asaE.castShadow = true; H.rotation.order = 'YXZ';
H.add(elmo3d, escudo3d, couraca3d, asaD, asaE); cena.add(H);
{ /* silhueta: o herói continua visível atrás das árvores */
  const sil = new T.MeshBasicMaterial({ color: '#1f6f68', depthFunc: T.GreaterDepth, depthWrite: false }), l = []; H.traverse(m => m.isMesh && m.material !== matFogo && m !== espada && l.push(m));
  for (const m of l) { m.renderOrder = 2; const s = new T.Mesh(m.geometry, sil); s.renderOrder = 1; s.sil = 1; m.add(s); } espada.renderOrder = 2;
}

for (const k in TRIO) { const g = gente(TRIO[k].g); TRIO[k].geos = ['corpo', 'bE', 'bD', 'pE', 'pD'].map(p => g[p].geometry); TRIO[k].elmo = juntar(elmoPartes(...TRIO[k].crista)); g.mat.dispose(); }
const trocar = (m, g) => { m.geometry = g; for (const s of m.children) if (s.sil) s.geometry = g; };
const trajar = k => { ['corpo', 'bE', 'bD', 'pE', 'pD'].forEach((p, i) => trocar(H[p], TRIO[k].geos[i])); trocar(elmo3d, TRIO[k].elmo); reunir(k); };
const matCeleste = new T.MeshBasicMaterial({ color: '#ffc46a', transparent: true, opacity: .8 }); // armadura celeste: a pena acende por um tempo

/* Ave de Fogo */
const ave = (() => {
  const g = grupo(new T.Mesh(juntar([[ico(.62, 1), '#ff9a2e', [0, 0, 0], [0, 0, 0], [.75, .75, 1.7]], [ico(.5, 1), '#ffd884', [0, -.12, .45], [0, 0, 0], [.8, .8, 1.2]], [ico(.36, 1), '#ffe6a0', [0, .38, 1.2]], [con(.24, .8, 6), '#ffc65a', [0, .18, .85], [.9, 0, 0]], [con(.12, .5, 5), '#7a3a12', [0, .33, 1.65], [PI / 2, 0, 0]], [cx(.05, .07, .07), '#2b1408', [.24, .46, 1.42]], [cx(.05, .07, .07), '#2b1408', [-.24, .46, 1.42]], ...[-.25, 0, .25].map((x, i) => [con(.07, .75, 4), '#ff5a1c', [x * .6, .85, .95 - abs(x)], [-.9, 0, -x * 1.5]])]), new T.MeshBasicMaterial({ vertexColors: true })));
  { const q = g.children[0].geometry, P = q.attributes.position, V = q.attributes.normal, C = q.attributes.color, a = cor('#ea3f0c'), b = cor('#ffb53e'), c = new T.Color(); for (let i = 0; i < P.count; i++) { if (C.getX(i) < .3) continue; c.lerpColors(a, b, smooth(-1, .9, P.getZ(i))).lerp(cor('#fff0bc'), smooth(.9, 1.4, P.getZ(i)) * .8).multiplyScalar(.68 + .24 * V.getY(i) + .2 * abs(V.getX(i))); if (P.getZ(i) < 1.45 || P.getY(i) > .45) C.setXYZ(i, c.r, c.g, c.b); } }
  g.cauda = [-.32, -.12, .12, .32].map((x, i) => { const m = new T.Mesh(penas([[0, 0, 0, -PI / 2, i % 3 ? 4.4 : 3.3, .24, 0]]), matFogo), e = grupo(m); m.rotation.x = PI / 2 + PI; m.rotation.order = 'YXZ'; e.position.set(x * .5, 0, -.8); e.rotation.y = -x * .9; g.add(e); return e; });
  g.a = new T.Mesh(asaGeo, matFogo); g.b = new T.Mesh(asaGeo, matFogo); for (const a of [g.a, g.b]) { a.rotation.order = 'YXZ'; a.scale.setScalar(1.7); } g.b.scale.x = -1.7; g.add(g.a, g.b); g.scale.setScalar(1.3); g.visible = false; cena.add(g); return g;
})();

/* a falsa ave chega dourada, para parecer a verdadeira; quando a mentira cai, fica roxa (g.cores troca) */
const aveFalsa = () => {
  const V = [['#ffffff', '#ffdf86', '#c98a3a'], ['#ffe9b8', '#a765d8', '#40205c']].map(c => ['corpo', 'asa', 'cauda'].map((n, i) => tingir([ave.children[0].geometry, asaGeo, null][i] || ave.cauda[0].children[0].geometry, ...c)));
  const m = new T.Mesh(V[0][0], new T.MeshBasicMaterial({ vertexColors: true })), g = grupo(m); g.cauda = ave.cauda.map(e => { const c = e.clone(); g.add(c); return c; }); g.a = new T.Mesh(V[0][1], matFogo); g.b = new T.Mesh(V[0][1], matFogo); for (const a of [g.a, g.b]) a.scale.setScalar(1.8); g.b.scale.x = -1.8; g.add(g.a, g.b); g.scale.setScalar(1.25); g.escala = 1.25;
  g.cores = k => { if (g.cor === k) return; g.cor = k; m.geometry = V[k][0]; g.a.geometry = g.b.geometry = V[k][1]; for (const c of g.cauda) c.children[0].geometry = V[k][2]; }; g.cores(0); g.mat = { emissive: { setRGB: r => m.material.color.setScalar(1 + r * 1.6) } }; return g;
};

/* moradores */
const npc = (id, nome, x, z, dir, g) => { g.position.set(x, chao(x, z), z); g.rotation.y = dir; cena.add(g); return { id, tipo: 'npc', nome, x, z, g, alt: 2.9, ob: obst(x, z, .6) }; };
const barrar = (ob, sim) => ob.r = sim ? ob.r0 : -9; // liga e desliga um obstáculo
const NPCS = [
  npc('joshua', 'Joshua', 9, 3, -1.4, gente({ pele: '#8f5b3a', roupa: '#e9dfc8', gola: '#c8b68f', cinto: '#8a6242', manto: 1, escala: 1.08, corpo: [[ico(.42, 1), '#231a1a', [0, 2.04, -.08], [0, 0, 0], [1, .85, 1]], [ico(.22), '#231a1a', [0, 2.45, -.12]], [con(.17, .42, 5), '#231a1a', [0, 1.55, .3], [PI, 0, 0]]], maoD: [[cil(.045, .055, 2.7, 6), '#8a6242', [0, -.45, .1]], [new T.TorusGeometry(.23, .045, 5, 9, PI * 1.25), '#8a6242', [0, .9, .33], [0, PI / 2, 0]]] })),
  npc('armeiro', 'Bezalel', -4, -11.5, .3, gente({ pele: '#c48a62', roupa: '#3f5fae', manga: '#8d96a5', gola: '#2c437f', escala: 1.18, corpo: [...T_VISOR, [cx(.24, .24, .06), '#e8ecf2', [.14, 1.3, .36]]], maoD: [[cil(.05, .05, 1, 5), '#5d4331', [0, -.7, .25], [PI / 2, 0, 0]], [cx(.3, .34, .5), '#5b5560', [0, -.7, .75]]] })),
  npc('padeira', 'Marta', -11, 4, 1.7, gente({ pele: '#d6a27a', roupa: '#d98a35', gola: '#f4efe4', manto: 1, corpo: [[ico(.44, 1), '#6b3a22', [0, 2.05, -.1]], [cx(.5, .7, .1), '#f4efe4', [0, .95, .47]]] })),
];
const [joshua, armeiro, padeira] = NPCS;
/* gente das outras escolas de Shalém (Efésios 4:11): 1ª Navegantes, 2ª Vigias, 3ª Armeiros, 4ª Arautos, 5ª Pastores */
const FALAS = {
  navegante: ['Sou da 1ª escola, a dos Navegantes. Nós abrimos caminho onde ninguém pisou.', 'Dizem que há gente do Povo do Mar entre os aprendizes. Boa companhia.'],
  vigia: ['Sou da 2ª escola, a dos Vigias. Os armeiros torcem o nariz para os nossos poderes.', 'Já vi a Ave de Fogo em sonho. Quase ninguém acredita.'],
  arauto: ['Sou da 4ª escola, a dos Arautos. Levo notícias boas a cada vila de Shalém.', 'Ultimamente andam dando penas na rua. Pena de verdade não se distribui assim.'],
  pastor: ['Sou da 5ª escola, a dos Pastores. Nós ficamos: cuidamos de quem chega, de quem cai e de quem volta.', 'Joshua não é da nossa escola. Mesmo assim, as ovelhas conhecem a voz dele melhor que a minha.'],
};
/* o que cada escola diz depois que Larkin sobe ao trono */
const FALAS_R = {
  navegante: ['Metade da minha escola já recebeu a pena. Os barcos estão parados no cais.', 'Gente que atravessava tempestade agora tem medo de ficar um dia sem ela.'],
  vigia: ['Eu vi a Ave em sonho, e acordei com o rosto quente. Da praça eu saí com frio.', 'Amados, não creiam em todo espírito. 1 João 4:1. Foi o que eu disse, e me chamaram de invejoso.'],
  arauto: ['O Grande Clérigo me mandou anunciar o novo rei em cada vila de Shalém.', 'A carta está aqui, pronta. Há três dias eu não consigo sair pelo portão.'],
  pastor: ['Levei as ovelhas até a praça. Nenhuma passou da fonte.', 'Elas não seguem voz de estranho. João 10:5. Queria que a gente fosse assim.'],
};
[['navegante', 'Navegante', 3.5, 11, 2], ['vigia', 'Vigia', -5, 9, -1], ['arauto', 'Arauto', 12, -6, -2], ['pastor', 'Pastor', 16.5, -6.8, .5]].forEach(([id, nome, x, z, r], i) => NPCS.push(npc(id, nome, x, z, r, gente({ pele: ['#8f5b3a', '#d6a27a', '#b97b52', '#e0b08c'][i], roupa: ['#3f7f8f', '#8a5a9c', '#c9503f', '#6f9a4f'][i], manto: i < 2, gola: i === 3 ? '#f4efe4' : undefined, corpo: [[ico(.43, 1), ['#231a1a', '#a8692f', '#77717a', '#5a3a26'][i], [0, 2.05, -.09]], ...(i === 3 ? [[cil(.62, .66, .07, 10), '#d9b877', [0, 2.22, 0]], [cil(.3, .36, .26, 8), '#d9b877', [0, 2.36, 0]]] : [])], maoD: i === 3 ? [[cil(.045, .055, 2.4, 6), '#8a6242', [0, -.45, .1]]] : [] }))));
/* os dois que não foram escolhidos ficam em Sião. As falas mudam com a caminhada: começo, depois das águas e perto do fim */
const COLEGAS = Object.keys(TRIO).map(k => { const g = gente(TRIO[k].g), l = new T.Mesh(laminas[TRIO[k].estilo](0), MAT); l.position.set(0, -.62, .08); l.rotation.x = PI / 2 - .25; l.castShadow = true; g.bD.add(l); cena.add(g); return { id: 'colega', k, tipo: 'npc', nome: TRIO[k].n, x: 0, z: 0, g, alt: 2.9 }; });
const VAGAS_C = [[4.4, -10.6, 1.9], [6.6, -11.4, -1.2]]; for (const [x, z] of VAGAS_C) obst(x, z, .6);
const reunir = quem => { let i = 0; for (const c of COLEGAS) { c.g.visible = c.k !== quem; if (!c.g.visible) continue; const [x, z, d] = VAGAS_C[i++]; c.x = x; c.z = z; c.g.position.set(x, chao(x, z), z); c.g.rotation.y = d; } };
const FALAS_C = {
  haru: [['Minha família forma mestres da katana há nove gerações. Não posso ser a primeira falha.', 'Já treinei quatro horas hoje. Ainda não está bom.'],
    ['Errei o mesmo golpe cem vezes, e Bezalel me mandou descansar. Descansar!', 'Ele disse que fé não se ganha por esforço. Estou me esforçando para entender isso.'],
    ['Hoje errei na frente de todo mundo, e ninguém foi embora.', 'Efésios 2:8 diz que é presente. Decorei isso na infância. Só agora escutei.'],
    ['Poder sem treino, sem espera, sem erro… No meu primeiro dia aqui, eu teria aceitado aquela pena.', 'Hoje eu sei a diferença. Presente não prende quem recebe.']],
  tariq: [['Minha família vende tecido e tempero em toda feira das Areias, com peso justo. Quem rouba na balança não come à nossa mesa.', 'Aí a cura apareceu nas minhas mãos, e eu logo fiz as contas: quanto será que vale?'],
    ['Curei uma senhora e já ia dizer o preço. Ela só tinha um pão, e quis dividir comigo.', 'Meu pai ensinou que preço justo é para o que a gente compra. E isto aqui eu não comprei.'],
    ['Hoje curei onze pessoas. Lucro: zero. Nunca voltei tão leve para casa.', '“De graça recebestes, de graça dai.” Mateus 10:8. É o melhor negócio que já ouvi.'],
    ['De graça, na praça, para qualquer um? Cresci em feira. Fui procurar o preço dessa pena.', 'Achei. Está no rosto das pessoas.']],
  elia: [['Você dormiu mal, está com fome e quer que eu pense que não. Acertei?', 'Leio qualquer pessoa num olhar. Eu chamo de dom. Os outros chamam de outra coisa.'],
    [q => q === 'haru' ? 'Eu te disse que tanto treino é medo. Era verdade. Pela sua cara, não ajudou.' : 'Eu te disse que você põe preço em tudo. Era verdade. Pela sua cara, não ajudou.', 'Depois me perguntaram o que vejo quando olho para mim. Mudei de assunto.'],
    ['Olhei meu reflexo na fonte, sem pressa. Tinha uma trave bem ali. Mateus 7:5.', 'Desculpe pelo que eu disse. Não pela verdade: pelo jeito.'],
    ['Olhei para o novo rei e não consegui ler nada. Isso nunca me aconteceu.', 'O Clérigo sorri com a boca inteira. Os olhos ficam parados.']],
};
const penaEscura = [[con(.09, .9, 4), '#3d2c4e', [0, -.45, .35], [.5, 0, 0]], [con(.05, .6, 4), new T.Color(1.4, .3, 2), [0, -.42, .38], [.5, 0, 0]]];
const MENSAGEIRO = npc('mensageiro', 'Mensageiro', -12, -4, 1.2, gente({ pele: '#d6b08c', roupa: '#f1ead8', gola: '#caa24a', cinto: '#caa24a', manto: 1, corpo: [[ico(.42, 1), '#8a7a5a', [0, 2.05, -.09]]], maoD: penaEscura }));
/* cativos: aceitaram a pena falsa. Só a pena da Ave verdadeira solta */
const vago = (x, z) => { for (let i = 0; i < 90; i++) { const a = i * 2.4, d = i * .18, X = x + cos(a) * d, Z = z + sin(a) * d; if (chao(X, Z) > AGUA + .3 && !(grade.get(chave(X, Z)) || []).some(o => hypot(o.x - X, o.z - Z) < o.r + 1.3)) return [X, Z]; } return [x, z]; };
/* amarras e pena ficam em peças separadas, para cair quando a pessoa é liberta */
const amarrasGeo = juntar([[new T.TorusGeometry(.5, .07, 5, 12), '#3d2c4e', [0, 1.15, 0], [PI / 2, 0, 0]], [new T.TorusGeometry(.46, .07, 5, 12), '#3d2c4e', [0, .85, 0], [PI / 2, .2, 0]], ...[0, 1, 2, 3].map(i => [new T.TorusGeometry(.09, .03, 4, 7), '#57436b', [.42 + i * .03, .72 - i * .15, .2], [0, i % 2 * PI / 2, 0]])]), penaGeo = juntar(penaEscura);
const amarrar = g => { g.am = new T.Mesh(amarrasGeo, MAT); g.pn = new T.Mesh(penaGeo, MAT); g.am.castShadow = true; g.add(g.am); g.bD.add(g.pn); return g; };
const morador = ([pele, roupa, cabelo, manto]) => amarrar(gente({ pele, roupa, manga: '#d8cbb4', manto, corpo: [[ico(.43, 1), cabelo, [0, 2.05, -.09]]] }));
const VISUAL = [['#8f5b3a', '#b5653f', '#231a1a', 0], ['#d6a27a', '#5f86a8', '#a8692f', 1], ['#b97b52', '#7a8a4a', '#4b3a30', 0], ['#e0b08c', '#a86a86', '#77717a', 1], ['#9c6140', '#4f8f86', '#1d1719', 0], ['#d9a37c', '#c79a4a', '#6b3a22', 1]];
/* 0 a 3 estão pelo mundo; 4 a 6 são os três vizinhos levados de Sião */
const CATIVOS = [[48, 44], [-56, -28], [84, -50], [-30, 104], [ACAMPA.x - 2.4, ACAMPA.z + 1], [ACAMPA.x, ACAMPA.z + 2.6], [ACAMPA.x + 2.4, ACAMPA.z + 1]].map(([x, z], i) => {
  const [X, Z] = vago(x, z), n = npc('cativo', 'Cativo', X, Z, i < 4 ? i * 1.7 : 0, morador(i < 4 ? [['#8f5b3a', '#7d8f9a', '#231a1a', 0], ['#d6a27a', '#a08a6a', '#a8692f', 1], ['#b97b52', '#8a7a94', '#4b3a30', 0], ['#e0b08c', '#7f9a86', '#77717a', 1]][i] : VISUAL[i - 4]));
  return Object.assign(n, { i, ox: X, oz: Z, r: .5, dir: 0, ph: 0, casa: [[-8.5, 11], [-2, 12.5], [9, 9.5], [12.5, 5], [-15, 8], [15.5, -1.5], [8, 14.5]][i], livreN: ['Liberto', 'Liberta', 'Liberto', 'Liberta', 'Oleiro', 'Tecelã', 'Porteiro'][i] });
});
const livre = c => S.livres.includes(c.i), ativo = c => S.q >= (c.i < 4 ? 3 : 7), presos = () => CATIVOS.filter(c => ativo(c) && !livre(c));
const FALAS_L = [['Respiro de novo! Aquela pena prometia tudo e só apertava.', 'Marta me deu pão e não perguntou nada. Chorei no segundo pedaço.'], ['Voltei andando com as minhas próprias pernas. Parece pouco. Não é.'], ['Eu achava que mandava na pena. Ela deixava eu achar.'], ['Quando a corrente caiu, fiquei com medo de não saber mais viver sem ela. Estou aprendendo.'],
  ['Hoje fiz um vaso só. Ficou torto. É o mais bonito que já fiz.'], ['A saudade voltou, e dói. Mas é minha, e eu senti falta dela.'], ['Voltei para o portão. Agora eu pergunto o nome de quem passa.']];

/* praça: o trono de Larkin, o Grande Clérigo e o povo. Só aparecem depois de Hell's Gate */
const TRONO = { x: -12, z: -5, dir: .55 }, noTrono = (fx, lx = 0) => ({ x: TRONO.x + sin(TRONO.dir) * fx + cos(TRONO.dir) * lx, z: TRONO.z + cos(TRONO.dir) * fx - sin(TRONO.dir) * lx });
const trono = new T.Mesh(juntar([[cil(2.9, 3.1, .3, 18), '#b9b0a0', [0, .15, 0]], [cil(2.3, 2.4, .3, 18), '#d9d2c4', [0, .45, 0]], [cx(1.3, .05, 2.2), '#7a2440', [0, .62, 1]], [cx(1.3, .05, 1), '#7a2440', [0, .32, 2.45]],
  [cx(1.9, .75, 1.4), '#4a3040', [0, .97, -.6]], [cx(1.5, .1, 1.2), '#8f2f4a', [0, 1.38, -.55]], [cx(2, 3.4, .3), '#4a3040', [0, 2.2, -1.35]], [cx(1.4, 2.5, .1), '#7a2440', [0, 2.3, -1.17]], [cx(2.3, .22, .42), '#caa24a', [0, 3.95, -1.35]], [cx(.2, 3.5, .4), '#caa24a', [1.05, 2.2, -1.35]], [cx(.2, 3.5, .4), '#caa24a', [-1.05, 2.2, -1.35]],
  ...[1, -1].flatMap(s => [[cx(.24, .5, 1.3), '#caa24a', [s * .95, 1.5, -.55]], ...[0, 1, 2].map(i => [con(.2, 2.1 - i * .45, 4), i % 2 ? '#e0bd62' : '#caa24a', [s * (1.75 - i * .1), 4.25 - i * .42, -1.35], [0, 0, -s * (.95 + i * .22)]]), [cil(.06, .08, 4.6, 6), '#5d4331', [s * 2.5, 2.3, -.9]], [cx(.9, 2.2, .06), '#5a2a6a', [s * 2.5, 3.3, -.82]], [cx(.3, .3, .08), '#caa24a', [s * 2.5, 3.5, -.8], [0, 0, PI / 4]]])]), MAT);
trono.position.set(TRONO.x, chao(TRONO.x, TRONO.z), TRONO.z); trono.rotation.y = TRONO.dir; trono.castShadow = trono.receiveShadow = true; cena.add(trono); const tronoOb = obst(TRONO.x, TRONO.z, 3.2);
const LARKIN = (() => {
  const cab = '#2c2436', g = gente({ pele: '#e0b894', roupa: '#6a2340', manga: '#7f7c8e', gola: '#caa24a', cinto: '#caa24a', calca: '#3a2a3a', escala: 1.2, corpo: [[ico(.44, 1), cab, [0, 2.04, -.1]], [cx(.78, 1.05, .2), cab, [0, 1.62, -.34]], [cx(.16, .85, .2), cab, [.37, 1.62, -.02], [0, 0, .08]], [cx(.16, .85, .2), cab, [-.37, 1.62, -.02], [0, 0, -.08]], [cx(.46, .13, .1), cab, [0, 1.7, .31]], [cx(.12, .2, .1), cab, [0, 1.62, .33]],
    [cil(.42, .4, .2, 12), '#e0b43c', [0, 2.2, 0]], ...Array.from({ length: 8 }, (_, i) => [con(.085, .36, 4), '#e0b43c', [sin(i * PI / 4) * .39, 2.45, cos(i * PI / 4) * .39]]), [ico(.07), '#d63f4c', [0, 2.2, .41]], [ico(.05), '#8fc4e8', [.2, 2.2, .36]], [ico(.05), '#8fc4e8', [-.2, 2.2, .36]], [cx(.84, .2, .6), '#3a2a3a', [0, 1.44, 0]], [cx(.14, .95, .06), '#caa24a', [.12, 1.1, .4], [0, 0, .5]]] });
  g.pE.visible = g.pD.visible = false; for (const s of [1, -1]) g.add(peca([[cx(.28, .26, .75), '#3a2a3a', [0, 0, .3]], [cil(.14, .12, .6, 6), '#3a2a3a', [0, -.3, .62]], [cx(.3, .1, .3), '#caa24a', [0, -.2, .62]], [cx(.26, .18, .44), '#2b2024', [0, -.56, .7]]], g.mat, .22 * s, .72, 0));
  g.bD.rotation.set(-.75, 0, -.2); g.bE.rotation.set(-1.15, 0, .45); const lanca = peca([[cil(.05, .05, 3.6, 6), '#5d4331', [0, .3, 0]], [con(.17, .55, 4), '#cfd6de', [0, 2.35, 0]], [con(.17, .3, 4), '#cfd6de', [0, 1.95, 0], [PI, 0, 0]], [ico(.1), '#caa24a', [0, 1.78, 0]]], MAT, .84, 1.15, .62); g.add(lanca);
  const p = noTrono(-.55), n = { id: 'larkin', tipo: 'npc', nome: 'Larkin', x: p.x, z: p.z, g, alt: 4.5, alc: 4.6 }; g.position.set(p.x, chao(p.x, p.z) + .5, p.z); g.rotation.y = TRONO.dir; cena.add(g); return n;
})();
const pClerigo = noTrono(1.4, 2.3), CLERIGO = npc('clerigo', 'Grande Clérigo', pClerigo.x, pClerigo.z, TRONO.dir, gente({ pele: '#e3c4a4', roupa: '#f4efe4', manga: '#f4efe4', gola: '#caa24a', cinto: '#caa24a', manto: 1, escala: 1.1, corpo: [[cil(.44, .4, .22, 10), '#caa24a', [0, 2.18, 0]], [con(.42, .85, 4), '#f4efe4', [0, 2.68, 0], [0, PI / 4, 0], [1, 1, .6]], [cx(.1, .5, .05), '#caa24a', [0, 2.5, .25], [-.25, 0, 0]], ...[1, -1].map(s => [con(.08, .3, 5), '#e6d9bd', [s * .42, 2.34, .06], [.2, 0, -s * .8]]), [cx(.26, .34, .1), '#d8d2c8', [0, 1.68, .33]], [cx(.2, 1.3, .06), '#caa24a', [.18, .85, .47], [-.12, 0, 0]], [cx(.2, 1.3, .06), '#caa24a', [-.18, .85, .47], [-.12, 0, 0]], [cx(1, 1.4, .08), '#5a2a6a', [0, .95, -.5], [.16, 0, 0]]], maoE: [[cil(.045, .05, 2.8, 6), '#caa24a', [0, -.4, .12]], [con(.13, .8, 4), '#3d2c4e', [0, 1.35, .12]], [ico(.12), new T.Color(1.5, .5, 2.2), [0, .95, .12]]] }));
CLERIGO.g.position.y += .3; barrar(CLERIGO.ob, 0); CLERIGO.alt = 3.9; // fica em cima do estrado, que já é o obstáculo
const POVO = [[-5.6, -7], [-5.2, -4.4], [-5.4, -1.8], [-7.4, 1.6], [-4.9, .9], [-2.8, -5.8]].map(([x, z], i) => Object.assign(npc('povo', ['Oleiro', 'Tecelã', 'Porteiro', 'Vizinha', 'Vizinho', 'Vizinha'][i], x, z, atan2(TRONO.x - x, TRONO.z - z), morador(VISUAL[i])), { i, d0: atan2(TRONO.x - x, TRONO.z - z) }));
const FALAS_P = [
  ['Quarenta vasos numa noite! A pena trabalha por mim.', 'Só não consigo parar. Olhe as minhas mãos. Elas não param.'],
  ['Pedi à pena para não sentir mais saudade da minha mãe. Ela atendeu na hora.', 'Agora não sinto mais nada. Nem dela, nem de ninguém.'],
  ['No começo ela fazia o que eu mandava. Agora ela pede, e eu faço.', 'Hoje ela pediu que eu não falasse com armeiro. Acho melhor você ir.'],
  ['Meu vizinho recebeu a dele primeiro. Eu não ia ficar para trás.'], ['O rei é tão calmo, não é? Dá vontade de não pensar em mais nada.'], ['Dizem que quem recusa a pena tem inveja do rei. Eu não quero que falem isso de mim.'],
];
const barraca = new T.Mesh(juntar([[con(2.1, 2.4, 4), '#6a3a5a', [-5, 1.2, -2.6], [0, PI / 4, 0]], [con(1.8, 2, 4), '#5a2a6a', [5, 1, -2.4], [0, .5, 0]], [cil(.06, .08, 3.6, 6), '#5d4331', [0, 1.8, -3.4]], [cx(1.1, .8, .05), '#7a2440', [.58, 3.1, -3.4]], [cx(.28, .28, .08), '#caa24a', [.58, 3.1, -3.36], [0, 0, PI / 4]], ...[0, 1, 2].map(i => [cil(.09, .09, 1, 5), '#5d4331', [0, .1, -1.2], [PI / 2, i * 1.05, 0, 'YXZ']]), [con(.25, .7, 5), new T.Color(3, 1, .2), [0, .4, -1.2]]]), MAT); barraca.position.set(ACAMPA.x, chao(ACAMPA.x, ACAMPA.z), ACAMPA.z); barraca.castShadow = true; cena.add(barraca);

/* ───────── 4 · efeitos ───────── */
const fxs = [], depois = [], letras = [];
const daqui = (t, f) => depois.push({ t, f });
const alfa = (g, f) => { const p = g.attributes.position, C = []; for (let i = 0; i < p.count; i++) C.push(1, 1, 1, clamp(f(p.getX(i), p.getY(i), p.getZ(i)), 0, 1)); g.setAttribute('color', new T.Float32BufferAttribute(C, 4)); return g; };
const anelGeo = alfa(new T.RingGeometry(.62, 1, 48, 3), (x, y) => ((hypot(x, y) - .62) / .38) ** 1.6).rotateX(-PI / 2), discoGeo = alfa(new T.CircleGeometry(1, 36), (x, y) => .35 + hypot(x, y) * .65).rotateX(-PI / 2), colunaGeo = alfa(new T.CylinderGeometry(1, 1, 1, 24, 4, true).translate(0, .5, 0), (x, y) => (1 - y) ** 1.5);
/* golpe: meia-lua que afina na cauda e brilha no fio */
const luaGeo = (d0, d1) => alfa(new T.RingGeometry(d0, d1, 30, 3, -PI / 2 - 1.35, 2.7), (x, y) => { const a = (atan2(x, -y) + 1.35) / 2.7, q = (hypot(x, y) - d0) / (d1 - d0); return a ** 1.7 * (.15 + .85 * q ** 1.5) * smooth(1, .93, a); }).rotateX(-PI / 2), arcoGeo = luaGeo(.3, 1), fioGeo = luaGeo(.86, 1.02);
const forma = l => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(l.flat(), 3)); return g; };
const furoGeo = alfa(forma([[-.05, 0, .2], [.22, 0, .62], [-.22, 0, .62], [-.22, 0, .62], [.22, 0, .62], [0, 0, 1.15]]), (x, y, z) => .1 + z), estrelaGeo = alfa(forma(Array.from({ length: 6 }, (_, i) => { const a = i / 6 * 2 * PI + .3, l = i % 2 ? .55 : 1; return [[cos(a) * l, sin(a) * l, 0], [cos(a + 1.4) * .13, sin(a + 1.4) * .13, 0], [cos(a - 1.4) * .13, sin(a - 1.4) * .13, 0]]; }).flat()), () => 1);
const luz = (c, o = .8, soma = 0) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, side: T.DoubleSide, depthWrite: false, vertexColors: true, blending: soma ? T.AdditiveBlending : T.NormalBlending });
const fx = (g, c, o, vida, f, soma) => { const m = new T.Mesh(g, luz(c, o, soma)); cena.add(m); const e = { m, o, t: 0, vida, f }; fxs.push(e); f(m, 0, e); return e; };
const anel = (x, z, a, b, c, v = .45) => fx(anelGeo, c, .9, v, (m, k) => { m.position.set(x, max(chao(x, z), x > 500 ? 0 : AGUA) + .25, z); m.scale.setScalar(lerp(a, b, 1 - (1 - k) ** 2)); m.material.opacity = .9 * (1 - k); });
const coluna = (x, z, r, c, v = 1) => { for (const [e, a, g] of [[1, .55, .5], [.5, .8, -1]]) fx(colunaGeo, c, a, v, (m, k) => { m.position.set(x, chao(x, z), z); const q = r * e * (1 - k * .6); m.scale.set(q, 13 * smooth(0, .15, k + .05), q); m.rotation.y = k * g * 3; m.material.opacity = a * (1 - k); }, 1); for (let i = 0; i < 14; i++) { const a = i * .45 * PI, d = r * (.6 + random() * .5); brilha(x + cos(a) * d, chao(x, z) + random(), z + sin(a) * d, c, .5, .6 + random() * .7, 0, 4 + random() * 5, 0, 0); } };
const aviso = (x, z, r, v) => { fx(anelGeo, '#ff4a2a', .9, v, m => { m.position.set(x, chao(x, z) + .3, z); m.scale.setScalar(r); }); fx(discoGeo, '#ff4a2a', .35, v, (m, k) => { m.position.set(x, chao(x, z) + .27, z); m.scale.setScalar(max(.01, r * k)); }); };
/* brilhos: pontos de luz macia, todos num desenho só. Dão o halo de lampiões, magias e da Ave sem filtro de tela */
const BMAX = 620, bP = new Float32Array(BMAX * 3), bC = new Float32Array(BMAX * 3), bT = new Float32Array(BMAX), bG = new T.BufferGeometry(), HALOS = []; let bN = 0;
for (const [n, a, t] of [['position', bP, 3], ['cor', bC, 3], ['tam', bT, 1]]) bG.setAttribute(n, new T.BufferAttribute(a, t).setUsage(T.DynamicDrawUsage));
const bM = new T.ShaderMaterial({ uniforms: { e: { value: 800 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute vec3 cor; attribute float tam; varying vec3 vC; uniform float e; void main() { vC = cor; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = tam * e / -p.z; }', fragmentShader: 'varying vec3 vC; void main() { float d = 1. - min(1., length(gl_PointCoord - .5) * 2.); gl_FragColor = vec4(vC * (d * d * .75 + smoothstep(.72, .95, d) * .5), 1.); }' });
const brilhos = new T.Points(bG, bM); brilhos.frustumCulled = false; brilhos.renderOrder = 5; cena.add(brilhos);
const ponto = (x, y, z, c, t, f = 1) => { if (bN >= BMAX) return; const i = bN++; bP[i * 3] = x; bP[i * 3 + 1] = y; bP[i * 3 + 2] = z; bC[i * 3] = c.r * f; bC[i * 3 + 1] = c.g * f; bC[i * 3 + 2] = c.b * f; bT[i] = t; };
const PMAX = 340, fagulhas = new T.InstancedMesh(new T.OctahedronGeometry(.1), new T.MeshBasicMaterial(), PMAX), pts = []; fagulhas.frustumCulled = false; fagulhas.count = 0; fagulhas.setColorAt(0, new T.Color()); cena.add(fagulhas);
const brilha = (x, y, z, c, tam = .5, t = .6, vx = 0, vy = 1, vz = 0, g = 11) => { if (pts.length < PMAX) pts.push({ x, y, z, vx, vy, vz, t, v0: t, c: cor(c), b: tam, g }); };
const solta = (x, y, z, c, n = 8, f = 5, sobe = 4) => { for (let i = 0; i < n && pts.length < PMAX; i++) { const a = random() * 6.3, v = random() * f, t = .4 + random() * .5; pts.push({ x, y, z, vx: cos(a) * v, vz: sin(a) * v, vy: random() * sobe + 1, t, v0: t, c: cor(c), b: i % 3 ? .35 + random() * .4 : 0, g: i % 3 ? 7 : 11 }); } };
/* ar de cada lugar: pólen nos campos, folhas no outono, poeira nas ruínas, brasas subindo no norte */
const AR = Array.from({ length: 70 }, () => [random() * 40, random(), random() * 40, .6 + random() * .8, random() * 6.3]), AR_C = ['#fff2b0', '#ff9a3a', '#ffe2a8', '#ff5a1e', '#ffd9e6'].map(cor), volta = (v, c) => ((v - c + 20) % 40 + 40) % 40 + c - 20;
const montarBrilhos = t => {
  bN = 0; bM.uniforms.e.value = render.domElement.height / (2 * Math.tan(camera.fov * PI / 360));
  for (const p of pts) if (p.b) ponto(p.x, p.y, p.z, p.c, p.b * 1.6 * min(1, p.t / p.v0 * 1.6), min(1, p.t * 4));
  for (const a of HALOS) if (abs(a.x - cam.x) < 45 && abs(a.z - cam.z) < 45) ponto(a.x, a.y, a.z, a.c, a.s * (1 + sin(t * 9 + a.x) * .03 + sin(t * 23 + a.z) * .02), a.f);
  for (const p of projs) ponto(p.m.position.x, p.m.position.y, p.m.position.z, p.cor ??= cor(p.c), p.m.scale.x * 3.6, .75);
  if (ave.visible) ponto(ave.position.x, ave.position.y, ave.position.z, AVE_C, 9, .4); if (penaG.visible) ponto(penaG.position.x, penaG.position.y, penaG.position.z, AVE_C, 4, .7);
  if (buf('pena')) ponto(h.x, h.y + 1.3, h.z, AVE_C, 6, .45);
  for (const e of ins) if (e.tiro && e.g.visible) ponto(e.x + cos(e.g.rotation.y) * -.5, e.g.position.y + 2.2, e.z + sin(e.g.rotation.y) * .5, LILAS, 1.6, .7);
  if (calmo) return; const b = h.fora ? null : bioma(cam.x, cam.z), k = !b ? 4 : b.n > .5 ? 3 : b.l > .5 ? 2 : b.o > .5 ? 1 : 0, y0 = cam.y;
  for (const [x, y, z, v, f] of AR) { const sobe = k === 3 ? t * v * .22 : k === 1 ? -t * v * .13 : t * v * .02, q = ((y + sobe) % 1 + 1) % 1; ponto(volta(x + t * v * (k === 1 ? 1.2 : .5) + sin(t * v + f) * .8, cam.x), y0 + q * 8, volta(z + sin(t * .7 * v + f) * 1.1, cam.z), AR_C[k], (k === 3 ? .34 : k === 1 ? .42 : .24) * v, sin(q * PI) * (k === 2 ? .35 : .8) * (.7 + sin(t * 2 * v + f) * .3)); }
};
const AVE_C = cor('#ff8a2a'), LILAS = cor('#c060ff');
const subirBrilhos = () => { bG.setDrawRange(0, bN); for (const n of ['position', 'cor', 'tam']) bG.attributes[n].needsUpdate = true; };
const texto = (e, t, c, g = 22) => letras.push({ x: e.x + (random() - .5) * .8, y: chao(e.x, e.z) + (e.alt || 2.4), z: e.z, t: 0, txt: String(t), c, g });
let tremor = 0, congela = 0;
const M4 = new T.Matrix4();
const moverFx = dt => {
  for (let i = fxs.length; i--;) { const e = fxs[i]; e.t += dt; const k = min(1, e.t / e.vida); e.f(e.m, k, e); if (k >= 1) { cena.remove(e.m); e.m.material.dispose(); fxs.splice(i, 1); } }
  for (let i = depois.length; i--;) if ((depois[i].t -= dt) <= 0) depois.splice(i, 1)[0].f();
  for (let i = letras.length; i--;) if ((letras[i].t += dt) > .9) letras.splice(i, 1);
  for (let i = pts.length; i--;) { const p = pts[i]; if ((p.t -= dt) <= 0) { pts.splice(i, 1); continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
  let nf = 0; for (const p of pts) if (!p.b) { const s = min(1, p.t * 3); fagulhas.setMatrixAt(nf, M4.makeScale(s, s, s).setPosition(p.x, p.y, p.z)); fagulhas.setColorAt(nf++, p.c); }
  fagulhas.count = nf; fagulhas.instanceMatrix.needsUpdate = true; fagulhas.instanceColor.needsUpdate = true;
};

/* ───────── 5 · herói ───────── */
const CHAVE = 'arma-do-coracao-1';
const PECAS = {
  espada: { n: 'Espada', de: 'Palavra', d: n => `+${n * 5} de ataque` }, elmo: { n: 'Elmo', de: 'Salvação', d: n => `Visão aberta: revela os Ocultos. +${n * 20} de vida`, onde: 'Presente de Bezalel' },
  couraca: { n: 'Couraça', de: 'Justiça', d: n => `+${n * 6} de defesa`, onde: 'Baú na Floresta dos Lobos' }, cinto: { n: 'Cinto', de: 'Verdade', d: n => `+${n * 15} de energia. Falsos mestres ferem ${n * 8}% menos`, onde: 'Baú nos campos, a sudoeste' },
  calcado: { n: 'Calçado', de: 'Evangelho da paz', d: n => `+${n * 4}% de velocidade`, onde: 'Baú nas Ruínas Ocultas' }, escudo: { n: 'Escudo', de: 'Fé', d: n => `Bloqueia ${8 + n * 4}% dos golpes e apaga ${n * 9}% do fogo`, onde: "Baú a caminho de Hell's Gate" },
};
const ESTILOS = {
  katana: { n: 'Katana', d: 'Golpes rápidos', vel: 1.55, dano: .85, alc: 2.7, arco: 0 }, cimitarra: { n: 'Cimitarra', d: 'Corta todos à frente', vel: 1.15, dano: 1.08, alc: 2.7, arco: 1 }, sabre: { n: 'Sabre', d: 'Mais alcance e dano', vel: 1.05, dano: 1.25, alc: 3.6, arco: 0 },
};
const novo = () => ({ x: 4, z: 7, nv: 1, xp: 0, moedas: 15, pao: 3, pontos: 0, rank: {}, vaga: [null, null, null], pecas: { espada: 1 }, estilo: 'katana', jardim: false, angular: false, agua: 3, tAgua: 0, rega: {}, ma: Array(9).fill(0), mac: Array(9).fill(0), viuJardim: false, quem: null, domx: 0, decor: {}, verso: null, suco: {}, falsa: false, preso: 0, ave: false, clamou: 0, corte: Array(9).fill(0), livres: [], q: 0, qe: 0, qn: 0, ov: [0, 0, 0], baus: [], ouvidos: [], vida: 1e9, en: 1e9, fim: false });
let S = novo(), h;
const zerar = () => { h = { x: S.x, z: S.z, r: .55, alt: 2.8, dir: 0, ph: 0, anda: 0, cd: {}, atk: 0, golpe: 0, alvo: null, ordem: null, bufs: {}, combate: 0, marca: 0, preso: 0 }; };
zerar();
const xpPara = n => floor(45 * n ** 1.4);
const buf = k => h.bufs[k]?.t > 0;
/* dom: já vem com a pessoa e cresce com a experiência e com o treino na escola */
const DOMX = [0, 250, 800, 1700, 3000], nivelDom = () => DOMX.filter(x => S.domx >= x).length, eh = k => S.quem === k;
const ganharDom = n => { const a = nivelDom(); S.domx += n; if (nivelDom() > a) { avisar(`Dom ${eh('elia') ? 'do discernimento' : eh('tariq') ? 'da cura' : 'da fé'}: nível ${nivelDom()}`, 1); acorde(587, 740, 880); } };
/* suco dos frutos, posto em cada peça na forja: um efeito pequeno que fica sempre ligado */
const SUCO = { amor: '+4% de ataque', alegria: '+4% de velocidade', paz: 'Inimigos te notam 8% mais tarde', paciencia: '4% menos dano recebido', benignidade: 'Recupera vida até na luta', bondade: '+12 de energia', fidelidade: '+4% de vida', mansidao: '+4% de chance de golpe forte', dominio: 'Frutos voltam 5% mais rápido' };
const sucos = k => { let n = 0; for (const p in S.suco) if (S.suco[p] === k && S.pecas[p]) n++; return n; };
const cicatriz = () => min(30, S.corte.reduce((a, b) => a + b, 0) * 2); // % da vida máxima perdida pelas podas
const vidaMax = () => Math.round((110 + S.nv * 22 + (S.pecas.elmo || 0) * 20) * (1 + sucos('fidelidade') * .04) * (1 - S.preso * .06) * (1 - cicatriz() / 100)), enMax = () => 80 + S.nv * 8 + (S.pecas.cinto || 0) * 15 + sucos('bondade') * 12;
const fe = () => eh('haru') && S.vida < vidaMax() / 2;
const ataque = () => (10 + S.nv * 3.5 + S.pecas.espada * 5) * (S.jardim ? 1.15 : 1) * (S.angular ? 1.3 : 1) * (1 + sucos('amor') * .04) * (fe() ? 1.1 + nivelDom() * .06 : 1) * (buf('palavra') ? h.bufs.palavra.v : 1) * (buf('mansidao') ? h.bufs.mansidao.v : 1) * (buf('pena') ? 1.6 : buf('falsa') ? 1.5 : 1) * (buf('marcas') ? .7 : 1);
const velocidade = () => 7.6 * (1 + (S.pecas.calcado || 0) * .04) * (1 + sucos('alegria') * .04) * (1 - S.ma[8] * .04) * (S.jardim && h.combate <= 0 ? 1.22 : 1) * (buf('alegria') ? h.bufs.alegria.v : 1) * (buf('pena') ? 1.25 : 1) * (buf('marcas') ? .7 : 1);
const vestir = () => { espada.geometry.dispose(); espada.geometry = laminaJ.geometry = laminas[S.estilo](S.jardim); elmo3d.visible = !!S.pecas.elmo; escudo3d.visible = !!S.pecas.escudo; couraca3d.visible = !!S.pecas.couraca; trajar(S.quem || 'haru'); };
let cerco = false; // verdadeiro durante a luta na praça
const seguro = p => p.x > 500 || !cerco && hypot(p.x, p.z) < 27;
const voando = e => e === h && buf('voo');
const fechado = (x, z, voa) => x > 500 ? hypot(x - JX, z) > RJ - .6 : abs(x) > 211 || abs(z) > 211 || !voa && chao(x, z) < AGUA - .75;
const mover = (e, dx, dz, passo) => {
  let x = e.x + dx * passo, z = e.z + dz * passo; const voa = voando(e);
  if (fechado(x, z, voa)) { if (!fechado(x, e.z, voa)) z = e.z; else if (!fechado(e.x, z, voa)) x = e.x; else return; }
  if (!voa) for (const o of grade.get(chave(x, z)) || []) { const ox = x - o.x, oz = z - o.z, d = hypot(ox, oz), R = o.r + e.r; if (d < R && d > 1e-4) { const tx = -oz / d, tz = ox / d, s = tx * dx + tz * dz >= 0 ? 1 : -1; x = o.x + ox / d * R + tx * s * passo * .6; z = o.z + oz / d * R + tz * s * passo * .6; } }
  if (!fechado(x, z, voa)) { e.x = x; e.z = z; }
};
const ganharXp = n => {
  n = Math.round(n * (1 - S.ma[7] * .08));
  S.xp += n; texto(h, `+${n} xp`, '#ee7f22', 18); ganharDom(Math.round(n * .6));
  while (S.xp >= xpPara(S.nv)) { S.xp -= xpPara(S.nv); S.nv++; S.pontos++; S.vida = vidaMax(); S.en = enMax(); anel(h.x, h.z, .5, 6, '#ffd27a', .8); coluna(h.x, h.z, 1.4, '#ffd27a', .9); acorde(392, 494, 587, 784); avisar(`Nível ${S.nv}${S.jardim ? ': um novo cuidado para o jardim (J)' : ''}`, 1); }
};
const curar = n => { const v = min(n * (1 - S.ma[5] * .1), vidaMax() - S.vida); if (v < 1) return; S.vida += v; texto(h, '+' + Math.round(v), '#7fe0a0'); };
const ferirHeroi = (n, de, fogo) => {
  if (h.morto || buf('dash')) return;
  n *= 1.3;
  if (eh('elia') && random() < .04 + nivelDom() * .04) { texto(h, 'Esquiva!', '#bff0e6', 20); return; }
  if (S.pecas.escudo && random() < (8 + S.pecas.escudo * 4) / 100) { texto(h, 'Escudo!', '#cfe0ff', 20); bip(700, .08, 'square', .03); return; }
  n *= 100 / (100 + (S.pecas.couraca || 0) * 6 + S.nv * 2); if (buf('paciencia')) n *= h.bufs.paciencia.v; if (buf('pena')) n *= .5; if (buf('graca')) n *= lerp(.55, 1, S.vida / vidaMax()); h.lutou = true;
  n *= 1 - sucos('paciencia') * .04; if (fe()) n *= 1 - nivelDom() * .04; if (fogo) n *= 1 - (S.pecas.escudo || 0) * .09; if (de?.tipo === 'falso') n *= 1 - (S.pecas.cinto || 0) * .08;
  if (buf('refugio')) { const a = min(n, h.bufs.refugio.v); n -= a; h.bufs.refugio.v -= a; if (h.bufs.refugio.v < 1) delete h.bufs.refugio; if (n < 1) return texto(h, 'Refúgio', '#cfe0ff', 20); }
  n = max(1, Math.round(n)); S.vida -= n; h.combate = 4; h.volta = 0; texto(h, n, '#ff6a6a', 24); tremor = min(.5, tremor + n / 120); bip(130, .12, 'sawtooth', .05, 70);
  if (toque && !h.ordem && de && !de.morto) h.ordem = { t: 'atacar', e: de };
  if (S.vida <= 0) {
    S.vida = 0; h.morto = 4; h.ordem = null; h.bufs = {}; const p = floor(S.moedas * .1); S.moedas -= p; avisar('Você caiu. Joshua veio te buscar.', 1); bip(200, .8, 'sine', .08, 50);
  }
};
const alvos = (x, z, r) => ins.filter(e => !e.morto && hypot(e.x - x, e.z - z) < r + e.r);
const estocar = () => {
  const E = ESTILOS[S.estilo], a = h.alvo && !h.alvo.morto ? h.alvo : null, crit = random() < .12 + sucos('mansidao') * .04, d = ataque() * E.dano * (crit ? 1.8 : 1) * (.92 + random() * .16);
  let l = ins.filter(e => !e.morto && visivel(e) && dist(e, h) < E.alc + e.r + (e === a ? 1.2 : .6) && cos(atan2(e.x - h.x, e.z - h.z) - h.dir) > (E.arco ? .25 : .6)); if (!E.arco) l = l.includes(a) ? [a] : l.sort((x, y) => dist(x, h) - dist(y, h)).slice(0, 1);
  for (const e of l) ferir(e, d, crit); if (eh('tariq') && l.length) S.vida = min(vidaMax(), S.vida + vidaMax() * (.006 + nivelDom() * .002));
  const c = S.jardim ? '#ff7a1e' : '#cfe6ff', dir = h.dir, lado = h.lado = -(h.lado || 1), y = chao(h.x, h.z) + 1.15, tam = E.alc + .5; if (l.length && !calmo) congela = crit ? .085 : .045; if (crit) tremor = max(tremor, .22);
  const corta = S.estilo !== 'sabre'; if (corta) for (const [g, k2, o] of [[arcoGeo, c, .85], [fioGeo, '#fff8e6', 1]]) fx(g, k2, o, .24, (m, k) => { const q = 1 - (1 - k) ** 3; m.position.set(h.x, y, h.z); m.rotation.set(0, dir + lado * lerp(-1.1, .75, q), lado * .12, 'YXZ'); m.scale.set(tam * lado * (.9 + q * .12), 1, tam * (.9 + q * .12)); m.material.opacity = o * (1 - k * k); }, S.jardim ? 1 : 0);
  else for (const [w, k2, o] of [[1.5, c, .8], [.6, '#fff8e6', 1]]) fx(furoGeo, k2, o, .2, (m, k) => { m.position.set(h.x + sin(dir) * k * .8, y, h.z + cos(dir) * k * .8); m.rotation.y = dir; m.scale.set(w * (1 - k), 1, (tam + .9) * (.6 + k * .5)); m.material.opacity = o * (1 - k); }, S.jardim ? 1 : 0);
  if (S.jardim) for (let i = 0; i < 7; i++) { const a = dir + (i / 6 - .5) * (corta ? 2 : .5), q = tam * (corta ? .85 : .5 + random() * .6); brilha(h.x + sin(a) * q, y, h.z + cos(a) * q, '#ff9a3a', .5, .3 + random() * .25, sin(a) * 2, 1 + random() * 2, cos(a) * 2, 3); }
  bip(420, .07, 'triangle', .035, 190);
};

/* clique: o golpe sai na direção do mouse; se há um inimigo escolhido (h.mira), sai na direção dele */
const atacar = () => {
  if (h.morto || h.golpe > 0 || h.atk > 0 || buf('dash')) return; const E = ESTILOS[S.estilo]; h.ordem = null; h.volta = 0;
  if (h.mira && (h.mira.morto || !visivel(h.mira) || dist(h.mira, h) > 16)) h.mira = null;
  let dir = rato.ok ? atan2(rato.cx - h.x, rato.cz - h.z) : h.dir, a = h.mira; const ang = e => abs(atan2(sin(atan2(e.x - h.x, e.z - h.z) - dir), cos(atan2(e.x - h.x, e.z - h.z) - dir)));
  if (!a) a = ins.filter(e => !e.morto && visivel(e) && dist(e, h) < E.alc + e.r + 1.8 && ang(e) < .55).sort((x, y) => ang(x) - ang(y))[0] || null;
  if (a) dir = atan2(a.x - h.x, a.z - h.z); h.alvo = a; h.dir = dir; h.golpe = .001; h.atk = .75 / E.vel; h.combate = max(h.combate, 1.5); h.avanca = a ? clamp(dist(a, h) - a.r - E.alc * .75, 0, 1.8) : .3;
};
const esquivar = () => {
  if (h.morto || h.cd.esquiva > 0 || buf('dash')) return; h.cd.esquiva = 1.3; const [x, z] = clique && rato.ok ? [rato.cx - h.x, rato.cz - h.z] : rumo(), l = hypot(x, z); h.bufs.dash = { t: .2, v: 27, dx: l ? x / l : sin(h.dir), dz: l ? z / l : cos(h.dir) }; h.golpe = 0; h.ordem = null; h.volta = 0; bip(260, .15, 'triangle', .04, 520);
};
const tecla = {}, rumo = () => [(tecla.d || 0) - (tecla.a || 0), (tecla.s || 0) - (tecla.w || 0)];
let toque = false; // no celular, o toque continua levando o herói até o lugar
/* jogabilidade: W A S D, ou por clique, como na v1. A escolha vale para qualquer jogo salvo */
const CHAVE_MODO = 'arma-do-coracao-modo'; let clique = (() => { try { return localStorage.getItem(CHAVE_MODO) === 'clique'; } catch (e) { return false; } })(); toque = clique;
const frutosT = () => clique ? 'QWE' : 'QER', versoT = () => clique ? 'a tecla 2' : 'o clique direito', escuraT = () => clique ? '3' : '2';
const AJUDA = () => clique ? [['Clique', 'andar, atacar, falar'], ['Q W E', 'frutos do jardim'], ['2', 'declarar versículo'], ['Espaço', 'esquivar'], ['C', 'clamar por ajuda'], ['1', 'comer pão']] : [['W A S D', 'andar'], ['Clique', 'atacar'], ['Clique direito', 'declarar versículo'], ['Espaço', 'esquivar'], ['Q E R', 'frutos do jardim'], ['F', 'falar, abrir, pegar'], ['C', 'clamar por ajuda'], ['1', 'comer pão']];
const mostrarModo = () => {
  $('.teclas').innerHTML = [...AJUDA(), ['J', 'jardim'], ['M', 'mapa'], ['B', 'voltar a Sião'], ['Tab', 'menu (Q e E trocam a aba)']].map(([k, n]) => `<li>${(/^\w( \w)+$/.test(k) ? k.split(' ') : [k]).map(x => `<kbd>${x}</kbd>`).join(' ')} ${n}</li>`).join('');
  $('#modo').textContent = `Jogabilidade: ${clique ? 'por clique' : 'W A S D'}`; golpes.querySelectorAll('kbd').forEach((k, i) => k.textContent = [...frutosT(), 'C', '1', clique ? '2' : 'Dir', escuraT()][i]);
};
const mudarModo = () => { clique = toque = !clique; h.mira = h.ordem = null; soltarTudo(); try { localStorage.setItem(CHAVE_MODO, clique ? 'clique' : 'wasd'); } catch (e) { /* navegador sem armazenamento */ } mostrarModo(); atualizarHud(); };

/* ───────── 6 · frutos ───────── */
const projs = [];
const bolaGeo = juntar([[con(.4, 1.6, 6), '#ffffff', [0, 0, -.4], [-PI / 2, 0, 0]], [ico(.45, 1), '#ffffff', [0, 0, .3]]]);
const lancar = (x, z, dx, dz, v, vida, r, c, bate, y = 1.2) => { const m = new T.Mesh(bolaGeo, luz(c, .95)); m.rotation.y = atan2(dx, dz); m.scale.setScalar(r); cena.add(m); projs.push({ x, z, dx, dz, v, t: vida, r, m, y, bate, c, vistos: new Set() }); };
const F = {
  amor: { n: 'Amor', p: 'projeção de energia', c: '#d63f4c', en: 16, cd: () => 3.5, d: r => `Lança uma onda que atravessa os inimigos. Dano ${dn(1.1 + r * .3)}.${r > 2 ? ` Depois, você voa por ${(r * .6).toFixed(1).replace('.', ',')} s.` : ''}`, u: r => { if (r > 2) { h.bufs.voo = { t: r * .6 }; anel(h.x, h.z, .4, 4.5, '#ffe3ea', .6); for (let i = 0; i < 22; i++) { const q = i / 22 * 6.3; brilha(h.x + cos(q) * .6, h.y + 1.2, h.z + sin(q) * .6, i % 3 ? '#fff4f6' : '#ff9ab0', .4, .7 + random() * .5, cos(q) * 4, 1 + random() * 3, sin(q) * 4, 3); } } const a = mira(), d = ataque() * (1.1 + r * .3); lancar(h.x, h.z, a.dx, a.dz, 25, .75, 1.5, '#ff6f7c', e => ferir(e, d)); bip(520, .25, 'sawtooth', .035, 160); } },
  alegria: { n: 'Alegria', p: 'velocidade', c: '#ee7f22', en: 18, cd: r => 9 - r * .7, d: r => `Avança num salto e corre ${20 + r * 8}% mais por 4 s.`, u: r => { const a = mira(); h.bufs.dash = { t: .22, dx: a.dx, dz: a.dz }; h.bufs.alegria = { t: 4, v: 1.2 + r * .08 }; h.ordem = null; bip(300, .2, 'triangle', .05, 900); } },
  paz: { n: 'Paz', p: 'visão aberta', c: '#8fc4e8', en: 25, cd: r => 18 - r, d: r => `Revela os Ocultos e acalma quem está perto por ${(2 + r * .5).toFixed(1)} s.`, u: r => { revelar = 10; for (const e of alvos(h.x, h.z, 10)) e.calmo = (2 + r * .5) * (e.chefe ? .4 : 1); anel(h.x, h.z, 1, 10, '#bfe4ff', .7); acorde(523, 659); } },
  paciencia: { n: 'Paciência', p: 'vigor', c: '#8a6242', en: 25, cd: r => 16 - r, d: r => `Por 6 s recebe ${25 + r * 8}% menos dano e recupera energia.`, u: r => { h.bufs.paciencia = { t: 6, v: .75 - r * .08 }; anel(h.x, h.z, 3, 1, '#d9b98a', .5); bip(180, .4, 'triangle', .07, 260); } },
  benignidade: { n: 'Benignidade', p: 'cura', c: '#5fae5a', en: 30, cd: r => 14 - r, d: r => `Recupera ${18 + r * 7}% da vida.`, u: r => { curar(vidaMax() * (.18 + r * .07)); coluna(h.x, h.z, 1.2, '#9be8a0', .8); acorde(440, 554, 659); } },
  bondade: { n: 'Bondade', p: 'manipulação de energia', c: '#3f66c4', en: 12, cd: r => 9 - r * .5, d: r => `Absorve a energia de quem está em volta (dano ${dn(.8 + r * .2)}) e devolve a você.`, u: r => { const l = alvos(h.x, h.z, 5.5); for (const e of l) { ferir(e, ataque() * (.8 + r * .2)); S.en = min(enMax(), S.en + 7 + r); solta(e.x, chao(e.x, e.z) + 1, e.z, '#7ea0ff', 5); } anel(h.x, h.z, 5.5, .6, '#7ea0ff', .45); bip(700, .3, 'sine', .06, 180); } },
  fidelidade: { n: 'Fidelidade', p: 'companheiro', c: '#2fa39a', en: 28, cd: r => 30 - r * 2, d: r => `Um cordeiro caminha com você por ${(6 + r * 1.2).toFixed(1).replace('.', ',')} s: cura ${(1.2 + r * .4).toFixed(1).replace('.', ',')}% da vida por segundo e acalma quem chega perto.`, u: r => { h.bufs.fidelidade = { t: 6 + r * 1.2, v: .012 + r * .004, r }; cordeiro.x = h.x + cos(h.dir) * 1.6; cordeiro.z = h.z - sin(h.dir) * 1.6; for (const e of ins) e.viuCordeiro = false; coluna(cordeiro.x, cordeiro.z, 1, '#fff4d0', 1); acorde(523, 659, 784); } },
  mansidao: { n: 'Mansidão', p: 'força extra', c: '#7a4a9c', en: 25, cd: r => 17 - r, d: r => `Por 7 s seus ataques ficam ${25 + r * 12}% mais fortes.`, u: r => { h.bufs.mansidao = { t: 7, v: 1.25 + r * .12 }; anel(h.x, h.z, .5, 3, '#c79aea', .5); bip(150, .4, 'sawtooth', .05, 320); } },
  dominio: { n: 'Domínio próprio', p: 'conhecimento', c: '#d9b62e', en: 10, cd: r => 38 - r * 4, d: r => `Lembra de todos os golpes: zera a espera dos outros poderes e recupera ${20 + r * 8} de energia.`, u: r => { for (const k in h.cd) if (k !== 'dominio' && !['pao', 'verso', 'clamar', 'ave', 'falsa', 'esquiva'].includes(k)) h.cd[k] = 0; S.en = min(enMax(), S.en + 20 + r * 8); anel(h.x, h.z, .5, 2.5, '#ffe27a', .5); acorde(659, 784, 988); } },
};
const cordeiro = { x: 0, z: 0, r: .4, dir: 0, ph: 0, g: ovelha() }; cordeiro.g.scale.setScalar(.8); cordeiro.g.visible = false; cena.add(cordeiro.g);
const moverCordeiro = (dt, t) => {
  const o = cordeiro, b = h.bufs.fidelidade; o.g.visible = buf('fidelidade'); if (!o.g.visible) return;
  const d = dist(o, h), v = d > 2 ? min(13, d * 3) : 0; if (d > 25) { o.x = h.x + 1.5; o.z = h.z; }
  if (v) { o.dir = girar(o.dir, atan2(h.x - o.x, h.z - o.z), dt * 9); mover(o, sin(o.dir), cos(o.dir), v * dt); o.ph += dt * 13; }
  if ((b.pulso = (b.pulso || 0) - dt) <= 0) { b.pulso = 1; curar(vidaMax() * b.v); anel(o.x, o.z, .4, 3.5, '#fff0b8', .7); }
  if (!h.fora) for (const e of ins) if (!e.morto && !e.chefe && !e.viuCordeiro && dist(e, o) < 5) { e.viuCordeiro = true; e.calmo = 1.6 + b.r * .3; e.porCordeiro = true; }
  if (random() < dt * 9) solta(o.x, chao(o.x, o.z) + .8, o.z, '#fff0b8', 1, 1, 1.5);
  o.g.position.set(o.x, chao(o.x, o.z) + (v ? abs(sin(o.ph)) * .15 : 0), o.z); o.g.rotation.y = o.dir; animar(o.g, o.ph, v ? 1 : 0, 0, t);
};
/* técnica rasa: o versículo decorado. A pessoa declara, a lâmina responde, e quanto mais usa, mais firme fica */
const VERSOS = {
  palavra: { ref: 'Hebreus 4:12', t: 'A palavra de Deus é viva e eficaz', falta: 'viva', op: ['antiga', 'viva', 'pesada'], n: 'Ataque', q: 0, cor: '#e9b04a', d: n => `Por ${6 + n} s, ataques ${20 + n * 10}% mais fortes.`, u: n => { h.bufs.palavra = { t: 6 + n, v: 1.2 + n * .1 }; anel(h.x, h.z, .5, 3, '#ffd27a', .5); } },
  cura: { ref: 'Salmos 23:3', t: 'Refrigera a minha alma', falta: 'alma', op: ['casa', 'sede', 'alma'], n: 'Cura', q: 1, onde: 'Depois de achar as ovelhas', cor: '#5fae5a', d: n => `Recupera ${10 + n * 5}% da vida.`, u: n => { curar(vidaMax() * (.1 + n * .05)); coluna(h.x, h.z, 1, '#9be8a0', .7); } },
  refugio: { ref: 'Salmos 46:1', t: 'Deus é o nosso refúgio e fortaleza', falta: 'refúgio', op: ['refúgio', 'caminho', 'descanso'], n: 'Defesa', q: 2, onde: 'Depois do batismo', cor: '#7fb4e8', d: n => `Por 8 s, segura até ${15 + n * 8}% da sua vida em dano.`, u: n => { h.bufs.refugio = { t: 8, v: vidaMax() * (.15 + n * .08) }; anel(h.x, h.z, 3, 1, '#cfe0ff', .6); } },
};
const nivelVerso = k => 1 + (S.decor[k] >= 10) + (S.decor[k] >= 30);
const declarar = () => {
  if (h.morto || h.cd.verso > 0) return; const k = S.verso; if (!k) return avisar('Decore um versículo primeiro (V)');
  if (k === 'cura' && S.vida >= vidaMax()) return avisar('Você já está com a vida cheia');
  const v = VERSOS[k], a = nivelVerso(k); h.cd.verso = 16; (h.max ??= {}).verso = 16; if (k === 'cura' || h.lutou) S.decor[k]++; v.u(a); avisar(`“${v.t}.”`); acorde(494, 659); if (nivelVerso(k) > a) avisar(`${v.ref} ficou mais firme em você`, 1);
};
const dn = k => Math.round(ataque() * k);
let revelar = 0; const rato = { x: 0, y: 0, cx: 0, cz: 0, ok: false };
const mira = () => {
  let x, z; if (h.mira && !h.mira.morto && dist(h.mira, h) < 16) { x = h.mira.x - h.x; z = h.mira.z - h.z; } else if (rato.ok) { x = rato.cx - h.x; z = rato.cz - h.z; } else { const e = h.alvo && !h.alvo.morto ? h.alvo : ins.filter(e => !e.morto && visivel(e) && dist(e, h) < 15).sort((a, b) => dist(a, h) - dist(b, h))[0]; x = e ? e.x - h.x : sin(h.dir); z = e ? e.z - h.z : cos(h.dir); }
  const d = hypot(x, z) || 1; h.dir = atan2(x, z); return { dx: x / d, dz: z / d };
};
const usarFruto = i => {
  if (h.morto) return; const k = S.vaga[i];
  if (!S.jardim) return avisar('Seu jardim ainda está fechado'); if (!k) return avisar('Plante um fruto e ponha nesta tecla (J)');
  if (h.cd[k] > 0) return; if (S.en < custo(k)) return avisar('Energia insuficiente');
  S.en -= custo(k); h.cd[k] = F[k].cd(S.rank[k]) * (1 - sucos('dominio') * .05) * (1 + S.ma[3] * .08); (h.max ??= {})[k] = h.cd[k]; h.combate = max(h.combate, 2); h.volta = 0; F[k].u(S.rank[k]);
};
/* a Ave de Fogo age quando quer (João 3:8, 1 Coríntios 12:11): vem sem ser chamada, ou responde do jeito dela a quem clama.
   O jogador não controla a pena: só a recebe, indo até ela, ou a deixa passar */
let penaChao = null;
const penaG = new T.Mesh(juntar([[con(.28, 1.5, 4), '#ff8a2a', [0, .35, 0], [0, 0, 0], [1, 1, .25]], [con(.28, .8, 4), '#ffd27a', [0, -.75, 0], [PI, 0, 0], [1, 1, .25]], [cil(.03, .04, 2.6, 4), '#fff4d0', [0, -.25, 0]]]), new T.MeshBasicMaterial({ vertexColors: true })); penaG.visible = false; cena.add(penaG);
const receberPena = () => {
  h.bufs.pena = { t: 12 }; h.bufs.marcas = h.bufs.falsa = null; libertar(9); curar(vidaMax() * .3); S.en = enMax(); coluna(h.x, h.z, 2.4, '#ff8a2a', 1.2); anel(h.x, h.z, .5, 9, '#ff8a2a', .7); solta(h.x, h.y + 1, h.z, '#ffb04a', 40, 9, 9); for (const e of alvos(h.x, h.z, 8)) ferir(e, ataque() * 1.5); tremor = .5; acorde(262, 392, 523, 784);
};
const cativoPerto = () => !h.fora && presos().find(c => dist(c, h) < 11), noChefe = () => [chefe, falsaAve].some(c => c.bravo && !c.morto && dist(c, h) < 30);
const descer = pediu => {
  S.clamou = 0; h.cd.ave = 80; voo = 6; const c = cativoPerto();
  if (c) { avisar(pediu ? 'A Ave ouviu, e desce sobre quem está preso' : 'A Ave desce sobre quem está preso', 1); return daqui(1.3, () => libertar(12)); }
  avisar(pediu ? 'A Ave ouviu. Vá até a pena, se quiser recebê-la' : 'A Ave desceu sem você pedir. Vá até a pena, se quiser', 1);
  daqui(.9, () => { const [x, z] = h.fora ? [JX + 3.6, 0] : vago(h.x + sin(h.dir) * 3, h.z + cos(h.dir) * 3); penaChao = { x, z, t: 10 }; coluna(x, z, 1.2, '#ffb04a', 1.4); });
};
const clamar = () => {
  if (h.morto || h.cd.clamar > 0) return; h.cd.clamar = 30; (h.max ??= {}).clamar = 30; S.clamou++; avisar('Você clama por ajuda…'); anel(h.x, h.z, .4, 5, '#ffe9b0', 1.2); bip(330, .9, 'sine', .05, 495); daqui(1.4, responder);
};
const responder = () => {
  if (h.morto) return; const f = S.vida / vidaMax(), preso = S.falsa || S.preso > 0, aperto = cativoPerto() || preso ? .5 : f < .35 ? .4 : noChefe() ? .3 : h.lutou ? .1 : .03;
  if (S.ave && !(h.cd.ave > 0) && !penaChao && random() < aperto + (aperto > .2 ? min(.4, (S.clamou - 1) * .15) : 0)) return descer(1); // quem persevera é ouvido (Lucas 18:1-8)
  if (f < .6 && random() < .55) { h.bufs.marcas = null; curar(vidaMax() * .35); coluna(h.x, h.z, 1.4, '#ffe9b0', 1.2); acorde(440, 554, 659); return avisar('Um calor te cobre, e as forças voltam'); }
  if (h.combate <= 0 && !h.fora && random() < .65) { const l = [...(S.ave ? presos() : []), ...BAUS.filter(b => !S.baus.includes(b.i))].sort((a, b) => dist(a, h) - dist(b, h))[0]; if (l) { h.guia = { x: l.x, z: l.z, t: 25 }; acorde(523, 784); return avisar('O vento sopra numa direção. Siga o brilho dourado'); } }
  h.bufs.graca = { t: 12 }; anel(h.x, h.z, 3, .6, '#fff4d0', .8); acorde(392, 494, 587); avisar('“A minha graça te basta.” 2 Coríntios 12:9');
};
const passoAve = dt => {
  if (h.guia) { const g = h.guia; if ((g.t -= dt) <= 0 || dist(g, h) < 5 || h.fora) h.guia = null; else if (random() < dt * 22) { const d = dist(g, h), k = 1.5 + random() * 7, x = h.x + (g.x - h.x) / d * k, z = h.z + (g.z - h.z) / d * k; solta(x, chao(x, z) + .8, z, '#ffd76a', 1, .6, 1.5); } }
  if (penaChao) {
    const p = penaChao; p.t -= dt; penaG.visible = true; penaG.position.set(p.x, chao(p.x, p.z) + 1.7 + sin(p.t * 3) * .2, p.z); penaG.rotation.y += dt * 2; if (random() < dt * 14) solta(p.x, chao(p.x, p.z) + 1.4, p.z, '#ffb04a', 1, 1, 2);
    if (dist(p, h) < 1.6 && !h.morto) { penaChao = null; receberPena(); } else if (p.t <= 0) { penaChao = null; avisar('A pena se recolheu. A Ave respeita a sua escolha.'); }
  } else penaG.visible = false;
  if (!S.ave || h.morto || h.fora || penaChao || h.cd.ave > 0) return;
  const taxa = S.falsa || S.preso ? .01 : cativoPerto() ? .015 : h.lutou && S.vida < vidaMax() * .3 ? .07 : noChefe() ? .012 : h.lutou ? .002 : .0005; if (random() < taxa * dt) descer(0);
};
/* pena falsa: poder rápido, sem jardim, que prende um pouco mais a cada uso */
const usarFalsa = () => {
  if (h.morto || !S.falsa || h.cd.falsa > 0) return; h.cd.falsa = 25; (h.max ??= {}).falsa = 25; h.bufs.falsa = { t: 10 }; S.en = enMax(); S.preso = min(5, S.preso + 1); S.vida = min(S.vida, vidaMax()); atitude(3);
  anel(h.x, h.z, 6, .5, '#8a4ac0', .7); solta(h.x, h.y + 1, h.z, '#8a4ac0', 26, 6, 6); bip(90, .8, 'sawtooth', .06, 180); avisar(`Poder, e mais uma corrente: ${S.preso} de 5. Sua vida máxima diminuiu.`);
};
const libertar = raio => {
  let n = 0; if ((S.falsa || S.preso) && buf('pena')) { S.falsa = false; S.preso = 0; n++; avisar('A pena verdadeira queimou as correntes. Você está livre.', 1); }
  if (!h.fora) for (const c of presos()) if (dist(c, h) < raio) { S.livres.push(c.i); n++; soltar(c); coluna(c.x, c.z, 1.6, '#ffd27a', 1.6); solta(c.x, chao(c.x, c.z) + 1, c.z, '#3d2c4e', 24, 7, 7); S.moedas += 30; ganharXp(80); avisar('As amarras caíram. Alguém volta livre para Sião', 1); }
  if (n) salvar(); return n;
};
/* livre: as amarras caem, a pena escura some, e a pessoa volta andando para Sião */
const soltar = c => { c.nome = c.livreN; c.cai = .9; c.indo = 1.3; c.trava = 0; c.g.pn.visible = false; barrar(c.ob, 0); acorde(440, 554, 659); };
const emCasa = c => { [c.x, c.z] = c.casa; c.indo = 0; c.g.am.visible = c.g.pn.visible = false; c.nome = c.livreN; c.g.rotation.y = atan2(-c.x, 4 - c.z); barrar(c.ob, 0); animar(c.g, 0, 0, 0, 0); c.g.position.set(c.x, chao(c.x, c.z), c.z); };
const arrumarCativos = () => { for (const c of CATIVOS) { c.cai = 0; c.g.am.position.y = 0; c.g.am.scale.setScalar(1); if (S.livres.includes(c.i)) { emCasa(c); continue; } c.x = c.ox; c.z = c.oz; c.indo = 0; c.nome = 'Cativo'; c.g.am.visible = c.g.pn.visible = true; c.g.position.set(c.x, chao(c.x, c.z), c.z); } };
const moverLivres = (dt, t) => { for (const c of CATIVOS) {
  if (c.cai > 0) { c.cai -= dt; const k = 1 - max(0, c.cai) / .9; c.g.am.position.y = -k * k * 1.05; c.g.am.scale.set(1 + k * .9, 1 - k * .7, 1 + k * .9); if (c.cai <= 0) { c.g.am.visible = false; solta(c.x, chao(c.x, c.z) + .2, c.z, '#57436b', 14, 4, 3); } }
  if (!c.indo) continue; if (c.indo > 1) { c.indo = max(1, c.indo - dt * .25); c.g.bE.rotation.x = c.g.bD.rotation.x = -2.5; continue; } // primeiro ergue os braços, depois anda
  const [X, Z] = c.casa, d = hypot(X - c.x, Z - c.z); if (d < .6 || dist(c, h) > 60) { emCasa(c); continue; }
  const a = atan2(X - c.x, Z - c.z), x = c.x, z = c.z, v = min(6.2, 1.5 + d * 2) * dt; c.trava > 1 ? (c.x += sin(a) * v, c.z += cos(a) * v, c.trava -= dt * .5) : mover(c, sin(a), cos(a), v); if (hypot(c.x - x, c.z - z) < v * .35) c.trava += dt * 2;
  c.dir = girar(c.dir, atan2(c.x - x, c.z - z), dt * 8); c.ph += dt * 9; c.g.position.set(c.x, chao(c.x, c.z), c.z); c.g.rotation.y = c.dir; animar(c.g, c.ph, 1, 0, t); if (random() < dt * 5) brilha(c.x, c.g.position.y + .3, c.z, '#ffd27a', .35, .7, 0, .8, 0, 0);
} };
const comer = () => { if (h.morto || h.cd.pao > 0) return; if (!S.pao) return avisar('Acabou o pão. Marta vende em Sião.'); if (S.vida >= vidaMax()) return avisar('Você já está com a vida cheia'); if (S.vida > vidaMax() * .8) atitude(4); S.pao--; h.cd.pao = 5; (h.max ??= {}).pao = 5; curar((45 + vidaMax() * .25) * (1 - S.ma[4] * .2)); bip(330, .15, 'triangle', .05, 440); };
const voltarCapital = () => { if (h.morto || h.volta) return; if (h.fora) return sairJardim(); if (h.lutou && h.combate > 0) atitude(2); if (seguro(h)) return avisar('Você já está em Sião'); h.ordem = null; h.volta = 3; avisar('Voltando a Sião… fique parado'); anel(h.x, h.z, 3, .4, '#8fc4e8', 3); };

/* ───────── 7 · inimigos ───────── */
const TIPOS = {
  sombra: { n: 'Sombra', nv: 1, vida: 44, atk: 7, xp: 18, m: [2, 5], vel: 4, alc: 1.5, cd: 1.5, ini: .4, visao: 9, r: .7, alt: 1.9, g: sombra },
  lobo: { n: 'Lobo devorador', nv: 3, vida: 95, atk: 14, xp: 36, m: [4, 8], vel: 6.6, alc: 1.8, cd: 1.3, ini: .3, visao: 12, r: .7, alt: 2.2, g: lobo },
  oculto: { n: 'Oculto', nv: 5, vida: 165, atk: 22, xp: 62, m: [7, 13], vel: 5.2, alc: 2.2, cd: 1.5, ini: .45, visao: 11, r: .6, alt: 2.9, oculto: 1, g: () => gente({ pele: '#2b2530', roupa: '#4b4656', manga: '#6d6a78', calca: '#2b2530', escala: 1.1, corpo: [...T_VISOR, [cx(.7, 1, .08), '#332b3d', [0, 1, -.42], [.15, 0, 0]]], maoD: [[cx(.06, 1.5, .16), '#9aa0ad', [0, -.7, .85], [PI / 2, 0, 0]]] }) },
  falso: { n: 'Falso mestre', nv: 5, vida: 115, atk: 18, xp: 58, m: [7, 13], vel: 4.4, alc: 11, cd: 2.1, ini: .55, visao: 14, r: .6, alt: 2.9, tiro: '#b05adf', g: () => gente({ pele: '#c9b29a', roupa: '#6a3a86', gola: '#d9b62e', manto: 1, corpo: [[con(.5, .9, 7), '#532c6b', [0, 2.35, -.05], [-.15, 0, 0]]], maoD: [[cil(.05, .05, 2, 5), '#3b2c28', [0, -.5, .1]], [ico(.2), new T.Color(2, .6, 3), [0, .6, .1]]] }) },
  sentinela: { n: 'Sentinela do Portão', nv: 7, vida: 360, atk: 38, xp: 130, m: [14, 24], vel: 3.5, alc: 2.6, cd: 2.2, ini: .65, visao: 12, r: 1.2, alt: 4, g: () => golem(1) },
  guardiao: { n: "Guardião de Hell's Gate", nv: 9, vida: 2600, atk: 48, xp: 900, m: [150, 200], vel: 3.7, alc: 4.4, cd: 2, ini: .6, visao: 19, r: 2.2, alt: 8.6, chefe: 1, g: () => golem(2.1) },
  guarda: { n: 'Guarda da coroa', nv: 9, vida: 330, atk: 30, xp: 120, m: [14, 24], vel: 4.8, alc: 2.4, cd: 1.6, ini: .5, visao: 13, r: .6, alt: 3.1, g: () => gente({ pele: '#2b2530', roupa: '#7a2440', manga: '#8d8a98', calca: '#3a2a3a', gola: '#caa24a', cinto: '#caa24a', escala: 1.15, corpo: [[cil(.42, .44, .62, 8), '#8d8a98', [0, 1.95, 0]], [cx(.5, .1, .1), '#16141a', [0, 2, .4]], [con(.12, .5, 5), '#caa24a', [0, 2.48, 0]], [cx(.72, 1, .08), '#5a2a6a', [0, 1, -.42], [.15, 0, 0]]], maoD: [[cil(.04, .04, 2.3, 5), '#5d4331', [0, -.66, .5], [PI / 2, 0, 0]], [con(.11, .42, 4), '#dfe5ea', [0, -.66, 1.8], [PI / 2, 0, 0]]] }) },
  falsaave: { n: 'Falsa Ave', nv: 11, vida: 4000, atk: 46, xp: 900, m: [150, 200], vel: 4.6, alc: 3.4, cd: 1.9, ini: .55, visao: 30, r: 1.5, alt: 4.4, chefe: 1, g: () => aveFalsa() },
};
const ins = [];
const nascer = (tipo, x, z, extra) => { const K = TIPOS[tipo], g = K.g(); g.visible = false; cena.add(g); const e = { tipo, K, ...K, g, x, z, cx: x, cz: z, max: K.vida, dir: random() * 6, ph: random() * 6, t: random() * 3, esp: 0, ini: 0, golpe: 0, anda: 0, calmo: 0, brilho: 0, ...extra }; ins.push(e); return e; };
for (const [t, x, z, n] of [['sombra', 38, -24, 3], ['sombra', -38, 30, 3], ['sombra', 20, 54, 3], ['sombra', -32, -42, 3], ['sombra', 54, 24, 2], ['sombra', -12, 74, 3], ['sombra', 30, -62, 3],
  ['lobo', -88, 22, 3], ['lobo', -106, -22, 3], ['lobo', -118, 48, 3], ['lobo', -148, 10, 3], ['lobo', -166, -46, 3], ['lobo', -96, 88, 3],
  ['oculto', 106, -22, 2], ['falso', 112, 12, 2], ['oculto', 134, -44, 3], ['falso', 140, -36, 1], ['oculto', 160, 6, 3], ['falso', 168, 0, 1], ['oculto', 140, 44, 2], ['falso', 176, -62, 2], ['oculto', 180, 50, 2],
  ['sentinela', -16, -122, 2], ['sentinela', 42, -128, 2], ['sentinela', -58, -148, 2], ['sentinela', 62, -160, 2], ['sentinela', 8, -148, 1]])
  for (let i = 0; i < n; i++) { let a = i / n * 6.3 + x, X = x + cos(a) * 3.5, Z = z + sin(a) * 3.5; nascer(t, X, Z); }
const chefe = nascer('guardiao', PORTAO.x, PORTAO.z - 4, { dir: 0 });
/* só existem na hora certa da história: os guardas no acampamento, a falsa ave na praça */
const falsaAve = (p => nascer('falsaave', p.x, p.z, { fase: 99, morto: 1e9, queda: 0 }))(noTrono(4.5));
for (const [x, z] of [[-5, 4.5], [5, 4.5], [0, 7], [-6.5, -.5], [6.5, -.5]]) nascer('guarda', ACAMPA.x + x, ACAMPA.z + z, { fase: 7, morto: 1e9, queda: 0 });
const ligar = (e, sim) => { if (!sim) { e.morto = 1e9; e.queda = 0; e.bravo = false; e.g.visible = false; if (h.mira === e) h.mira = null; } else if (e.morto > 1e8) { e.morto = 0; e.vida = e.max; e.x = e.cx; e.z = e.cz; e.ini = e.golpe = e.calmo = e.chamou = 0; e.esp = 2.5; e.volta = e.bravo = false; e.g.scale.y = e.g.escala ??= e.g.scale.x; } };
const visivel = e => !e.oculto || S.pecas.elmo || revelar > 0 || dist(e, h) < (eh('elia') ? 7.5 + nivelDom() * 2.5 : 4.5);

const ferir = (e, n, crit) => {
  if (e.morto) return; if (e.calmo > 0 && !e.porCordeiro) atitude(5); if (eh('elia') && (e.oculto || e.tipo === 'falso')) n *= 1.06 + nivelDom() * .05; n = max(1, Math.round(n)); e.vida -= n; e.brilho = .12; e.bravo = true; e.volta = false; h.combate = 4; h.lutou = true; texto(e, n + (crit ? '!' : ''), crit ? '#ffd23f' : '#fff', crit ? 30 : 23);
  solta(e.x, chao(e.x, e.z) + 1, e.z, S.jardim ? '#ff9a3a' : '#fff', crit ? 12 : 6); { const y = chao(e.x, e.z) + (e.alt || 2) * .5, a = random() * 6, T0 = crit ? 2.3 : 1.3; fx(estrelaGeo, crit ? '#ffd23f' : '#fff', 1, .16, (m, k) => { m.position.set(e.x, y, e.z); m.quaternion.copy(camera.quaternion); m.rotateZ(a); m.translateZ(e.r + .4); m.scale.setScalar(T0 * (.45 + k * .75)); m.material.opacity = 1 - k * k; }, 1); } bip(crit ? 260 : 210, .06, 'square', .03, 90);
  for (const o of ins) if (o !== e && !o.morto && !o.bravo && dist(o, e) < 7) o.bravo = true;
  if (e.vida <= 0) {
    e.morto = e.chefe ? 240 : e.temp ? 1e9 : 40; e.queda = .5; h.alvo === e && (h.alvo = null); h.mira === e && (h.mira = null); if (h.ordem?.e === e) h.ordem = null;
    if (eh('tariq')) curar(vidaMax() * (.02 + nivelDom() * .012)); const m = floor(lerp(...e.K.m, random())); S.moedas += m; if (random() < .12) { S.pao++; avisar('Você achou um pão'); }
    solta(e.x, chao(e.x, e.z) + 1, e.z, '#2b2530', 5, 6); anel(e.x, e.z, .4, 2.6 + e.r, '#fff0c8', .45); for (let i = 0; i < 16; i++) { const a = random() * 6.3; brilha(e.x + cos(a) * e.r * .8, chao(e.x, e.z) + random() * 1.5, e.z + sin(a) * e.r * .8, i % 2 ? '#ffe9b0' : '#b58cff', .6, .6 + random() * .7, cos(a), 2 + random() * 3, sin(a), 0); } bip(160, .25, 'sawtooth', .05, 50); if (S.nv - e.nv >= 4) atitude(6); if (!e.temp) ganharXp(e.xp); progresso('matar', e);
  }
};
const golpear = e => {
  if (e.tiro) { const d = dist(e, h) || 1; lancar(e.x, e.z, (h.x - e.x) / d, (h.z - e.z) / d, 13, 1.3, .9, e.tiro, null); projs.at(-1).dano = e.atk; projs.at(-1).de = e; bip(600, .2, 'sine', .03, 300); }
  else if (dist(e, h) < e.alc + 1.3) ferirHeroi(e.atk * (.9 + random() * .2), e);
};
const furia = (e, dt) => { // golpes especiais do chefe
  const fa = e === falsaAve; if ((e.esp -= dt) > 0) return; e.esp = 5; e.rodada = (e.rodada || 0) + 1;
  if (e.rodada % 2) { for (let i = 0; i < 3; i++) daqui(i * .45, () => { if (e.morto || h.morto) return; const x = h.x, z = h.z; aviso(x, z, 4.2, 1); daqui(1, () => { if (e.morto) return; anel(x, z, 1, 4.5, fa ? '#b05adf' : '#ff8a2a'); solta(x, chao(x, z) + .5, z, fa ? '#a050e0' : '#ff7a2a', 18, 7, 8); tremor = .4; bip(90, .3, 'sawtooth', .08, 40); if (hypot(h.x - x, h.z - z) < 4.2) ferirHeroi(fa ? 50 : 62, e, 1); }); }); }
  else { aviso(e.x, e.z, 3, .8); daqui(.8, () => { if (e.morto) return; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; lancar(e.x, e.z, sin(a), cos(a), 9, 2.4, 1, fa ? '#b05adf' : '#ff6a2a', null); projs.at(-1).dano = fa ? 28 : 34; } bip(110, .4, 'sawtooth', .08, 60); }); }
  const f = e.vida / e.max; if (f < .55 && !e.chamou) { e.chamou = 1; avisar(fa ? 'Sombras saem das penas escuras!' : 'O portão se abre: lobos!'); for (let i = 0; i < 3; i++) nascer(fa ? 'sombra' : 'lobo', e.x + (i - 1) * 4, e.z + 5, { temp: 1, bravo: true }); }
};
const pensar = (e, dt) => {
  if (e.morto) {
    e.queda -= dt; const k = clamp(e.queda / .5, 0, 1); e.g.visible = k > 0; if (k > 0) { e.g.scale.y = (e.g.escala ??= e.g.scale.x) * k; }
    if (!e.temp && (e.morto -= dt) <= 0 && dist(e, h) > 28) { e.morto = 0; e.vida = e.max; e.x = e.cx; e.z = e.cz; e.bravo = false; e.chamou = 0; e.g.scale.y = e.g.escala; }
    return;
  }
  const d = dist(e, h); if (d > 62 && !e.volta && !e.bravo) { e.g.visible = false; return; }
  let ax = 0, az = 0, v = 0; e.t += dt; e.calmo -= dt; if (e.calmo <= 0) e.porCordeiro = false; e.cdt = (e.cdt || 0) - dt;
  if (!e.bravo && !e.volta && d < e.visao * (1 - sucos('paz') * .08) * (1 + S.ma[6] * .15) && !h.morto && !seguro(h) && e.calmo <= 0) e.bravo = true;
  if (e.bravo && (h.morto || seguro(h) || hypot(e.x - e.cx, e.z - e.cz) > (e.chefe ? 26 : 34))) { e.bravo = false; e.volta = true; e.ini = 0; if (e.temp) { e.morto = 1e9; e.queda = .5; } }
  if (e.volta) { ax = e.cx - e.x; az = e.cz - e.z; v = e.vel * 1.4; e.vida = min(e.max, e.vida + e.max * dt * .4); if (hypot(ax, az) < 1.5) { e.volta = false; e.chamou = 0; } }
  else if (e.calmo > 0) e.ini = 0;
  else if (e.bravo) {
    e.dir = girar(e.dir, atan2(h.x - e.x, h.z - e.z), dt * 8); if (e.chefe) furia(e, dt);
    if (e.ini > 0) { e.ini -= dt; e.golpe = 1 - e.ini / e.K.ini; if (e.ini <= 0) { e.golpe = 0; golpear(e); } }
    else if (d < e.alc + (e.tiro ? 0 : .5)) { if (e.cdt <= 0) { e.ini = e.K.ini; e.cdt = e.cd; } } else { ax = h.x - e.x; az = h.z - e.z; v = e.vel; }
  } else { const k = floor(e.t / 3); if (hash(k, e.cx | 0) > .55) { const a = hash(k, e.cz | 0) * 6.3; ax = e.cx + cos(a) * 5 - e.x; az = e.cz + sin(a) * 5 - e.z; v = hypot(ax, az) > .6 ? 1.6 : 0; } }
  if (v) { const l = hypot(ax, az) || 1; ax /= l; az /= l; for (const o of ins) if (o !== e && !o.morto) { const q = dist(o, e), R = o.r + e.r + .3; if (q < R && q > .01) { ax += (e.x - o.x) / q * .8; az += (e.z - o.z) / q * .8; } } e.dir = girar(e.dir, atan2(ax, az), dt * 9); mover(e, ax, az, v * dt); }
  e.anda = lerp(e.anda, v ? 1 : 0, min(1, dt * 10)); e.ph += dt * (3 + v * 1.5);
  const g = e.g, y = chao(e.x, e.z), vis = visivel(e); g.visible = d < 55 && vis; if (!vis && d < 30 && random() < dt * 3) solta(e.x, y + .1, e.z, '#8d8796', 1, .5, 1);
  g.position.set(e.x, y + (e.tipo === 'sombra' ? abs(sin(e.ph)) * .35 * e.anda : 0), e.z); g.rotation.y = e.dir; animar(g, e.ph, e.anda, e.golpe, e.t);
  if (e.tipo === 'lobo' || e.tipo === 'sombra') g.rotation.x = e.golpe > 0 ? sin(e.golpe * PI) * .35 : 0;
  e.brilho -= dt; const b = e.brilho > 0 ? .7 : 0; e.calmo > 0 ? g.mat.emissive.setRGB(.05, .15, .28) : e.oculto ? g.mat.emissive.setRGB(b, b, .06 + b) : g.mat.emissive.setRGB(b, b, b);
};

/* ───────── 8 · missões, baús e ovelhas ───────── */
const aguas = (() => { for (let i = 0; i < 160; i++) { const x = lerp(20, LAGO.x, i / 160), z = lerp(60, LAGO.z, i / 160); if (chao(x, z) < AGUA - .4) return { x, z }; } return { x: 34, z: 98 }; })();
const OVELHAS = [[40, -27], [-41, 33], [22, 58]].map(([x, z], i) => { const g = ovelha(); g.position.set(x, chao(x, z), z); cena.add(g); return { tipo: 'ovelha', nome: 'Ovelha perdida', i, x, z, ox: x, oz: z, r: .5, alt: 1.6, g, dir: i * 2, ph: 0 }; });
const bauGeo = juntar([[cx(1.2, .6, .8), '#8a5a34', [0, .3, 0]], [cx(1.26, .34, .86), '#a56d3f', [0, .76, 0]], [cx(.2, .3, .1), '#e6c04a', [0, .62, .44]], [cx(.12, .96, .9), '#caa24a', [.45, .47, 0]], [cx(.12, .96, .9), '#caa24a', [-.45, .47, 0]]]);
const BAUS = [['cinto', -56, 62], ['couraca', -132, -30], ['calcado', 150, 30], ['escudo', -36, -132], [0, 66, -44], [0, -170, 40], [0, 186, -20], [0, 84, -150], [0, 100, 100]].map(([p, x, z], i) => ({ tipo: 'bau', nome: 'Baú', i, p, x, z, alt: 1.6, g: fixo(bauGeo, x, z, i, .8) }));
const M = [
  { n: 'As ovelhas do pastor', ref: 'Lucas 15:4', dono: joshua, meta: 3, xp: 70, m: 20, faz: 'Encontre as 3 ovelhas perdidas nos campos e traga-as para Sião', ache: () => OVELHAS.find(o => !S.ov[o.i] && !o.segue) || (OVELHAS.some(o => o.segue) ? { x: 24, z: -4 } : 0),
    ini: ['Aprendiz de armeiro, não é? Eu também comecei na forja.', 'Tenho muitas ovelhas no aprisco, mas três se perderam nos campos. Não consigo descansar sabendo disso.', 'Cuidado com as Sombras. Chame cada ovelha e ela vai te seguir.'], fim: ['Todas em casa. Você não perguntou quanto valiam, só foi.', 'Guarde isso no coração. É lá que se guarda o que é precioso.'] },
  { n: 'Águas do batismo', ref: 'Romanos 6:4', dono: joshua, meta: 1, xp: 90, m: 0, aqui: 1, faz: 'Siga a trilha do sul e entre nas águas do lago', ache: () => aguas,
    ini: ['Sua espada pesa na cintura. Ela não precisa pesar.', 'Existe um jardim dentro de cada pessoa, e o seu ainda está fechado. Desça às águas, ao sul.'], fim: ['Você desce às águas e sobe de novo. Algo se abre por dentro: um jardim.', 'A lâmina da sua espada agora mora no coração. Sem peso na viagem, mais feroz na batalha.', 'Entre nele e escolha quais árvores vão florescer.'], da: () => daqui(.5, entrarJardim), img: 'coracao', nome: 'Arma do Coração' },
  { n: 'Lobos devoradores', ref: 'Atos 20:29', dono: armeiro, meta: 8, alvo: 'lobo', xp: 170, m: 60, faz: 'Vença 8 lobos na floresta a oeste', ache: () => perto('lobo') || { x: -100, z: 5 },
    ini: ['Então o pastor te mandou às águas… Nós, da 3ª escola, a dos Armeiros, nem sempre confiamos nesses poderes.', 'Mas lobos eu entendo. Eles cercaram a floresta a oeste. Mostre o que essa lâmina faz.'], fim: ['Bom trabalho. Um elmo nunca se forja para si mesmo, sempre para o próximo.', 'Este eu fiz para você. É um presente, não um pagamento. Com ele, seus olhos vão se abrir.'], da: () => { S.pecas.elmo = 1; avisar('Elmo da Salvação: visão aberta', 1); }, img: 'elmo' },
  { n: 'Os Ocultos', ref: 'Efésios 5:11', dono: joshua, meta: 7, alvo: 'oculto', xp: 320, m: 80, aqui: 1, faz: 'Vença 7 Ocultos nas ruínas a leste', ache: () => perto('oculto') || { x: 125, z: -15 },
    ini: ['Agora que você enxerga, vá às ruínas do leste. Lá andam os Ocultos, com elmos que os escondem.', 'E há quem ensine mentiras com voz bonita. Não se demore ouvindo.', 'Se faltar força, clame (C). A Ave ouve, e responde como quer.'], fim: ['Uma sombra dourada cobre as ruínas. A Ave de Fogo, que diziam ser só um mito, desce até você.', 'Ela estende uma pena incandescente. Não dá para comprar nem merecer: é dada.'], da: () => { voo = 7; oferecerPena(); }, img: 'asas', nome: 'A Ave de Fogo' },
  { n: "Hell's Gate", ref: 'Mateus 16:18', dono: armeiro, meta: 1, alvo: 'guardiao', xp: 500, m: 200, faz: "Suba ao norte e vença o Guardião de Hell's Gate", ache: () => PORTAO,
    ini: ['A Ave desceu… de verdade? Então as histórias eram reais.', "Escute: a pedra angular está em Hell's Gate, nas montanhas do norte. Uma lâmina feita nela não quebra jamais.", 'Ninguém voltou de lá. Vá preparado: pão, armadura e o seu jardim cuidado.'], fim: ['A pedra angular! Me dê a espada… Pronto. Esta lâmina não se quebra mais.', 'Mas ouça os sinos. Sião está em festa. Coroaram alguém enquanto você lutava.'], da: () => { S.angular = true; avisar('Lâmina da Pedra Angular: +30% de ataque', 1); daqui(.6, coroacao); }, img: 'armeiro' },
  { n: 'Um rei em Sião', ref: '1 João 4:1', dono: padeira, meta: 1, xp: 150, m: 30, aqui: 1, faz: 'Vá até o trono, na praça, e veja o sinal', ache: () => TRONO, cena: f => sinalNaPraca(f),
    ini: ['Todo mundo largou o que fazia e correu para a praça. Deixei até pão no forno.', 'O Grande Clérigo prometeu um sinal do céu, para provar quem é o rei.', 'Vá ver com os próprios olhos. E olhe bem, porque eu não sei o que pensar.'] },
  { n: 'Pelos frutos', ref: 'Mateus 7:16', dono: joshua, meta: 3, xp: 180, m: 40, faz: 'Fale com três pessoas que receberam a pena, na praça', ache: () => POVO.find(p => p.i < 3 && !S.ouvidos.includes(p.i)),
    ini: ['Uma ave desceu na praça, e você chegou perto. Sentiu calor?', 'Um sinal pode impressionar e mesmo assim mentir. Não olhe só para ele. Olhe o que ele faz com as pessoas.', 'O Oleiro, a Tecelã e o Porteiro receberam a pena. Ouça os três, sem pressa.'],
    fim: ['Árvore boa não dá fruto ruim. Você ouviu os três, então já sabe de que árvore veio aquela pena.', 'Não tenha raiva deles. Estão presos, e disseram a eles que isso é liberdade.', 'Olhe para a praça. Enquanto a gente conversava, os três saíram de cabeça baixa. Ninguém perguntou para onde. Fale com Bezalel.'] },
  { n: 'Liberdade aos cativos', ref: 'Lucas 4:18', dono: armeiro, meta: 3, xp: 420, m: 120, aqui: 1, faz: () => S.ave ? 'Vença os guardas do acampamento, na trilha do leste, e clame (C) perto dos três presos' : 'Só a Ave quebra as correntes, e você ainda não aceitou a pena. Fale com Joshua', ache: () => S.ave ? CATIVOS.find(c => c.i > 3 && !livre(c)) || ACAMPA : joshua, cena: f => voltaDosTres(f),
    ini: ['O Oleiro, a Tecelã e o Porteiro sumiram. Na praça dizem que foram descansar numa casa do rei.', 'Não é casa nenhuma. É um acampamento com guardas, na trilha do leste.', 'Guarda eu sei que você vence. Mas corrente dessas nem a minha forja quebra. Perto deles, clame (C). Quem solta é a Ave.'] },
  { n: 'A ave que não aquece', ref: 'Mateus 24:24', dono: joshua, meta: 1, alvo: 'falsaave', xp: 700, m: 250, aqui: 1, faz: () => cerco ? 'Vença a falsa Ave' : 'Vá até o trono e diga a verdade ao povo', ache: () => cerco ? falsaAve : TRONO, cena: f => cinzas(f),
    ini: ['Os três voltaram andando, livres. E a praça está cheia de novo, esperando a próxima pena.', 'Alguém precisa dizer a verdade. Não para vencer uma discussão: para que ninguém mais seja levado.', 'Vá. Sua voz pode tremer, não tem problema. Eu vou estar no meio do povo.'] },
];
/* ───────── 8a · Larkin e o Grande Clérigo ───────── */
const PRACA = { ...noTrono(1.6), zoom: 16 }, DE_PERTO = { ...noTrono(.6), zoom: 12 }, O_CLERIGO = { ...noTrono(1.8, 1.8), zoom: 12 }, O_POVO = { x: -6.6, z: -3.4, zoom: 14 };
let louvor = 0, sinal = 0, alturaF = 18; // povo de braços erguidos; a falsa ave à vista; a altura dela
const coroacao = () => { louvor = 1; encenar([
  ['Praça de Sião', null, 'Há um trono novo na praça, e nele um homem calmo, de coroa. O povo canta o nome dele: Larkin.', PRACA],
  ['Grande Clérigo', null, 'Povo de Shalém, as visões sagradas falavam deste dia. Vocês esperaram tanto pelo Herdeiro de Tudo. Aqui está ele!', O_CLERIGO],
  ['Larkin', 'larkin', '“Não desejo o poder. Só quero trazer paz e cumprir as visões sagradas.”', DE_PERTO],
  ['Praça de Sião', null, 'O povo aplaude. No meio da multidão, só Joshua não sorri.', O_POVO],
], () => { louvor = 0; avisar('Marta quer falar com você'); }); };
const darPena = f => S.falsa ? f?.() : escolher('Grande Clérigo', null, 'E você, aprendiz? Estenda a mão. Sem água, sem jardim, sem espera. Ela faz o que você mandar.', [
  ['Recusar', () => { avisar('O Clérigo sorri, com toda a calma: “Não há pressa.”'); f?.(); }, 1], ['Aceitar a pena', () => { S.falsa = true; atitude(3); avisar('Você aceitou a pena escura (' + escuraT() + ')', 1); salvar(); f?.(); }]]);
const sinalNaPraca = f => { louvor = 1; encenar([
  ['Grande Clérigo', null, 'Vocês pediram um sinal, e o céu tem pressa em responder. Olhem para cima!', O_CLERIGO],
  ['Praça de Sião', null, 'Uma ave desce sobre o trono, dourada, enorme. Alguém grita: “É a Ave de Fogo! Ela voltou!”', { ...noTrono(-2.5), zoom: 25 }, () => { sinal = 1; alturaF = 18; coluna(TRONO.x, TRONO.z, 3, '#c79aff', 2); acorde(233, 277, 349); }],
  ['Larkin', 'trono', '“Vejam a quem ela serve. Podem descansar. A espera de vocês acabou.”', DE_PERTO],
  ['Grande Clérigo', null, 'O rei não guarda nada para si. Hoje, cada um de vocês recebe uma pena!', O_CLERIGO],
  ['Praça de Sião', null, 'O povo estende as mãos, e as penas caem como chuva. A ave brilha muito. Mas você está perto dela e sente frio.', O_POVO, () => { for (let i = 0; i < 40; i++) brilha(-7 + (random() - .5) * 9, 5 + random() * 5, -3 + (random() - .5) * 9, i % 2 ? '#8a4ac0' : '#5a2a7a', .55, 1.6 + random(), 0, -1.5, 0, .4); }],
], () => { louvor = 0; darPena(f); }); };
const voltaDosTres = f => { const a = { x: ACAMPA.x, z: ACAMPA.z + 1, zoom: 14 }; encenar([
  ['Oleiro', null, 'Minhas mãos pararam… Pararam! Eu tinha esquecido como é ficar quieto.', a],
  ['Tecelã', null, 'Estou chorando de saudade da minha mãe. Graças a Deus, estou chorando.'],
  ['Porteiro', null, 'Quando a Ave passou, eu senti calor. A da praça nunca aqueceu ninguém. Vamos para casa contar isso.'],
], f); };
const VERDADE = { haru: 'A Ave verdadeira dá de presente. Esta cobra cada vez que vocês usam, e cobra de vocês mesmos!', tariq: 'Eu cresci em feira. Quando ninguém mostra o preço, é porque o preço é você!', elia: 'Eu olhei bem para essa ave. Não tem ninguém lá dentro. Só tem fome!' };
const desafio = () => { const lutar = () => { cerco = true; arrumar(); ligar(falsaAve, 1); falsaAve.bravo = true; falsaAve.g.cores(1); bip(120, 1, 'sawtooth', .07, 400); anel(falsaAve.x, falsaAve.z, 1, 12, '#b05adf', .9); tremor = .5; avisar('O povo corre. A falsa ave desce sobre você!', 1); };
  if (S.tentou) return encenar([['Grande Clérigo', null, 'De novo, aprendiz? Quanta aflição. A ave vai acalmar você.', O_CLERIGO]], lutar); S.tentou = 1;
  encenar([
    [TRIO[S.quem].n, null, VERDADE[S.quem], O_POVO],
    ['Grande Clérigo', null, 'Coitado, está com medo do que não entende. Não fiquem bravos com um aprendiz. A ave vai acalmar o coração dele.'.replace('Coitado', eh('elia') ? 'Coitada' : 'Coitado').replace('um aprendiz', eh('elia') ? 'uma aprendiz' : 'um aprendiz').replace('dele', eh('elia') ? 'dela' : 'dele'), O_CLERIGO],
    ['Praça de Sião', null, 'O brilho dourado se apaga, e o que fica é roxo e frio. A ave abre as asas.', { ...noTrono(-2.5), zoom: 25 }, () => { falsaAve.g.cores(1); coluna(TRONO.x, TRONO.z, 2.4, '#8a4ac0', 1.6); acorde(155, 147, 110); }],
  ], lutar); };
const cinzas = f => { cerco = false; sinal = 0; arrumar(); encenar([
  ['Praça de Sião', null, 'A ave se desfaz no ar. Não cai uma pena sequer. Cai cinza.', { ...noTrono(3), zoom: 19 }, () => { const p = falsaAve; for (let i = 0; i < 60; i++) brilha(p.x + (random() - .5) * 8, 3 + random() * 5, p.z + (random() - .5) * 8, i % 2 ? '#6a6472' : '#8a7a94', .5, 1.8 + random(), 0, -1, 0, .5); }],
  ['Praça de Sião', null, 'Bem alto, outra ave passa em silêncio. Desta vez, o calor chega até o chão.', { x: h.x, z: h.z, zoom: 24 }, () => { voo = 7; coluna(h.x, h.z, 2.4, '#ffb04a', 1.6); acorde(262, 392, 523, 784); }],
  ['Grande Clérigo', null, 'Não tenham medo! Uma ave inimiga se disfarçou entre nós, e o rei a expulsou. Agradeçam ao rei!', O_CLERIGO],
  ['Larkin', 'larkin', '“Eu prometi paz, e aqui está ela. Não culpem ninguém. Apenas confiem em mim.”', DE_PERTO],
  ['Praça de Sião', null, 'Metade da praça aplaude. A outra metade olha para as próprias mãos, em silêncio.', O_POVO],
  ['Joshua', 'joshua', 'Quem quis ver, viu. Agora cuide de quem acordou. Ainda não é o fim.', joshua],
  ['Arma do Coração', null, 'Fim deste capítulo. Larkin continua no trono, e o mundo continua aberto para você explorar.', PRACA],
], () => { f(); S.fim = true; salvar(); }); };
/* liga e desliga gente, obstáculos e inimigos conforme o ponto da história */
const arrumar = () => {
  const rei = S.q >= 5; if (S.q !== 5) sinal = S.q > 5 && S.q < 9 ? 1 : 0; trono.visible = LARKIN.g.visible = CLERIGO.g.visible = rei; barrar(tronoOb, rei); barrar(MENSAGEIRO.ob, temMensageiro()); barraca.visible = S.q >= 7;
  for (const p of POVO) { p.on = rei && !cerco && (p.i > 2 || S.q < 7); barrar(p.ob, p.on); p.g.am.visible = S.q >= 6 && p.i < 3; p.g.pn.visible = S.q >= 6 && (S.q < 9 || p.i === 4); }
  for (const c of CATIVOS) barrar(c.ob, ativo(c) && !livre(c)); for (const e of ins) if (e.fase) ligar(e, e === falsaAve ? cerco && S.qe === 1 : S.q === e.fase && S.qe === 1);
};
const passoHistoria = () => {
  if (h.fora || S.qe !== 1) return; const d = dist(h, TRONO);
  if (S.q === 5 && d < 8 && !h.morto) { h.ordem = null; segura = false; progresso('sinal'); }
  if (S.q === 7) { const n = CATIVOS.filter(c => c.i > 3 && livre(c)).length; S.qn = n; if (n > 2) { S.qn = 2; progresso('livre'); } }
  if (S.q === 8) { if (!cerco && d < 7.5 && !h.morto) { h.ordem = null; segura = false; desafio(); } else if (cerco && (h.morto > 0 || d > 46)) { cerco = false; arrumar(); avisar('A falsa ave voltou para o trono. Volte à praça quando quiser.'); } }
};
const animarPraca = (dt, t) => {
  const v = S.q >= 5 && !h.fora && dist(h, TRONO) < 60; trono.visible = LARKIN.g.visible = CLERIGO.g.visible = v; barraca.visible = S.q >= 7 && !h.fora;
  for (const p of POVO) { p.g.visible = v && p.on; if (!p.g.visible) continue; const a = louvor ? 1 : 0; p.fe = lerp(p.fe || 0, a, min(1, dt * 6)); p.g.position.y = chao(p.x, p.z) + abs(sin(t * 6 + p.i * 1.3)) * .22 * p.fe; p.g.bE.rotation.x = p.g.bD.rotation.x = -2.6 * p.fe + sin(t * 6 + p.i) * .2 * p.fe; }
  if (v) { LARKIN.g.corpo.position.y = sin(t * 1.6) * .012; CLERIGO.g.bD.rotation.x = louvor ? -2.2 + sin(t * 2) * .15 : -.4; }
  const f = falsaAve, g = f.g, voando = cerco && !f.morto, poleiro = sinal && !cerco && v; if (poleiro) { if (!olhar) g.cores(0); alturaF = lerp(alturaF, 4.9, min(1, dt * 1.6)); g.visible = true; g.scale.y = 1.25; g.position.set(TRONO.x - sin(TRONO.dir) * 1.4, chao(TRONO.x, TRONO.z) + alturaF + sin(t * 1.4) * .15, TRONO.z - cos(TRONO.dir) * 1.4); g.rotation.set(0, TRONO.dir, 0); } else if (!cerco && !(f.queda > 0)) g.visible = false;
  if (voando) { g.visible = true; g.position.y = chao(f.x, f.z) + 2.6 + sin(t * 3) * .3 - (f.golpe > 0 ? sin(f.golpe * PI) * 1.1 : 0); g.rotation.x = f.golpe > 0 ? sin(f.golpe * PI) * .5 : 0; if (!pausado && random() < dt * 20) brilha(f.x + (random() - .5) * 3, g.position.y + .5, f.z + (random() - .5) * 3, '#a050e0', .45, .9, 0, -.5, 0, 1); }
  if (g.visible) { const a = sin(t * (voando ? 7 : 3.2)) * (voando ? .6 : .28) + .1; g.a.rotation.set(0, .15, a); g.b.rotation.set(0, -.15, -a); g.cauda.forEach((c, i) => c.rotation.x = sin(t * 3 + i * .9) * .16); }
};
const oferecerPena = () => escolher('A Ave de Fogo', 'ave', 'O poder não vem de você, e excede o seu corpo: quando passa, ficam as marcas. Ela não obriga ninguém. Você recebe a pena?', [
  ['Receber a pena', () => { S.ave = true; receberPena(); avisar('Ela vem quando quer, e ouve quem clama (C)', 1); salvar(); }, 1], ['Agora não', () => { avisar('A Ave não vai embora. Fale com Joshua quando quiser.'); salvar(); }]]);
const perto = t => ins.filter(e => e.tipo === t && !e.morto).sort((a, b) => dist(a, h) - dist(b, h))[0];
let voo = 0;
const missao = () => M[S.q];
const concluir = () => { const m = missao(); S.moedas += m.m; S.q++; S.qe = 0; S.qn = 0; m.da?.(); vestir(); arrumar(); ganharXp(m.xp); if (m.m) avisar(`Missão concluída: +${m.m} moedas`); salvar(); };
const progresso = (tipo, e) => {
  const m = missao(); if (!m || S.qe !== 1) return;
  if (tipo === 'matar' && m.alvo !== e.tipo) return; S.qn++; if (S.qn >= m.meta) { S.qe = 2; acorde(523, 659, 784); if (m.aqui) { if (S.q === 1) { S.jardim = true; coluna(h.x, h.z, 3, '#bfe4ff', 2.5); anel(h.x, h.z, 1, 12, '#fff', 1.4); solta(h.x, h.y + .5, h.z, '#e8f8ff', 50, 6, 10); } if (S.q === 3) voo = 7; daqui(m.cena ? [.1, 0, 1.3, 2.2][S.q - 5] : 1.4, () => m.cena ? m.cena(concluir) : falar(m.nome, m.img, m.fim, concluir)); } else avisar(`Volte e fale com ${m.dono.nome}`); } salvar();
};
const conversar = n => {
  const m = missao(), rosto = { joshua: 'joshua', armeiro: 'armeiro', padeira: null }[n.id];
  n.g.rotation.y = atan2(h.x - n.x, h.z - n.z); h.dir = atan2(n.x - h.x, n.z - h.z);
  if (m && m.dono === n && S.qe === 0) return falar(n.nome, rosto, m.ini, () => { S.qe = 1; arrumar(); avisar(`Nova missão: ${m.n}`, 1); salvar(); });
  if (m && m.dono === n && S.qe === 2 && !m.aqui) return falar(n.nome, m.img === 'elmo' ? 'elmo' : rosto, m.fim, concluir);
  if (n.id === 'joshua' && S.q > 3 && !S.ave) return falar(n.nome, rosto, ['Você disse “agora não”, e ela respeitou. A pena continua estendida.'], () => { voo = 7; oferecerPena(); });
  if (n.id === 'colega') return falar(n.nome, null, FALAS_C[n.k][S.q < 2 ? 0 : S.q < 4 ? 1 : S.q < 5 ? 2 : 3].map(f => f.call ? f(S.quem) : f));
  if (FALAS[n.id]) return falar(n.nome, null, (S.q >= 5 ? FALAS_R : FALAS)[n.id]);
  if (n.id === 'larkin') return falar(n.nome, 'trono', S.q < 6 ? ['“Aproxime-se sem medo. Não vim para mandar. Vim para servir.”'] : S.q < 9 ? ['“Você ainda não quis a pena? Não faz mal. Eu sei esperar.”', 'A voz dele é mansa. Mesmo assim, você percebe que deu um passo para trás.'] : ['“Ouvi dizer que você duvida de mim. Eu não guardo mágoa.”', 'Ele sorri, e a praça inteira sorri com ele.']);
  if (n.id === 'clerigo') return S.q < 6 ? falar(n.nome, null, ['Sirvo às visões sagradas há quarenta anos. Logo todos vão ver o sinal.']) : S.falsa ? falar(n.nome, null, ['Está vendo como é simples? Use sem medo. Quanto mais, melhor.']) : S.q < 9 ? darPena() : falar(n.nome, null, ['Que dia difícil para a cidade, não é? Mas o rei cuida de nós. Até de você.']);
  if (n.id === 'povo') return falar(n.nome, null, S.q < 6 ? ['Um rei, enfim! Faz tanto tempo que a gente espera.'] : S.q > 8 && n.i !== 4 ? ['Joguei a minha pena fora hoje. Minha mão ainda procura por ela.'] : FALAS_P[n.i], () => { if (S.q === 6 && S.qe === 1 && n.i < 3 && !S.ouvidos.includes(n.i)) { S.ouvidos.push(n.i); progresso('ouvir'); } });
  if (n.id === 'cativo') return falar(n.nome, null, livre(n) ? n.indo ? ['Estou livre! Vou para casa, em Sião. Me acompanhe, se quiser.'] : FALAS_L[n.i] : ['Me deram esta pena de graça. No começo foi tão bom… agora não consigo soltar.', S.ave ? 'Você conhece a Ave? Clame por mim (C). Só ela quebra estas correntes.' : 'Dizem que só a pena da Ave verdadeira quebra estas correntes.']);
  if (n.id === 'mensageiro') return S.falsa ? falar(n.nome, null, ['Está gostando? Esta obedece você: use quando quiser. Quanto mais, melhor.']) : escolher(n.nome, null, 'Para que esperar uma árvore crescer? Tome esta pena. Sem batismo, sem jardim, e ela obedece você. É um presente de gente importante.', [
    ['Recusar', () => { avisar('O mensageiro sorri e guarda a pena escura.'); }, 1], ['Aceitar a pena', () => { S.falsa = true; atitude(3); avisar('Você aceitou a pena escura (' + escuraT() + ')', 1); salvar(); }]]);
  if (n.id === 'armeiro') return abrir('armadura');
  if (n.id === 'padeira') return abrir('padaria');
  falar(n.nome, rosto, [S.q > 8 ? 'Ainda não é o fim. Quem acordou hoje vai precisar de pão e de paciência.' : S.q > 4 ? 'Eles procuram um herdeiro no trono. Continue caminhando comigo.' : S.jardim ? 'Uma árvore não cresce num dia. Cuide do seu jardim um pouco por vez.' : 'Estou por perto. Sempre estou.']);
};
const abrirBau = b => {
  if (S.baus.includes(b.i)) return; S.baus.push(b.i); solta(b.x, chao(b.x, b.z) + 1, b.z, '#ffd23f', 24, 5, 7); acorde(523, 659, 880); b.g.visible = false;
  if (b.p) { S.pecas[b.p] = 1; vestir(); avisar(`${PECAS[b.p].n} (${PECAS[b.p].de}): ${PECAS[b.p].d(1)}`, 1); } else { const m = 40 + floor(random() * 40); S.moedas += m; S.pao += 2; avisar(`Baú: ${m} moedas e 2 pães`); } salvar();
};
const chamar = o => { if (S.q === 0 && S.qe === 0) return avisar('A ovelha está assustada. Fale com Joshua, em Sião.'); if (!S.ov[o.i] && !o.segue) { o.segue = true; bip(500, .25, 'square', .03, 420); avisar('A ovelha está te seguindo'); } };
const moverOvelhas = (dt, t) => OVELHAS.forEach(o => {
  let v = 0, a; if (S.ov[o.i] && !o.casa) { o.casa = true; o.x = 24 + cos(o.i * 2.1) * 2.5; o.z = -4 + sin(o.i * 2.1) * 2.5; }
  if (o.segue) { const d = dist(o, h); if (d > 40) { o.x = h.x - 2; o.z = h.z; } if (d > 2.5 + o.i * .8) { v = min(9, d * 1.6); a = atan2(h.x - o.x, h.z - o.z); } if (hypot(o.x, o.z) < 24) { o.segue = false; S.ov[o.i] = 1; solta(o.x, chao(o.x, o.z) + 1, o.z, '#fff', 12); bip(520, .3, 'square', .03, 600); if (S.q === 0) { progresso('ovelha'); if (S.qe === 1) avisar(`Ovelha em casa: ${S.qn} de 3`); } } }
  if (v) { o.dir = girar(o.dir, a, dt * 8); mover(o, sin(a), cos(a), v * dt); o.ph += dt * 12; } o.g.visible = dist(o, h) < 55; o.g.position.set(o.x, chao(o.x, o.z), o.z); o.g.rotation.set(0, o.dir, 0); animar(o.g, o.ph, v ? 1 : 0, 0, t);
});

/* ───────── 8b · jardim: uma ilha dentro do coração, longe do mapa do Reino ───────── */
/* As 9 árvores más vêm de Gálatas 5:19-21. t = atitude que a faz crescer (q vezes por nível, até 3); c = o que se colhe
   enquanto ela vive; contra = a árvore boa que, plena, permite arrancá-la pela raiz. */
const MAS = [
  { n: 'Idolatria', t: 'junta moedas e não usa', q: 1, contra: 'fidelidade', c: n => `a fonte enche ${n * 30}% mais devagar` },
  { n: 'Impureza', t: 'junta cuidados e abandona o jardim', q: 1, contra: 'bondade', c: n => `seus frutos gastam ${n * 10}% mais energia` },
  { n: 'Discórdia', t: 'foge no meio da luta', q: 2, contra: 'paz', c: n => `os moradores desconfiam e cobram ${n * 15}% mais caro` },
  { n: 'Feitiçaria', t: 'busca poder na pena falsa', q: 2, contra: 'mansidao', c: n => `seus frutos demoram ${n * 8}% mais para voltar` },
  { n: 'Embriaguez', t: 'come pão sem precisar', q: 3, contra: 'dominio', c: n => `o pão cura ${n * 20}% menos` },
  { n: 'Ódio', t: 'fere quem já está em paz', q: 6, contra: 'amor', c: n => `toda cura em você vale ${n * 10}% menos` },
  { n: 'Ira', t: 'caça os que são muito mais fracos', q: 8, contra: 'paciencia', c: n => `os inimigos te notam ${n * 15}% mais longe` },
  { n: 'Inveja', t: 'troca de lâmina sem parar', q: 4, contra: 'benignidade', c: n => `você aprende ${n * 8}% menos com cada vitória` },
  { n: 'Imoralidade', t: 'fica parado no caminho', q: 1, contra: 'alegria', c: n => `seus passos ficam ${n * 4}% mais lentos` },
];
const espinhos = () => S.ma.reduce((a, b) => a + b, 0), enraizada = i => S.ma[i] > 0 || S.corte[i] > 0;
const custo = k => Math.ceil(F[k].en * (1 + S.ma[1] * .1)), preco = v => Math.ceil(v * (1 + S.ma[2] * .15));
/* podada, a raiz rebrota com metade das faltas. Se a árvore contrária está plena, é ela quem sofre primeiro */
const atitude = i => {
  if (!S.jardim) return; const m = MAS[i]; if ((S.mac[i] += S.corte[i] ? 2 : 1) < m.q) return; S.mac[i] = 0;
  if (S.rank[m.contra] >= 5) { S.rank[m.contra] = 4; S.rega[m.contra] = 0; plantar(BOAS.find(o => o.k === m.contra)); avisar(`${F[m.contra].n} perdeu força no seu jardim: você ${m.t}`); return bip(140, .6, 'sawtooth', .04, 70); }
  if (S.ma[i] >= 3) return; S.ma[i]++; plantar(MAUS[i]); avisar(`${m.n} ${S.corte[i] ? 'rebrotou da raiz' : 'cresceu no seu jardim'}: você ${m.t}. Agora, ${m.c(S.ma[i])}`); bip(140, .6, 'sawtooth', .04, 70);
};
const COPA = { // bolas da copa: x, y, z, largura, altura
  amor: [[0, 0, 0, 1, .95], [.65, .4, .15, .62, .58], [-.65, .35, .1, .6, .55]], alegria: [[0, .8, 0, .66, .66], [.85, .05, .1, .6, .6], [-.8, .15, -.1, .62, .62], [.1, -.1, .5, .5, .5]],
  paz: [[0, .3, 0, 1.05, .6], [.75, -.25, .1, .34, .8], [-.75, -.25, .1, .34, .8], [.1, -.3, .75, .34, .8], [0, -.2, -.75, .34, .8]], paciencia: [[0, 0, 0, 1.25, .62], [.9, -.1, .2, .7, .45], [-.9, -.05, -.1, .75, .45]],
  benignidade: [[0, -.35, 0, 1.05, .5], [0, .25, 0, .8, .45], [0, .8, 0, .5, .45]], bondade: [[0, .1, 0, .85, .85], [.55, -.2, .45, .5, .5], [-.55, -.2, .45, .5, .5], [0, .75, 0, .5, .5], [0, -.2, -.6, .5, .5]],
  fidelidade: [[0, .1, 0, .95, 1], [.5, -.35, .3, .5, .45], [-.5, -.35, .3, .5, .45], [0, -.35, -.55, .5, .45]],
  mansidao: [[0, 0, 0, 1.4, .36], [.2, .3, 0, .8, .3]], dominio: [[0, -.5, 0, .55, .7], [0, .3, 0, .5, .8], [0, 1.1, 0, .32, .65]],
};
const abacaxi = (c, x, y, z, s) => [[ico(.2, 1), c, [x, y, z], [0, 0, 0], [s, s * 1.35, s], 1.25], [con(.11, .24, 5), '#4f8a3c', [x, y + .33 * s, z], [0, 0, 0], s]]; // o fruto desenhado no caderno
const boaGeo = (k, r) => {
  const P = [[ico(.7), '#8a6242', [0, 0, 0], [0, 0, 0], [1.2, .22, 1.2]]], c = k && cor(F[k].c);
  if (!r) { P.push([cil(.05, .08, .7, 5), '#7a5538', [0, .4, 0], [0, 0, .08]]); for (const s of [-1, 1]) P.push([ico(.16), k ? '#9cbf55' : '#a9a59c', [.16 * s, .72, 0], [0, 0, .5 * s], [1.3, .5, .7]]); return juntar(P); }
  const h = (k === 'mansidao' ? .9 : k === 'dominio' ? 1.3 : 1.25) + r * .42, s = .75 + r * .27, w = k === 'paciencia' ? 1.7 : 1, y = h + s * .55;
  P.push([cil(.13 * w * s, .24 * w * s, h + .3, 6), '#7a5538', [0, h / 2, 0]]);
  for (const a of [.6, 2.6, 4.5]) P.push([cil(.03, .1 * w, .7 * s, 4), '#6d4c33', [cos(a) * .3 * s, .1, sin(a) * .3 * s], [sin(a) * 1.2, 0, -cos(a) * 1.2]]);
  COPA[k].forEach(([x, dy, z, l, a], i) => P.push([ico(1, 1), cor('#7fae4a').lerp(c, .04 + (i % 3) * .05), [x * s, y + dy * s, z * s], [0, i, 0], [l * s, a * s, l * s]]));
  for (let i = 0; i < r * 3; i++) { const [x, dy, z, l, a] = COPA[k][i % COPA[k].length], g = i * 2.4 + .8, q = -.15 + (i % 4) * .2, m = Math.sqrt(1 - q * q); P.push(...abacaxi(F[k].c, (x + cos(g) * l * m) * s, y + (dy + q * a) * s, (z + sin(g) * l * m) * s, .8 + r * .1)); }
  return juntar(P);
};
const galho = (a, b, r1, r2, c) => { const A = new T.Vector3(...a), d = new T.Vector3(...b).sub(A), l = d.length(), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize())); return [cil(r2, r1, l, 5), c, A.addScaledVector(d, .5).toArray(), [e.x, e.y, e.z]]; };
const maGeo = (i, n, raiz) => {
  const sem = semente(i * 91 + 5), P = [[ico(.7), '#3b3036', [0, 0, 0], [0, 0, 0], [1.2, .2, 1.2]]], h = .7 + n * .85, l = .16 + n * .05; let x = 0, z = 0;
  for (let j = 0; j < 3; j++) { const dx = (sem() - .5) * .6, dz = (sem() - .5) * .5; P.push([cil(l * (.75 - j * .2), l * (1.05 - j * .2), h / 3 + .15, 5), '#2f272b', [x + dx / 2, h * (j + .5) / 3, z + dz / 2], [dz * 1.2, 0, -dx * 1.2]]); x += dx * .7; z += dz * .7; }
  for (let j = 0; j < 2 + n * 2; j++) { const a = sem() * 6.3, t = .5 + n * .28; P.push([con(.07 + n * .02, t * 1.5, 4), '#2f272b', [x + cos(a) * t * .5, h * (.62 + sem() * .4), z + sin(a) * t * .5], [sin(a) * 1.05, 0, -cos(a) * 1.05]]); }
  for (let j = 0; j < n * 2 + 1 && n; j++) {
    const a = j * 2.1 + i, d = .3 + n * .24, X = x + cos(a) * d, Y = h + .15 + sem() * n * .3, Z = z + sin(a) * d, e = .3 + n * .11;
    P.push(galho([x * .8, h * .72, z * .8], [X, Y, Z], l * .5, l * .25, '#2f272b'), [ico(1), j % 2 ? '#5a3a66' : '#74405a', [X, Y + e * .25, Z], [a, a, 0], [e, e * .7, e]], [ico(.13), new T.Color(2, .3, .55), [X + cos(a) * e * .5, Y - e * .55, Z + sin(a) * e * .5]]);
  }
  if (raiz) for (let j = 0; j < 6; j++) { const a = j * 1.05 + i; P.push([cil(.03, .13, 1.3, 4), j % 2 ? '#5b2338' : new T.Color(1.1, .15, .3), [cos(a) * .75, .12, sin(a) * .75], [sin(a) * 1.35, 0, -cos(a) * 1.35]]); }
  for (let j = 0; j < n * 4; j++) { const a = j / (n * 4) * 6.3 + i; P.push([con(.08, .5 + sem() * .5, 4), '#4b3f45', [cos(a) * (.8 + n * .15), .2, sin(a) * (.8 + n * .15)], [sin(a) * .7, 0, -cos(a) * .7]]); }
  return juntar(P);
};
{ /* chão da ilha, falésia, nuvens, canteiros, cerca e portão */
  const P = [], C = [], c = new T.Color(), CT = new T.Color(), R = RJ + 1.5, K = ['#8fb84f', '#a9c95f', '#4d3f47', '#5b4850', '#e0c79a', '#f0dcb4'].map(cor), n = 50, e = R / n;
  const v = (i, j) => { const x = i * e, z = j * e, d = hypot(x, z); return d > R ? [x / d * R, 0, z / d * R] : [x, 0, z]; };
  for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) { const A = v(i, j), B = v(i + 1, j), D = v(i, j + 1), E2 = v(i + 1, j + 1); for (const t of [[A, D, B], [B, D, E2]]) {
    const a = abs((t[1][0] - t[0][0]) * (t[2][2] - t[0][2]) - (t[2][0] - t[0][0]) * (t[1][2] - t[0][2])); if (a < 1e-3) continue;
    for (const q of t) { const [x, , z] = q, d = hypot(x, z), r = ruido(x * .3 + 40, z * .3 + 40);
    c.copy(K[0]).lerp(K[1], r)
      .lerp(CT.copy(K[2]).lerp(K[3], r), smooth(-1.5, 3, x + (r - .5) * 6)); const cam = max(smooth(5.2, 4.4, d), smooth(2.1, .9, abs(d - 14.6)), smooth(2.2, 1, abs(x)) * (z > 0 ? 1 : 0)); c.lerp(CT.copy(K[4]).lerp(K[5], r), cam * (x > 2 ? .75 : 1)).multiplyScalar(.9 + ruido(x * 1.1, z * 1.1) * .18); P.push(...q); C.push(c.r, c.g, c.b); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); const m = new T.Mesh(g, MAT); m.position.set(JX, 0, 0); m.receiveShadow = true; cena.add(m);
  const D = [[cil(R, R * .55, 9, 26), '#a5806a', [0, -4.56, 0]], [cil(R * .6, 3, 8, 14), '#8a6a5a', [0, -12, 0]]];
  for (let i = 0; i < 30; i++) { const a = i * 2.4, d = 32 + (i % 5) * 7; D.push([ico(1, 1), i % 2 ? '#fff6ee' : '#ffe9dd', [cos(a) * d, -9 - (i % 3) * 2, sin(a) * d], [0, a, 0], [6 + i % 4, 2, 4.5], 1.15]); }
  for (let i = 0; i < 46; i++) { const a = i / 46 * 2 * PI + PI / 2; if (abs(cos(a)) < .12 && sin(a) > 0) continue; const x = cos(a) * (R - .5), z = sin(a) * (R - .5), mau = x > 0; D.push(mau ? [con(.45, 2 + hash(i, 3), 4), i % 2 ? '#3a3136' : '#4b3a48', [x, .9, z], [sin(i) * .3, 0, cos(i) * .3]] : [ico(1, 1), i % 2 ? '#6f9c42' : '#7fae4a', [x, .5, z], [0, i, 0], [1.6, 1, 1.3]]); }
  for (let i = 0; i < 260; i++) { const a = hash(i, 11) * 6.3, d = 5.6 + hash(i, 12) * 18, x = cos(a) * d, z = sin(a) * d; if (abs(d - 14.6) < 1.8 || (abs(x) < 2 && z > 0)) continue; if (x < -.5) D.push([con(.08, .6, 3), '#7ea545', [x, .25, z], [0, i, .2]], [ico(.15), ['#fff', '#f2b5c4', '#ffd76a', '#d63f4c'][i % 4], [x + .06, .6, z]]); else if (i % 3 === 0) D.push([con(.1, .7, 3), '#6b5560', [x, .28, z], [.3, i, .3]]); }
  D.push([cx(1, 4.4, 1), '#d9cdb8', [-2.3, 2.2, 24.5]], [cx(1, 4.4, 1), '#d9cdb8', [2.3, 2.2, 24.5]], [new T.TorusGeometry(2.3, .42, 5, 12, PI), '#d9cdb8', [0, 4.3, 24.5]], [cx(1.5, 3.4, .16), '#8a5a34', [-2.1, 1.7, 23.3], [0, 1.1, 0]], [cx(1.5, 3.4, .16), '#8a5a34', [2.1, 1.7, 23.3], [0, -1.1, 0]],
    [cil(2.5, 2.7, .7, 14), '#d9cdb8', [0, .35, 0]], [cil(2.1, 2.1, .1, 14), '#6cc7d0', [0, .7, 0]], [cil(.5, .8, 1.1, 8), '#e6dcc6', [0, .9, 0]]);
  const d = new T.Mesh(juntar(D), MAT); d.position.set(JX, 0, 0); d.castShadow = d.receiveShadow = true; cena.add(d);
  obst(JX, 0, 2.6); obst(JX - 2.3, 24.5, .8); obst(JX + 2.3, 24.5, .8);
}
/* o coração sobre a fonte guarda a lâmina enquanto não há batalha */
const coracao = new T.Mesh(juntar([[ico(.62, 1), '#d63f4c', [-.42, .35, 0], [0, 0, 0], [1, 1, .8], 1.25], [ico(.62, 1), '#d63f4c', [.42, .35, 0], [0, 0, 0], [1, 1, .8], 1.25], [con(.98, 1.35, 8), '#d63f4c', [0, -.42, 0], [PI, 0, 0], [1, 1, .62], 1.25]]), MAT); coracao.castShadow = true;
const laminaJ = new T.Mesh(espada.geometry, MAT); laminaJ.position.set(JX, 4.1, 0); laminaJ.rotation.x = PI; laminaJ.scale.setScalar(1.15); coracao.position.set(JX, 2.7, 0); cena.add(coracao, laminaJ);
const plantar = o => { o.m.geometry.dispose(); const r = o.k ? S.rank[o.k] || 0 : o.tipo2 === 'ma' ? S.ma[o.i] : 0; o.m.geometry = o.tipo2 === 'ma' ? maGeo(o.i, r, S.corte[o.i]) : boaGeo(o.k, r); o.alt = r ? (o.tipo2 === 'ma' ? 1.4 + r * .95 : 2.6 + r * .85) : 1.5; o.pop = .6; };
const canteiro = (tipo2, nome, x, z, extra) => { const m = new T.Mesh(new T.BufferGeometry(), MAT); m.position.set(JX + x, 0, z); m.rotation.y = x * 1.7; m.castShadow = true; cena.add(m); obst(JX + x, z, .8); return { tipo: 'jardim', tipo2, nome, x: JX + x, z, m, alt: 2, pop: 0, fn: o => { alvoJ = o; abrir('arvore'); }, ...extra }; };
let alvoJ = null, indo = false;
const lugarJ = (i, lado) => { const dentro = i < 4, a = dentro ? .55 + i * .68 : .42 + (i - 4) * .575, d = dentro ? 9.6 : 19.6; return [-sin(a) * d * lado, cos(a) * d]; };
const BOAS = ['amor', 'alegria', 'paz', 'paciencia', 'benignidade', 'bondade', 'fidelidade', 'mansidao', 'dominio'].map((k, i) => canteiro('boa', F[k].n, ...lugarJ(i, 1), { k }));
const MAUS = MAS.map((m, i) => canteiro('ma', m.n, ...lugarJ(i, -1), { i }));
const NO_JARDIM = [...BOAS, ...MAUS, { tipo: 'jardim', tipo2: 'fonte', nome: 'Fonte do coração', x: JX, z: 0, alt: 3.4, alc: 3.8, fn: () => abrir('jardim') }, { tipo: 'jardim', tipo2: 'portao', nome: 'Voltar ao Reino', x: JX, z: 24.2, alt: 3.4, alc: 3, fn: () => sairJardim() }];
const replantar = () => { for (const o of [...BOAS, ...MAUS]) { plantar(o); o.pop = 0; } };
const clarao = f => { if (indo) return; indo = true; const c = $('#clarao'); c.classList.add('on'); setTimeout(() => { f(); cam.x = h.x; cam.z = h.z; cam.y = 0; setTimeout(() => { c.classList.remove('on'); indo = false; }, 120); }, calmo ? 0 : 380); };
const entrarJardim = () => {
  if (h.morto || h.fora || indo) return; if (!S.jardim) return avisar('O portão do jardim está fechado. Primeiro vêm as águas.'); if (h.combate > 0) return avisar('Termine a luta antes de entrar no jardim');
  h.ordem = null; h.volta = 0; segura = false; acorde(392, 523, 659, 784);
  clarao(() => { salvar(); h.fora = { x: h.x, z: h.z, dir: h.dir }; h.x = JX; h.z = 14.5; h.dir = PI; for (const p of projs) p.t = 0; replantar(); if (!S.viuJardim) { S.viuJardim = true; daqui(.8, () => falar('Seu jardim', 'coracao', ['Este lugar sempre esteve aqui, dentro de você. No centro, o coração guarda a sua lâmina.', 'À esquerda, 9 árvores boas. À direita, 9 más. Elas crescem conforme as suas atitudes, e você escolhe quais vão florescer.', 'Com um cuidado, plante. Podar uma árvore má corta os galhos, mas a raiz fica e a cicatriz também. Ela só sai pela raiz quando a árvore contrária chega ao nível máximo.'])); } });
};
const sairJardim = () => { if (!h.fora || indo) return; h.ordem = null; segura = false; acorde(659, 523, 392); clarao(() => { const f = h.fora; h.fora = null; h.x = f.x; h.z = f.z; h.dir = f.dir; salvar(); }); };
const passoJardim = dt => {
  if (S.jardim && S.agua < 3 && (S.tAgua += dt) > 100 * (1 + S.ma[0] * .3)) { S.tAgua = 0; S.agua++; if (h.fora) avisar('A fonte encheu: mais uma água'); }
  if (h.fora) { if (random() < dt * 7) { const a = random() * 6.3, d = 4 + random() * 19; brilha(JX + cos(a) * d, 1 + random() * 2, sin(a) * d, cos(a) < 0 ? '#ffe9a0' : '#a06ac0', .5, 1.6, .3, .9, 0, 0); } return; }
  if (!S.jardim || h.morto) return; const conta = (n, sim, t, i) => { h[n] = sim ? (h[n] || 0) + dt : 0; if (h[n] > t * (S.corte[i] ? .5 : 1)) { h[n] = 0; atitude(i); } };
  conta('tCuid', S.pontos >= 3, 150, 1); conta('tMoeda', S.moedas >= 400, 150, 0); conta('tParado', h.anda < .1 && h.combate <= 0 && !seguro(h), 90, 8);
};
const animarJardim = (dt, t) => {
  if (!h.fora) return; const b = calmo ? 1 : 1 + max(0, sin(t * 5)) ** 6 * .09; coracao.scale.setScalar(b); coracao.rotation.y = laminaJ.rotation.y = calmo ? 0 : sin(t * .5) * .6; laminaJ.position.y = 4.15 + (calmo ? 0 : sin(t * 1.4) * .08);
  for (const o of NO_JARDIM) if (o.m) { o.pop = max(0, o.pop - dt); const p = o.pop / .6; o.m.scale.setScalar(1 + sin(p * PI * 3) * p * .18); if (!calmo) o.m.rotation.z = sin(t * .9 + o.x) * .012; }
};
const mapaJardim = c => {
  const g = c.getContext('2d'), w = c.width, e = w / 62, X = x => (x - JX) * e + w / 2, Z = z => z * e + w / 2, bola = (x, z, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(X(x), Z(z), r, 0, 7); g.fill(); };
  g.fillStyle = '#f6d9cb'; g.fillRect(0, 0, w, w); g.fillStyle = '#9cc05a'; g.beginPath(); g.arc(w / 2, w / 2, RJ * e, PI / 2, PI * 1.5); g.fill(); g.fillStyle = '#5b4850'; g.beginPath(); g.arc(w / 2, w / 2, RJ * e, -PI / 2, PI / 2); g.fill();
  for (const o of BOAS) { const r = o.k ? S.rank[o.k] || 0 : 0; bola(o.x, o.z, 3 + r, '#1d1b20'); bola(o.x, o.z, 2 + r, r ? F[o.k].c : '#d9d2c4'); } for (const o of MAUS) { bola(o.x, o.z, 3 + S.ma[o.i] * 1.5, '#1d1b20'); bola(o.x, o.z, 2 + S.ma[o.i] * 1.5, S.ma[o.i] ? '#b0305a' : '#8a7f88'); } bola(JX, 0, 6, '#d63f4c');
  g.save(); g.translate(X(h.x), Z(h.z)); g.rotate(-h.dir); g.fillStyle = '#d63f4c'; g.beginPath(); g.moveTo(0, 9); g.lineTo(6, -6); g.lineTo(-6, -6); g.closePath(); g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke(); g.restore();
};

let guardando = 0;
const salvar = () => { S.x = (h.fora || h).x; S.z = (h.fora || h).z; try { localStorage.setItem(CHAVE, JSON.stringify(S)); } catch (e) { /* navegador sem armazenamento */ } };
const carregar = () => { try { const s = JSON.parse(localStorage.getItem(CHAVE)); return s && s.nv ? s : null; } catch (e) { return null; } };
const preparar = s => { S = { ...novo(), ...s }; if (s.pena) S.ave = true; delete S.pena; if (!S.quem) S.quem = Object.keys(TRIO).find(k => s.nv && TRIO[k].estilo === S.estilo) || 'haru'; zerar(); S.vida = min(S.vida, vidaMax()) || vidaMax(); S.en = min(S.en, enMax()); BAUS.forEach(b => b.g.visible = !S.baus.includes(b.i)); OVELHAS.forEach(o => { o.casa = o.segue = false; o.x = o.ox; o.z = o.oz; }); ins.forEach(e => { if (e.temp) { e.morto = 1e9; e.queda = 0; } else { e.x = e.cx; e.z = e.cz; e.vida = e.max; e.bravo = false; if (e.morto) e.morto = e.fase ? 1e9 : .01; } }); vestir(); espada.visible = !S.jardim; replantar(); S.fim = S.q >= M.length; if (missao()?.aqui && S.qe === 2) { S.qe = 1; S.qn = missao().meta - 1; } cerco = false; olhar = null; document.body.classList.remove('cena'); arrumarCativos(); arrumar(); };

/* ───────── 9 · controles ───────── */
const V = new T.Vector3(), raio = new T.Raycaster(), P2 = new T.Vector2(); let LW = 1, LH = 1;
const naTela = (x, y, z) => { V.set(x, y, z).project(camera); return { x: (V.x + 1) / 2 * LW, y: (1 - V.y) / 2 * LH, ok: V.z < 1 }; };
const noChao = (px, py) => { raio.setFromCamera(P2.set(px / LW * 2 - 1, 1 - py / LH * 2), camera); const o = raio.ray.origin, d = raio.ray.direction; let a = 0; for (let t = 4; t < 150; t += .8) { if (o.y + d.y * t < chao(o.x + d.x * t, o.z + d.z * t)) { let b = t; for (let i = 0; i < 7; i++) { const m = (a + b) / 2; o.y + d.y * m < chao(o.x + d.x * m, o.z + d.z * m) ? b = m : a = m; } return { x: o.x + d.x * b, z: o.z + d.z * b }; } a = t; } return null; };
const temMensageiro = () => S.q >= 3 && S.q < 5 && !S.ave, realeza = () => S.q >= 5 && !cerco ? [LARKIN, CLERIGO, ...POVO.filter(p => p.on)] : [];
const coisas = () => h.fora ? NO_JARDIM : [...NPCS, ...COLEGAS.filter(c => c.k !== S.quem), ...(temMensageiro() ? [MENSAGEIRO] : []), ...CATIVOS.filter(ativo), ...realeza(), ...BAUS.filter(b => !S.baus.includes(b.i)), ...OVELHAS.filter(o => !S.ov[o.i] && !o.segue)];
const sobre = (px, py) => { let melhor = null, md = 1; const ve = (o, t, r) => { if (dist(o, h) > 45) return; const p = naTela(o.x, chao(o.x, o.z) + (o.alt || 2) * .45, o.z), d = hypot(p.x - px, p.y - py) / r; if (d < md) { md = d; melhor = { t, o }; } }; const z = 24 / zoom; for (const e of ins) if (!e.morto && visivel(e)) ve(e, 'atacar', (26 + e.r * 22) * z); for (const c of coisas()) ve(c, 'usar', 40 * z); return melhor; };
let zoom = 24, zoomA = 24, segura = false, jogando = false, pausado = false, tNova = 0, foco = null;
const ordenar = primeiro => {
  if (h.morto) return; const s = primeiro ? sobre(rato.x, rato.y) : null; h.volta = 0;
  if (s?.t === 'atacar') { h.ordem = { t: 'atacar', e: s.o }; segura = false; return; } if (s?.t === 'usar') { h.ordem = { t: 'usar', o: s.o }; segura = false; return; }
  const p = noChao(rato.x, rato.y); if (!p) return; h.ordem = { t: 'andar', x: p.x, z: p.z }; h.preso = 0; if (primeiro) anel(p.x, p.z, 1, .2, '#f4efe4', .35);
};
const seguirRato = e => { rato.x = e.clientX; rato.y = e.clientY; rato.ok = e.pointerType !== 'touch'; };
tela.addEventListener('pointerdown', e => { seguirRato(e); if (e.pointerType !== 'touch' && !clique) return; e.preventDefault(); toque = true; if (!jogando || pausado) return; tela.focus(); segura = true; ordenar(true); });
tela.addEventListener('mousedown', e => {
  if (!jogando || pausado) return; e.preventDefault(); if (clique) return; tela.focus(); toque = false; seguirRato(e); if (e.button === 2) return declarar(); if (e.button) return;
  const s = sobre(rato.x, rato.y), p = noChao(rato.x, rato.y); if (p) { rato.cx = p.x; rato.cz = p.z; } if (s?.t === 'usar') { h.ordem = { t: 'usar', o: s.o }; return; } if (s) h.mira = s.o; segura = true; atacar();
});
tela.addEventListener('pointermove', seguirRato); addEventListener('mouseup', e => { if (!e.button || clique) segura = false; }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerType === 'touch') segura = false; });
const soltarTudo = () => { segura = false; for (const k in tecla) tecla[k] = 0; }; addEventListener('blur', soltarTudo);
addEventListener('contextmenu', e => jogando && e.preventDefault());
tela.addEventListener('wheel', e => { e.preventDefault(); zoom = clamp(zoom + Math.sign(e.deltaY) * 2, 13, 34); }, { passive: false });
const ANDA = { w: 'w', a: 'a', s: 's', d: 'd', arrowup: 'w', arrowleft: 'a', arrowdown: 's', arrowright: 'd' };
addEventListener('keyup', e => { const k = ANDA[e.key.toLowerCase()]; if (k) tecla[k] = 0; });
addEventListener('keydown', e => {
  if (!jogando || e.ctrlKey || e.altKey || e.metaKey) return; const k = e.key.toLowerCase();
  if (pausado) {
    const lista = [...painel.querySelectorAll('button:not(:disabled)')], i = lista.indexOf(document.activeElement), aba = ABAS.findIndex(a => a[0] === aberto || (a[0] === 'armadura' && aberto === 'suco'));
    if (e.repeat && k !== 'arrowdown' && k !== 'arrowup') return;
    if (k === 'arrowdown' || k === 'arrowup') { e.preventDefault(); lista.at((i + (k === 'arrowdown' ? 1 : -1)) % lista.length)?.focus(); }
    else if (k === 'f' && aberto === 'fala' && painel.querySelectorAll('.fala button').length === 1) { e.preventDefault(); painel.querySelector('.fala button').click(); }
    else if (aba >= 0 && (k === 'q' || k === 'e')) { e.preventDefault(); bip(600, .05); abrir(ABAS.at((aba + (k === 'e' ? 1 : -1)) % ABAS.length)[0]); }
    else if (k === 'escape' || (k === 'tab' && aba >= 0) || { i: 'armadura', m: 'mapa', v: 'versos' }[k] === aberto) { e.preventDefault(); if (!['fala', 'escolha'].includes(aberto)) fechar(); }
    return;
  }
  if (ANDA[k] && !clique) { e.preventDefault(); toque = false; tecla[ANDA[k]] = 1; return; } if (e.repeat) return;
  const i = frutosT().toLowerCase().indexOf(k); if (k.length === 1 && i >= 0) { e.preventDefault(); return usarFruto(i); }
  const f = { ' ': esquivar, f: () => { const o = aoLado(); if (o) usar(o); }, c: clamar, 1: comer, 2: () => clique ? declarar() : S.falsa && usarFalsa(), 3: () => clique && S.falsa && usarFalsa(), x: () => h.mira = null, b: voltarCapital, j: () => h.fora ? sairJardim() : entrarJardim(), i: () => abrir('armadura'), v: () => abrir('versos'), m: () => abrir('mapa'), tab: () => abrir(ultimaAba), escape: () => abrir('pausa') }[k]; if (f) { e.preventDefault(); f(); }
});

/* ───────── 10 · painéis ───────── */
let aberto = null, ultimaAba = 'armadura'; const ABAS = [['armadura', 'Armadura'], ['versos', 'Versículos'], ['dom', 'Dom'], ['jardim', 'Jardim'], ['mapa', 'Mapa'], ['pausa', 'Opções']]; const painel = $('#painel');
const mostrar = (id, html) => { $('#veu').classList.remove('cena'); aberto = id; pausado = true; soltarTudo(); const aba = ABAS.some(a => a[0] === id); if (aba) ultimaAba = id; painel.innerHTML = (aba ? `<nav class="abas"><kbd>Q</kbd>${ABAS.map(([k, n]) => `<button data-f="aba" data-k="${k}" ${k === id ? 'class="on" aria-current="page"' : ''}>${n}</button>`).join('')}<kbd>E</kbd></nav>` : '') + html; $('#veu').hidden = false; $('#veu').classList.toggle('lado', id === 'arvore' || id === 'escolha'); (painel.querySelector('[autofocus]') || painel).focus(); };
const fechar = () => { aberto = null; pausado = false; $('#veu').hidden = true; tela.focus(); };
const topo = (t, p) => `<div class="topo"><div><h2>${t}</h2><p>${p}</p></div><button data-f="fechar">Fechar</button></div>`;
/* os desenhos são baixados logo no começo: antes, cada um só era pedido quando a fala abria e podia chegar tarde */
const DESENHOS = ['armeiro', 'asas', 'ave', 'coracao', 'elmo', 'espadas', 'joshua', 'larkin', 'trono'].map(n => { const i = new Image(); i.src = `img/${n}.jpg`; return i; });
const retrato = (nome, img) => `<img src="img/${img}.jpg" alt="${nome}, desenho a lápis" onerror="this.parentNode.classList.add('so');this.remove()">`;
const falar = (nome, img, linhas, fim) => { let i = 0; const passo = () => { mostrar('fala', `<div class="fala${img ? '' : ' so'}">${img ? retrato(nome, img) : ''}<div><h2>${nome}</h2><p>${linhas[i]}</p><button class="forte" autofocus>${i < linhas.length - 1 ? 'Continuar' : 'Certo'}</button></div></div>`); painel.querySelector('button').onclick = () => { bip(440, .05); if (++i < linhas.length) passo(); else { fechar(); fim?.(); } }; }; passo(); };
/* cena com várias pessoas: a câmera vai até quem fala e a caixa fica embaixo. Cada passo: nome, desenho, texto, para onde olhar, o que acontece */
let olhar = null;
const encenar = (l, fim) => { let i = 0; document.body.classList.add('cena'); const passo = () => { const [nome, img, texto, o, f] = l[i]; if (o) olhar = o; f?.(); mostrar('fala', `<div class="fala${img ? '' : ' so'}">${img ? retrato(nome, img) : ''}<div><h2>${nome}</h2><p>${texto}</p><button class="forte" autofocus>${i < l.length - 1 ? 'Continuar' : 'Certo'}</button></div></div>`); $('#veu').classList.add('cena'); painel.querySelector('button').onclick = () => { bip(440, .05); if (++i < l.length) passo(); else { fechar(); olhar = null; document.body.classList.remove('cena'); fim?.(); } }; }; passo(); };
const escolher = (nome, img, texto, op) => { mostrar('fala', `<div class="fala${img ? '' : ' so'}">${img ? retrato(nome, img) : ''}<div><h2>${nome}</h2><p>${texto}</p><div class="linha">${op.map(([t, , f], i) => `<button data-o="${i}" ${f ? 'class="forte" autofocus' : ''}>${t}</button>`).join('')}</div></div></div>`); painel.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { fechar(); op[b.dataset.o][1](); }); };
/* árvore desenhada conforme o nível: cresce e dá frutos */
const arvoreSvg = (c, n) => { const s = .35 + n * .13; let f = ''; for (let i = 0; i < n * 2; i++) f += `<circle cx="${37 + cos(i * 2.4) * (8 + i * 1.6)}" cy="${34 + sin(i * 2.4) * (6 + i * 1.2)}" r="3.6" fill="${c}" stroke="#1d1b20"/>`; return `<svg viewBox="0 0 74 92" aria-hidden="true"><path d="M8 88q29-6 58 0" fill="none" stroke="#1d1b20" stroke-width="2"/><g transform="translate(37 88) scale(${n ? s + .1 : .3}) translate(-37 -88)"><path d="M33 88q3-22-1-36M42 88q-3-20 3-38" fill="none" stroke="#5d4331" stroke-width="5"/>${n ? `<path d="M37 8c18-4 32 10 28 26 6 14-8 24-22 20-12 6-34 2-34-16C6 22 18 8 37 8z" fill="#9cc06a" stroke="#1d1b20" stroke-width="2.4"/>${f}` : '<path d="M34 54q-8-8-12-16M44 52q8-8 9-16" fill="none" stroke="#5d4331" stroke-width="4"/>'}</g></svg>`; };
const telas = {
  arvore: () => {
    const o = alvoJ, agua = `Água da fonte: <b>${S.agua}</b> de 3`;
    if (o.tipo2 === 'ma') {
      const n = S.ma[o.i], c = S.corte[o.i], m = MAS[o.i], b = S.rank[m.contra] || 0, viva = enraizada(o.i);
      return topo(m.n, 'Obras da carne, Gálatas 5:19-21') + `<p>Cresce quando você ${m.t}.</p>${n ? `<p><b>Nível ${n} de 3. Você colhe:</b> ${m.c(n)}.</p>` : viva ? '<p><b>Os galhos caíram, mas a raiz está viva.</b> Ela rebrota com metade das faltas.</p>' : '<p>Está seca, e pode continuar assim.</p>'}${c ? `<p>Cicatrizes: ${c}. Tiram ${c * 2}% da sua vida máxima até a raiz sair.</p>` : ''}${viva ? `<div class="linha"><button class="forte" data-f="arrancar" ${b >= 5 ? '' : 'disabled'}>Arrancar pela raiz</button><button data-f="podar" ${n && S.agua ? '' : 'disabled'}>Podar os galhos</button></div><p class="nota">${b >= 5 ? `${F[m.contra].n} chegou ao nível máximo: a raiz pode sair.` : `Só sai pela raiz quando ${F[m.contra].n} chegar ao nível máximo (${b} de 5).`} Podar gasta 1 água e deixa cicatriz.</p>` : `<p class="nota">Árvore contrária: ${F[m.contra].n}.</p>`}<p class="nota">${agua}</p>`;
    }
    const f = F[o.k], r = S.rank[o.k] || 0, g = S.rega[o.k] || 0; return topo(f.n, f.p[0].toUpperCase() + f.p.slice(1)) + `<p>${f.d(r || 1)}</p>${r && r < 5 ? `<p class="nota">No próximo nível: ${f.d(r + 1)}</p>` : ''}<div class="linha"><button class="forte" data-f="cuidar" data-k="${o.k}" ${S.pontos && r < 5 ? '' : 'disabled'}>${r ? r < 5 ? `Cuidar (nível ${r} de 5)` : 'Plena' : 'Plantar'}</button>${r && r < 5 ? `<button data-f="regar" data-k="${o.k}" ${S.agua ? '' : 'disabled'}>Regar (${g} de 3)</button>` : ''}</div>${r ? `<div class="linha teclas3"><span>Usar na tecla</span>${frutosT().split('').map((t, i) => `<button data-f="vaga" data-k="${o.k}" data-i="${i}" class="${S.vaga[i] === o.k ? 'on' : ''}">${t}</button>`).join('')}</div>` : ''}<p class="nota">Cuidados: <b>${S.pontos}</b> (um por nível). ${agua}</p>`;
  },
  jardim: () => S.jardim ? topo('Jardim', `${h.fora ? 'Cada pessoa cuida do seu.' : 'Entre nele (J) para plantar e cuidar.'} Cuidados: <b>${S.pontos}</b>. Água da fonte: <b>${S.agua}</b> de 3`) + `<div class="arvores">${Object.entries(F).map(([k, f]) => { const r = S.rank[k] || 0; return `<div class="arvore">${arvoreSvg(f.c, r)}<div><h3>${f.n}</h3><p>${f.d(r || 1)}</p><div class="linha"><button data-f="cuidar" data-k="${k}" ${h.fora && S.pontos && r < 5 ? '' : 'disabled'}>${r ? r < 5 ? `Cuidar (${r}/5)` : 'Plena' : 'Plantar'}</button>${r ? frutosT().split('').map((t, i) => `<button data-f="vaga" data-k="${k}" data-i="${i}" class="${S.vaga[i] === k ? 'on' : ''}" aria-label="Usar ${f.n} na tecla ${t}">${t}</button>`).join('') : ''}</div></div></div>`; }).join('')}</div><div class="mas"><p>${MAS.some((_, i) => enraizada(i)) ? `Árvores más: ${MAS.map((m, i) => S.ma[i] ? `${m.n} ${S.ma[i]}` : S.corte[i] ? `${m.n} (raiz)` : '').filter(Boolean).join(', ')}.${cicatriz() ? ` As cicatrizes tiram ${cicatriz()}% da sua vida.` : ''}` : 'As 9 árvores más estão secas. Continue assim.'}</p></div>`
    : topo('Jardim', 'O portão está fechado. Primeiro vêm as águas do batismo.'),
  armadura: () => { const forja = dist(h, armeiro) < 7; return topo('Armadura primordial', `${forja ? 'Bezalel: escolha o que forjar.' : 'Fale com Bezalel para forjar.'} Você tem <b>${S.moedas}</b> moedas.`) + `<div class="estilos"><img src="img/espadas.jpg" alt="Três espadas a lápis: katana, cimitarra e sabre"><div><h3>O estilo da lâmina define o estilo de luta</h3><div class="linha">${Object.entries(ESTILOS).map(([k, e]) => `<button data-f="estilo" data-k="${k}" class="${S.estilo === k ? 'on' : ''}" ${forja || S.estilo === k ? '' : 'disabled'}>${e.n}: ${e.d.toLowerCase()}</button>`).join('')}</div></div></div><div class="pecas">${Object.entries(PECAS).map(([k, p]) => { const n = S.pecas[k] || 0, custo = preco(30 * n * (n + 1) / 2); return n ? `<div class="peca"><h3>${p.n} · ${p.de}</h3><p>Nível ${n}. ${p.d(n)}${k === 'espada' && S.angular ? '. Feita na pedra angular' : ''}</p>${n < 5 ? `<button data-f="forjar" data-k="${k}" data-c="${custo}" ${forja && S.moedas >= custo ? '' : 'disabled'}>Forjar por ${custo} moedas</button>` : '<p>Forja completa</p>'}<p class="nota">Suco: ${S.suco[k] ? `${F[S.suco[k]].n}. ${SUCO[S.suco[k]]}` : 'nenhum'}</p>${S.jardim ? `<button data-f="suco" data-k="${k}" ${forja ? '' : 'disabled'}>${S.suco[k] ? 'Trocar o suco' : 'Pôr suco de fruto'}</button>` : ''}</div>` : `<div class="peca falta"><h3>${p.n} · ${p.de}</h3><p>${p.onde}</p></div>`; }).join('')}</div>`; },
  suco: () => { const l = Object.keys(F).filter(k => S.rank[k] >= 2); return topo(`Suco: ${PECAS[alvoP].n}`, `Na forja, o suco de um fruto dá poder à peça. Custa ${preco(40)} moedas. Você tem <b>${S.moedas}</b>.`) + (l.length ? `<div class="pecas">${l.map(k => `<div class="peca"><h3>${F[k].n}</h3><p>${SUCO[k]}</p><button data-f="porsuco" data-k="${k}" ${S.moedas >= preco(40) && S.suco[alvoP] !== k ? '' : 'disabled'}>${S.suco[alvoP] === k ? 'Já está na peça' : 'Usar este'}</button></div>`).join('')}</div>` : '<p>Uma árvore precisa chegar ao nível 2 para dar suco. Cuide do jardim e volte.</p>') + '<div class="linha volta"><button data-f="armadura">Voltar à armadura</button></div>'; },
  versos: () => topo('Versículos decorados', '“Guardei a tua palavra no coração”, Salmos 119:11. Escolha um e declare com ' + versoT() + '.') + `<div class="pecas">${Object.entries(VERSOS).map(([k, v]) => { const sabe = k in S.decor, n = nivelVerso(k); return S.q < v.q ? `<div class="peca falta"><h3>${v.n} · ${v.ref}</h3><p>${v.onde}</p></div>` : `<div class="peca"><h3>${v.n} · ${v.ref}</h3><p class="verso">“${prova === k ? v.t.replace(v.falta, '_____') : v.t}.”</p>${sabe ? `<p>Nível ${n} de 3. ${v.d(n)}</p><button data-f="verso" data-k="${k}" class="${S.verso === k ? 'on' : ''}">${S.verso === k ? 'Escolhido' : 'Escolher'}</button>` : prova === k ? `<p>${errou ? 'Quase. Leia de novo e tente outra vez.' : 'Qual palavra falta?'}</p><div class="linha">${errou ? `<button data-f="provar" data-k="">Ler de novo</button>` : v.op.map(o => `<button data-f="palavra" data-k="${k}" data-r="${o}">${o}</button>`).join('')}</div>` : `<p>${v.d(1)}</p><button data-f="provar" data-k="${k}">Decorar</button>`}</div>`; }).join('')}</div>`,
  dom: () => { const p = TRIO[S.quem], n = nivelDom(), forja = dist(h, armeiro) < 7, c = preco(30 * n); return topo(p.n, `${p.povo} · ${ESTILOS[p.estilo].n}`) + `<h3>Dom: ${p.dom}, nível ${n} de 5</h3><p>${p.d(n)}</p>${n < 5 ? `<p class="nota">No próximo nível: ${p.d(n + 1)} Faltam ${DOMX[n] - S.domx} de experiência.</p><div class="linha volta"><button data-f="treinar" data-c="${c}" ${forja && S.moedas >= c ? '' : 'disabled'}>Treinar na escola: ${c} moedas</button></div>` : '<p class="nota">O dom está pleno.</p>'}<p class="nota">O dom já veio com você e cresce com o uso. ${forja ? '' : 'Para treinar, vá até Bezalel, na Escola dos Armeiros.'}</p>${S.preso || S.falsa ? `<p class="nota"><b>Correntes: ${S.preso} de 5.</b> Cada uma tira 6% da sua vida. Só a pena da Ave verdadeira liberta.</p>` : ''}`; },
  escolha: () => `<h2>Quem é você?</h2><p>Três aprendizes chegaram à Escola dos Armeiros, cada um de um povo de Shalém.</p><div class="trio">${Object.entries(TRIO).map(([k, p]) => `<button data-f="quem" data-k="${k}" class="${S.quem === k ? 'on' : ''}" aria-pressed="${S.quem === k}"><b>${p.n}</b><span>${p.povo} · ${ESTILOS[p.estilo].n.toLowerCase()}</span></button>`).join('')}</div><p>${TRIO[S.quem].hist}</p><p><b>Dom: ${TRIO[S.quem].dom}.</b> ${TRIO[S.quem].d(1)}</p><p class="nota">${ESTILOS[TRIO[S.quem].estilo].n}: ${ESTILOS[TRIO[S.quem].estilo].d.toLowerCase()}.</p><button class="forte" data-f="partir" autofocus>Começar com ${TRIO[S.quem].n}</button>`,
  padaria: () => topo('Marta, a padeira', `Pão quentinho. Você tem <b>${S.moedas}</b> moedas e <b>${S.pao}</b> pães.`) + `<div class="linha"><button data-f="pao" data-n="1" ${S.moedas >= preco(12) ? '' : 'disabled'}>1 pão por ${preco(12)} moedas</button><button data-f="pao" data-n="5" ${S.moedas >= preco(55) ? '' : 'disabled'}>5 pães por ${preco(55)} moedas</button></div>`,
  mapa: () => topo('Mapa de Shalém', 'O ponto vermelho é você. O losango laranja é a missão.') + '<canvas id="mapao" width="640" height="640"></canvas><div class="linha volta"><button data-f="sião">Voltar a Sião (B)</button></div>',
  pausa: () => topo('Opções', 'O jogo está em pausa. Ele salva sozinho neste navegador.') + `<div class="pausa"><button data-f="modo">Jogabilidade: ${clique ? 'por clique (como na v1)' : 'W A S D'}</button><button data-f="som">Som: ${som ? 'ligado' : 'desligado'}</button><button data-f="quali">Gráficos: ${NQ[qualidade]}</button><button data-f="zerar">Começar do zero</button></div>`,
};
const abrir = id => { if (id !== 'versos') { prova = null; errou = false; } mostrar(id, telas[id]()); if (id === 'mapa') desenharMapa($('#mapao'), 1); };
let certeza = 0, alvoP = null, prova = null, errou = false;
const festa = k => { const o = BOAS.find(o => o.k === k), i = MAS.findIndex(m => m.contra === k); plantar(o); if (S.rank[k] >= 5 && enraizada(i)) avisar(`${F[k].n} no nível máximo: ${MAS[i].n} já pode sair pela raiz`, 1); if (h.fora) solta(o.x, 2.5, o.z, F[k].c, 22, 3, 5); };
const acoes = {
  aba: d => abrir(d.k), sião: () => { fechar(); voltarCapital(); },
  fechar, cuidar: d => { S.pontos--; S.rank[d.k] = (S.rank[d.k] || 0) + 1; if (S.rank[d.k] === 1) { const i = S.vaga.indexOf(null); if (i >= 0) S.vaga[i] = d.k; } acorde(440, 660); festa(d.k); salvar(); abrir(aberto); },
  vaga: d => { const i = +d.i, j = S.vaga.indexOf(d.k), antes = S.vaga[i]; if (j >= 0) S.vaga[j] = i === j ? null : antes; if (i !== j) S.vaga[i] = d.k; salvar(); abrir(aberto); },
  regar: d => { S.agua--; S.rega[d.k] = (S.rega[d.k] || 0) + 1; bip(700, .3, 'sine', .05, 420); const o = BOAS.find(o => o.k === d.k); solta(o.x, 2.5, o.z, '#8fd8e8', 16, 2, 2); if (S.rega[d.k] >= 3) { S.rega[d.k] = 0; S.rank[d.k]++; acorde(440, 660, 880); festa(d.k); } salvar(); abrir(aberto); },
  arrancar: () => { const i = alvoJ.i; S.ma[i] = S.corte[i] = S.mac[i] = 0; plantar(alvoJ); solta(alvoJ.x, 1, alvoJ.z, '#ffe27a', 34, 6, 8); coluna(alvoJ.x, alvoJ.z, 1.6, '#fff4d0', 1.4); acorde(392, 523, 659, 784); avisar(`${MAS[i].n} saiu pela raiz. As cicatrizes sararam.`, 1); salvar(); abrir(aberto); },
  podar: () => { const i = alvoJ.i; S.agua--; S.ma[i]--; S.mac[i] = 0; S.corte[i] = min(3, S.corte[i] + 1); S.vida = min(S.vida, vidaMax()); plantar(alvoJ); solta(alvoJ.x, 1.5, alvoJ.z, '#4a2f52', 20, 4, 4); bip(240, .25, 'square', .04, 110); salvar(); abrir(aberto); },
  estilo: d => { if (S.estilo !== d.k) atitude(7); S.estilo = d.k; vestir(); salvar(); bip(900, .2, 'triangle', .05, 1300); abrir('armadura'); },
  forjar: d => { S.moedas -= +d.c; S.pecas[d.k]++; vestir(); salvar(); bip(900, .15, 'square', .03, 1400); abrir('armadura'); },
  pao: d => { const n = +d.n; S.moedas -= preco(n > 1 ? 55 : 12); S.pao += n; salvar(); bip(600, .1); abrir('padaria'); },
  armadura: () => abrir('armadura'), suco: d => { alvoP = d.k; abrir('suco'); }, porsuco: d => { S.moedas -= preco(40); S.suco[alvoP] = d.k; S.vida = min(S.vida, vidaMax()); S.en = min(S.en, enMax()); salvar(); bip(500, .4, 'sine', .05, 900); abrir('armadura'); },
  provar: d => { prova = d.k || null; errou = false; abrir('versos'); }, palavra: d => { if (d.r === VERSOS[d.k].falta) { S.decor[d.k] = 0; S.verso = d.k; prova = null; acorde(523, 659, 784); salvar(); } else { errou = true; bip(200, .2); } abrir('versos'); }, verso: d => { S.verso = d.k; salvar(); abrir('versos'); },
  treinar: d => { S.moedas -= +d.c; ganharDom(150); salvar(); bip(900, .15, 'square', .03, 1400); abrir('dom'); },
  quem: d => { S.quem = d.k; S.estilo = TRIO[d.k].estilo; vestir(); bip(600, .08); abrir('escolha'); painel.querySelector(`[data-k=${d.k}]`)?.focus(); }, partir: () => { salvar(); fechar(); abertura(); },
  modo: () => { mudarModo(); abrir('pausa'); }, som: () => { som = !som; abrir('pausa'); }, quali: () => { qualidade = (qualidade + 1) % 4; if (qualidade) grau = qualidade - 1; ajustar(); abrir('pausa'); },
  zerar: (d, b) => { if (!certeza) { certeza = 1; b.textContent = 'Clique de novo para apagar o progresso'; setTimeout(() => certeza = 0, 4000); return; } certeza = 0; preparar({}); salvar(); fechar(); escolherHeroi(); },
};
painel.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) acoes[b.dataset.f](b.dataset, b); });
$('#menus').addEventListener('click', e => { const b = e.target.closest('[data-abre]'); if (!b || pausado) return; b.dataset.abre === 'jardim' ? (h.fora ? sairJardim() : entrarJardim()) : abrir(b.dataset.abre); });
const avisar = (t, g) => { const d = document.createElement('div'), a = $('#avisos'); d.textContent = t; if (g) d.className = 'grande'; if ([...a.children].some(c => c.textContent === t)) return; a.append(d); while (a.children.length > 4) a.firstChild.remove(); setTimeout(() => d.remove(), g ? 3800 : 2400); };

/* ───────── 11 · HUD ───────── */
const I = { // ícones em traço de caneta
  amor: '<path d="M16 27C4 18 5 8 11 8c3 0 5 3 5 5 0-2 2-5 5-5 6 0 7 10-5 19z"/><path d="M24 24l5 3M26 19h5"/>', alegria: '<path d="M6 22l9-9-2-5 14 4-10 13-3-5z"/><path d="M3 14h6M2 19h4"/>', paz: '<path d="M3 16q13-14 26 0-13 14-26 0z"/><circle cx="16" cy="16" r="4"/><path d="M16 3v3M7 5l2 3M25 5l-2 3"/>', paciencia: '<path d="M16 4l11 4c0 10-4 17-11 20C9 25 5 18 5 8z"/><path d="M16 10v12"/>', benignidade: '<path d="M12 5h8v7h7v8h-7v7h-8v-7H5v-8h7z"/>',
  bondade: '<circle cx="16" cy="16" r="5"/><path d="M16 3v5M16 24v5M3 16h5M24 16h5M7 7l3 3M22 22l3 3M25 7l-3 3M10 22l-3 3"/>', mansidao: '<path d="M7 25c0-8 1-14 5-19l5 3-3 6c6-3 12-1 12 5 0 5-5 7-10 7z"/>', dominio: '<path d="M4 7q7-3 12 1 5-4 12-1v18q-7-3-12 1-5-4-12-1zM16 8v18"/>', clamar: '<path d="M16 27c-5 0-7-4-7-9V8c0-2 3-2 3 0v7M16 27c5 0 7-4 7-9V8c0-2-3-2-3 0v7M12 15q4 3 4 12q0-9 4-12"/><path d="M16 3v5M10 3l1 3M22 3l-1 3"/>', falsa: '<path d="M5 28C8 16 14 7 27 4c1 11-5 19-17 20M5 28L20 12M12 17l1-5M15 22l6 0"/>', verso: '<path d="M4 7q7-3 12 1 5-4 12-1v18q-7-3-12 1-5-4-12-1zM16 8v18M8 12h4M8 16h4M20 12h4M20 16h4"/>', fidelidade: '<path d="M9 20c-4 0-5-5-2-6 0-4 5-5 7-3 3-3 8-1 8 2 4 0 4 6 1 7zM10 20v6M20 20v6"/><path d="M23 11c1-3 5-2 5 1s-2 4-4 4"/>', pena: '<path d="M5 28C8 16 14 7 27 4c1 11-5 19-17 20M5 28L20 12M12 17l1-5M15 22l6 0"/>', pao: '<path d="M4 18c0-7 6-10 12-10s12 3 12 10c0 5-4 6-12 6S4 23 4 18z"/><path d="M11 11l2 4M16 10l2 4M21 11l1 4"/>', nada: '<circle cx="16" cy="16" r="9" stroke-dasharray="3 4"/>' };
const svg = (k, c = 'none') => `<svg viewBox="0 0 32 32" fill="${c}" stroke="#1d1b20" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;
const golpes = $('#golpes'); golpes.innerHTML = ['Q', 'E', 'R', 'C', '1', 'Dir', '2'].map((t, i) => `<button class="golpe" data-i="${i}"><b></b><kbd>${t}</kbd><u></u><s hidden></s></button>`).join('');
golpes.addEventListener('click', e => { const b = e.target.closest('.golpe'); if (!b || pausado) return; const ok = rato.ok; rato.ok = false; const i = +b.dataset.i; i < 3 ? usarFruto(i) : [clamar, comer, declarar, usarFalsa][i - 3](); rato.ok = ok; tela.focus(); });
const botoes = [...golpes.children].map(b => ({ b, i: b.querySelector('b'), u: b.querySelector('u'), s: b.querySelector('s'), k: '' }));
const por = (el, t) => { if (el.textContent !== String(t)) el.textContent = t; };
const lugar = () => { if (h.fora) return 'Seu jardim'; const b = bioma(h.x, h.z); return seguro(h) ? 'Sião, a capital' : hypot(h.x - PORTAO.x, h.z - PORTAO.z) < 24 ? "Hell's Gate" : b.n > .5 ? 'Montanhas de cinza' : doLago(h.x, h.z) < LAGO.r * 1.25 ? 'Águas do batismo' : b.o > .5 ? 'Floresta dos Lobos' : b.l > .5 ? 'Ruínas Ocultas' : 'Campos de Shalém'; };
const fundoMapa = (() => { const c = document.createElement('canvas'); c.width = c.height = 240; const g = c.getContext('2d'), d = g.createImageData(240, 240), K = { g: [150, 180, 96], o: [214, 142, 66], l: [212, 194, 154], n: [92, 78, 84], a: [98, 178, 188], t: [214, 182, 132], v: [226, 204, 164] };
  for (let j = 0; j < 240; j++) for (let i = 0; i < 240; i++) { const x = i * 2 - LADO, z = j * 2 - LADO, y = chao(x, z), b = bioma(x, z); let k = K.g; if (b.l > .5) k = K.l; if (b.o > .5) k = K.o; if (b.n > .5) k = K.n; if (doCaminho(x, z) < 2.4) k = K.t; if (hypot(x, z) < 22) k = K.v; if (y < AGUA) k = K.a; const s = 1 + clamp((chao(x - 2, z - 2) - y) * -.12, -.25, .2), q = (j * 240 + i) * 4; d.data[q] = k[0] * s; d.data[q + 1] = k[1] * s; d.data[q + 2] = k[2] * s; d.data[q + 3] = 255; } g.putImageData(d, 0, 0); return c; })();
const metaMissao = () => { const m = missao(); return h.fora || !m || (m.aqui && S.qe === 2) ? null : S.qe === 1 ? m.ache() : m.dono; };
const desenharMapa = (c, tudo) => {
  const g = c.getContext('2d'), w = c.width, e = tudo ? w / 480 : 1.35, eu = h.fora || h, cx0 = tudo ? 0 : h.x, cz0 = tudo ? 0 : h.z, X = x => (x - cx0) * e + w / 2, Z = z => (z - cz0) * e + w / 2; g.fillStyle = '#5c4e54'; g.fillRect(0, 0, w, w); g.drawImage(fundoMapa, X(-LADO), Z(-LADO), 480 * e, 480 * e);
  const pt = (o, c2, r) => { g.fillStyle = c2; g.beginPath(); g.arc(X(o.x), Z(o.z), r, 0, 7); g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#1d1b20'; g.stroke(); };
  if (!tudo) for (const i of ins) if (!i.morto && visivel(i) && dist(i, h) < 60) pt(i, '#3d2c4e', i.chefe ? 6 : 3); for (const n of [...NPCS, ...COLEGAS, ...realeza(), ...CATIVOS.filter(livre)]) if (n.k !== S.quem || !n.k) pt(n, n === LARKIN ? '#e0b43c' : '#3f66c4', tudo ? 5 : 4); if (S.ave) for (const c of presos()) pt(c, '#a77fd0', tudo ? 5 : 4); for (const o of OVELHAS) if (!S.ov[o.i]) pt(o, '#fff', tudo ? 5 : 4);
  const m = metaMissao(); if (m) { let x = X(m.x), z = Z(m.z); if (!tudo) { const dx = x - w / 2, dz = z - w / 2, d = hypot(dx, dz), R = w / 2 - 13; if (d > R) { x = w / 2 + dx / d * R; z = w / 2 + dz / d * R; } } g.save(); g.translate(x, z); g.rotate(PI / 4); g.fillStyle = '#ee7f22'; g.fillRect(-6, -6, 12, 12); g.strokeRect(-6, -6, 12, 12); g.restore(); }
  if (tudo) { g.font = '24px "Patrick Hand SC",cursive'; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = '#f4efe4'; g.fillStyle = '#1d1b20'; for (const [t, x, z] of [['Sião', 0, -26], ['Floresta dos Lobos', -135, -70], ['Ruínas Ocultas', 145, -84], ["Hell's Gate", 10, -204], ['Águas do batismo', 44, 190], ['Campos de Shalém', -60, 110]]) { g.strokeText(t, X(x), Z(z)); g.fillText(t, X(x), Z(z)); } }
  g.save(); g.translate(X(eu.x), Z(eu.z)); g.rotate(-eu.dir); g.fillStyle = '#d63f4c'; g.beginPath(); g.moveTo(0, 9); g.lineTo(6, -6); g.lineTo(-6, -6); g.closePath(); g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke(); g.restore();
};
const NB = { graca: 'Graça', palavra: 'Hebreus 4:12', refugio: 'Salmos 46:1', fidelidade: 'Cordeiro', voo: 'Voo', falsa: 'Pena escura', alegria: 'Alegria', paciencia: 'Paciência', mansidao: 'Mansidão', pena: 'Pena Incandescente', marcas: 'Marcas da pena' };
const atualizarHud = () => {
  const vm = vidaMax(), em = enMax(), q = $('#nivel b'); por(q, S.nv);
  const barra = (s, v) => $(s).style.transform = `scaleX(${clamp(v, 0, 1)})`; barra('.vida i', S.vida / vm); barra('.energia i', S.en / em); barra('.xp i', S.xp / xpPara(S.nv)); por($('.vida em'), `${Math.ceil(S.vida)} / ${vm}`); por($('.energia em'), `${floor(S.en)} / ${em}`);
  botoes.forEach((o, i) => {
    const k = i < 3 ? S.vaga[i] : ['clamar', 'pao', 'verso', 'falsa'][i - 3], tem = i < 3 ? !!k : [true, S.pao > 0, !!S.verso, S.falsa][i - 3], ch = (k || 'nada') + tem + (i === 5 ? S.verso : ''); if (i === 6) o.b.hidden = !S.falsa;
    if (o.k !== ch) { o.k = ch; const v = VERSOS[S.verso]; o.i.innerHTML = svg(k || 'nada', i < 3 ? k ? F[k].c + '99' : 'none' : ['#ffe0a6', '#e9c08a', v ? v.cor + '99' : 'none', '#a77fd0'][i - 3]); o.b.classList.toggle('vazio', !tem); o.b.title = i < 3 ? k ? `${F[k].n}: ${F[k].p}` : 'Vazio: plante no jardim' : ['Clamar por ajuda: a Ave responde como quer', 'Pão: recupera vida', v ? `${v.ref}: ${v.n.toLowerCase()} (${versoT().replace(/^[ao] /, '')})` : 'Decore um versículo (V)', 'Pena escura'][i - 3]; o.b.setAttribute('aria-label', o.b.title); }
    por(o.u, i === 4 ? S.pao : i === 5 && S.verso ? nivelVerso(S.verso) : i < 3 && k ? S.rank[k] : ''); const cd = h.cd[k] || 0; o.s.hidden = cd <= 0; if (cd > 0) { por(o.s, Math.ceil(cd)); o.s.style.setProperty('--g', cd / (h.max?.[k] || 1) * 360 + 'deg'); } o.b.classList.toggle('sem', i < 3 && !!k && S.en < custo(k)); });
  por($('#menus sup'), S.jardim && S.pontos ? S.pontos : ''); por($('#lugar'), h.fora ? `Seu jardim · água ${S.agua} de 3` : `${lugar()} · ${S.moedas} moedas`);
  por($('#menus [data-abre=jardim] b'), h.fora ? 'Sair' : 'Jardim'); const m = missao(); por($('#missao h2'), h.fora ? 'Seu jardim' : m ? m.n : 'Mundo aberto'); por($('#missao p'), h.fora ? S.pontos ? `Você tem ${S.pontos} ${S.pontos > 1 ? 'cuidados' : 'cuidado'}. Chegue numa árvore boa e aperte F.` : 'Chegue numa árvore e aperte F para regar ou podar. J volta ao Reino.' : !m ? S.ave && presos().length ? `Há gente presa pelas penas falsas. Chegue perto e clame (C) por ela (${S.livres.length} de ${CATIVOS.length}).` : 'Explore, forje a armadura e cuide do jardim.' : S.qe === 0 ? `Fale com ${m.dono.nome}, em Sião` : S.qe === 2 && !m.aqui ? `Volte e fale com ${m.dono.nome}` : `${m.faz.call ? m.faz() : m.faz}${m.meta > 1 ? ` (${S.qn} de ${m.meta})` : ''}. ${m.ref}`);
  const ch = !h.fora && [falsaAve, chefe].find(c => c.bravo && !c.morto); $('#chefe').hidden = !ch; if (ch) { por($('#chefe b'), ch.n); barra('#chefe i', ch.vida / ch.max); }
  const ef = Object.keys(NB).filter(buf).map(k => `<span style="--c:${F[k]?.c || '#ee7f22'}">${NB[k]} ${Math.ceil(h.bufs[k].t)}s</span>`).join(''); if ($('#efeitos').dataset.h !== ef) { $('#efeitos').dataset.h = ef; $('#efeitos').innerHTML = ef; } h.fora ? mapaJardim($('#mini')) : desenharMapa($('#mini'));
};
const tinta = $('#tinta'), tx = tinta.getContext('2d');
const escrever = (t, x, y, g, c) => { tx.font = `${g}px "Patrick Hand SC",cursive`; tx.lineWidth = 4; tx.strokeText(t, x, y); tx.fillStyle = c; tx.fillText(t, x, y); };
const desenharTinta = t => {
  tx.clearRect(0, 0, LW, LH); if (!jogando) return; tx.textAlign = 'center'; tx.strokeStyle = '#1d1b20'; tx.lineJoin = 'round';
  if (!h.fora) for (const e of ins) { if (e.morto || !e.g.visible || e.chefe) continue; const f = foco?.o === e; if (!e.bravo && !f && e.vida >= e.max) continue; const p = naTela(e.x, e.g.position.y + e.alt, e.z), w = 54; tx.fillStyle = '#1d1b20'; tx.fillRect(p.x - w / 2 - 2, p.y - 2, w + 4, 9); tx.fillStyle = '#d63f4c'; tx.fillRect(p.x - w / 2, p.y, w * clamp(e.vida / e.max, 0, 1), 5); if (f || h.alvo === e) escrever(`${e.n} · ${e.nv}`, p.x, p.y - 7, 18, '#f4efe4'); if (e.calmo > 0) escrever('em paz', p.x, p.y - 24, 16, '#bfe4ff'); }
  const m = missao(); for (const c of coisas()) { if (dist(c, h) > 38) continue; const p = naTela(c.x, chao(c.x, c.z) + c.alt, c.z); const r = c.k ? S.rank[c.k] || 0 : 0; if (c.tipo === 'npc' || foco?.o === c || c.tipo2 === 'boa') escrever(c.nome + (r ? ` ${r}` : ''), p.x, p.y, foco?.o === c ? 22 : 18, '#f4efe4'); if (m && m.dono === c && S.qe !== 1 && !(m.aqui && S.qe === 2)) escrever(S.qe ? '?' : '!', p.x, p.y - 22 + (calmo ? 0 : sin(t * 4) * 3), 44, '#ffb04a'); }
  if (m && S.q === 1 && S.qe === 1) { const p = naTela(aguas.x, AGUA + 1.5, aguas.z); if (p.ok && dist(aguas, h) < 40) escrever('Entre nas águas', p.x, p.y, 22, '#dff4ff'); }
  const a = metaMissao(); if (a && dist(a, h) > 16 && !h.morto) { const g = atan2(a.x - h.x, a.z - h.z), p = naTela(h.x + sin(g) * 3.4, h.y + .2, h.z + cos(g) * 3.4), q = naTela(h.x + sin(g) * 4.4, h.y + .2, h.z + cos(g) * 4.4), r = atan2(q.y - p.y, q.x - p.x); tx.save(); tx.translate(p.x, p.y); tx.rotate(r); tx.beginPath(); tx.moveTo(15, 0); tx.lineTo(-7, 9); tx.lineTo(-2, 0); tx.lineTo(-7, -9); tx.closePath(); tx.lineWidth = 3; tx.stroke(); tx.fillStyle = '#ee7f22'; tx.fill(); tx.restore(); }
  if (!toque && !h.fora && h.mira && !h.mira.morto) { const e = h.mira, p = naTela(e.x, chao(e.x, e.z) + .1, e.z), q = naTela(e.x + e.r + .7, chao(e.x, e.z) + .1, e.z), w = abs(q.x - p.x); tx.beginPath(); tx.ellipse(p.x, p.y, w, w * .62, 0, 0, 7); tx.lineWidth = 6; tx.strokeStyle = '#1d1b20'; tx.stroke(); tx.lineWidth = 3; tx.strokeStyle = '#ff5a5a'; tx.stroke(); tx.strokeStyle = '#1d1b20'; }
  if (!toque && !pausado && !h.morto) { const c = aoLado(); if (c) { const p = naTela(c.x, chao(c.x, c.z) + c.alt, c.z); if (c.tipo !== 'npc' && c.tipo2 !== 'boa' && foco?.o !== c) escrever(c.nome, p.x, p.y, 18, '#f4efe4'); escrever('F', p.x, p.y + 24, 24, '#ffd76a'); } }
  for (const l of letras) { const p = naTela(l.x, l.y + l.t * 1.8, l.z); if (!p.ok) continue; tx.globalAlpha = 1 - smooth(.5, .9, l.t); escrever(l.txt, p.x, p.y, l.g, l.c); } tx.globalAlpha = 1;
  if (h.morto) { tx.fillStyle = '#1d1b2099'; tx.fillRect(0, 0, LW, LH); escrever('Você caiu, mas não ficou só', LW / 2, LH / 2, 40, '#f4efe4'); }
};

/* ───────── 12 · laço principal ───────── */
const NQ = ['automático', 'leve', 'médio', 'bonito']; let qualidade = 0, grau = 2, media = 16, lento = 0, folga = 0;
const ajustar = () => { const r = [.66, .85, 1][grau]; LW = innerWidth; LH = innerHeight; render.setPixelRatio(r * min(devicePixelRatio, grau > 1 ? 1.25 : 1)); render.setSize(LW, LH, false); sol.castShadow = grau > 0; tinta.width = LW; tinta.height = LH; camera.aspect = LW / LH; camera.fov = LW < LH ? 52 : 38; camera.updateProjectionMatrix(); };
addEventListener('resize', ajustar);
const cam = { x: h.x, y: 0, z: h.z }, K1 = new T.Color('#cfe3e6'), K2 = new T.Color('#6b3f38'), K3 = new T.Color('#f7d8c8'), L1 = new T.Color('#ffe3b4'), L2 = new T.Color('#ff9a62'), C1 = new T.Color('#c4dcff'), C2 = new T.Color('#a8788a');
let tempo = 0, tHud = 0;

const usar = p => p.tipo === 'npc' ? conversar(p) : p.tipo === 'bau' ? abrirBau(p) : p.tipo === 'ovelha' ? chamar(p) : p.fn(p);
const aoLado = () => { let m = null, md = 9; for (const c of coisas()) { const d = dist(c, h) - (c.alc || 2.8); if (d < .9 && d < md) { md = d; m = c; } } return m; };
const passoHeroi = dt => {
  for (const k in h.cd) h.cd[k] = max(0, h.cd[k] - dt);
  for (const k in h.bufs) { const b = h.bufs[k]; if (!b) continue; if (k === 'voo' && !h.fora && chao(h.x, h.z) < AGUA - .7) b.t = max(b.t, .1); if ((b.t -= dt) <= 0) { delete h.bufs[k]; if (k === 'pena') { h.bufs.marcas = { t: 8 }; S.vida = max(1, S.vida * .75); S.en *= .3; avisar('A pena se apaga. O corpo sente as marcas.'); bip(300, .7, 'sine', .06, 80); } } }
  if (h.morto) { if ((h.morto -= dt) <= 0) { h.morto = 0; h.x = 6; h.z = 5; S.vida = vidaMax(); S.en = enMax(); h.combate = 0; coluna(h.x, h.z, 1.5, '#fff', 1); salvar(); } H.rotation.x = lerp(H.rotation.x, -1.45, min(1, dt * 7)); return; } H.rotation.x = 0;
  h.combate -= dt; revelar -= dt; h.atk -= dt; const sg = seguro(h); S.vida = min(S.vida, vidaMax()); if (h.combate > 0) S.vida = min(vidaMax(), S.vida + vidaMax() * dt * .003 * sucos('benignidade')); if (!buf('marcas') && S.vida < vidaMax()) S.vida = min(vidaMax(), S.vida + vidaMax() * dt * (sg ? .08 : h.combate <= 0 ? .02 : .003) * (buf('pena') ? 6 : 1)); S.en = min(enMax(), S.en + dt * (3.2 + S.nv * .25) * (sg ? 3 : 1) * (buf('paciencia') ? 3 : 1));
  if (h.volta > 0 && (h.volta -= dt) <= 0) { if (h.ordem) h.volta = 0; else { solta(h.x, h.y + 1, h.z, '#8fc4e8', 20); OVELHAS.forEach(o => { if (o.segue) { o.x = 5; o.z = 9; } }); h.x = 4; h.z = 8; cam.x = h.x; cam.z = h.z; coluna(h.x, h.z, 1.5, '#8fc4e8', 1); h.volta = 0; } }
  if (segura && toque) { tNova -= dt; if (tNova <= 0) { tNova = .08; ordenar(false); } } else if (segura) atacar();
  let v = 0, ax = 0, az = 0, [mx, mz] = rumo(); const ml = hypot(mx, mz); if (ml) { mx /= ml; mz /= ml; h.ordem = null; h.volta = 0; } const o = h.ordem;
  if (buf('dash')) { const b = h.bufs.dash; for (let i = 0; i < 3; i++) mover(h, b.dx, b.dz, (b.v || 42) * dt / 3); h.dir = atan2(b.dx, b.dz); solta(h.x, h.y + .8, h.z, b.v ? '#f4efe4' : '#ffc27a', b.v ? 1 : 2, 2, 1); }
  else {
    if (h.golpe > 0) { const E = ESTILOS[S.estilo], antes = h.golpe; if (h.avanca > 0 && antes < .5) { const p = min(h.avanca, 10 * dt); mover(h, sin(h.dir), cos(h.dir), p); h.avanca -= p; } h.golpe += dt * 3.2 * E.vel; if (antes < .5 && h.golpe >= .5) estocar(); if (h.golpe >= 1) h.golpe = 0; if (h.alvo) h.dir = girar(h.dir, atan2(h.alvo.x - h.x, h.alvo.z - h.z), dt * 14); }
    if (ml) { v = h.golpe > 0 ? .5 : 1; ax = mx; az = mz; }
    else if (h.golpe <= 0 && o) {
      const p = o.t === 'atacar' ? o.e : o.t === 'usar' ? o.o : o, d = dist(p, h);
      if (o.t === 'atacar') { h.alvo = o.e; const E = ESTILOS[S.estilo]; if (o.e.morto || !visivel(o.e)) h.ordem = null; else if (d < E.alc + o.e.r) { h.dir = girar(h.dir, atan2(p.x - h.x, p.z - h.z), dt * 14); if (h.atk <= 0) { h.golpe = .001; h.avanca = 0; h.atk = .75 / E.vel; h.combate = 4; } } else v = 1; }
      else if (o.t === 'usar') { if (d < (p.alc || 2.8)) { h.ordem = null; usar(p); } else v = 1; } else if (d < .35) h.ordem = null; else v = 1;
      if (v) { ax = (p.x - h.x) / d; az = (p.z - h.z) / d; }
    } else if (toque && h.golpe <= 0 && h.combate > 0) { const e = ins.filter(e => !e.morto && e.bravo && visivel(e) && dist(e, h) < 5).sort((a, b) => dist(a, h) - dist(b, h))[0]; if (e) h.ordem = { t: 'atacar', e }; }
  }
  if (v) { const vel = velocidade() * v, x = h.x, z = h.z; if (h.golpe <= 0) h.dir = girar(h.dir, atan2(ax, az), dt * 15); mover(h, ax, az, ml ? vel * dt : min(vel * dt, max(.02, dist(o.t === 'atacar' ? o.e : o.t === 'usar' ? o.o : o, h)))); if (!ml) { h.preso = hypot(h.x - x, h.z - z) < vel * dt * .2 ? h.preso + dt : 0; if (o.t === 'andar') { const d = dist(o, h); if (d < (o.md ?? 1e9) - .05) { o.md = d; o.tm = 0; } else if ((o.tm += dt) > 1.5) h.ordem = null; } if (h.preso > .5) { h.preso = 0; h.ordem = null; } } h.ph += dt * vel * 1.45; }
  h.anda = lerp(h.anda, v ? 1 : 0, min(1, dt * 12));
  const pas = floor(h.ph / PI); if (v && pas !== h.pas && !buf('voo')) { h.pas = pas; if (!h.fora && h.y < AGUA + .1) { anel(h.x, h.z, .2, 1.5, '#e4fffb', .7); for (let i = 0; i < 4; i++) brilha(h.x, AGUA + .1, h.z, '#bff5f0', .3, .35, (random() - .5) * 3, 2 + random() * 1.5, (random() - .5) * 3); } else brilha(h.x - sin(h.dir) * .3, h.y + .12, h.z - cos(h.dir) * .3, '#5a4c36', .9, .35, (random() - .5) * .6, .7, (random() - .5) * .6, 0); }
  if (buf('pena')) { if (random() < dt * 26) solta(h.x, h.y + 1.2, h.z, random() < .5 ? '#ff8a2a' : '#ffd27a', 1, 2, 3); if ((h.queima = (h.queima || 0) - dt) <= 0) { h.queima = .5; for (const e of alvos(h.x, h.z, 3.6)) ferir(e, ataque() * .25); } }
  if (!h.fora && S.q === 1 && S.qe === 1 && doLago(h.x, h.z) < LAGO.r * 1.2 && h.y < AGUA - .2) { h.ordem = null; segura = false; progresso('aguas'); }
};
/* quem não está de acordo com a própria arma se fere ao guardá-la: aqui, o acordo é o estado do jardim */
const guardarLamina = () => { const e = espinhos(); if (!h.lutou) return; h.lutou = false; if (e < 4 || h.morto || h.fora) return; const n = Math.round(min(S.vida - 1, vidaMax() * e * .01)); if (n < 1) return; S.vida -= n; texto(h, n, '#c06ad0', 24); avisar('A lâmina te feriu ao voltar para o coração. Cuide das árvores más.'); };
const passo = dt => {
  tempo += dt; passoHeroi(dt); h.y = chao(h.x, h.z);
  /* a arma do coração: a lâmina só aparece na batalha */
  const arma = !S.jardim || h.combate > 0 || h.golpe > 0; if (arma !== espada.visible) { espada.visible = arma; if (S.jardim) { solta(h.x, h.y + 1.3, h.z, '#ff9a3a', arma ? 14 : 6, 3, 3); arma ? bip(500, .25, 'triangle', .04, 1100) : guardarLamina(); } } if (h.combate <= 0) h.lutou = false;
  moverCordeiro(dt, tempo); passoAve(dt); passoJardim(dt); if (!h.fora) { for (const e of ins) pensar(e, dt); moverOvelhas(dt, tempo); moverLivres(dt, tempo); passoHistoria(); }
  for (let i = projs.length; i--;) { const p = projs[i]; p.t -= dt; p.x += p.dx * p.v * dt; p.z += p.dz * p.v * dt; p.m.position.set(p.x, chao(p.x, p.z) + p.y, p.z); if (p.bate) { for (const e of ins) if (!e.morto && !p.vistos.has(e) && hypot(e.x - p.x, e.z - p.z) < p.r + e.r) { p.vistos.add(e); p.bate(e); } } else if (hypot(h.x - p.x, h.z - p.z) < .95) { ferirHeroi(p.dano, p.de, 1); p.t = 0; } if (p.t <= 0) { cena.remove(p.m); p.m.material.dispose(); projs.splice(i, 1); } }
  moverFx(dt); if ((guardando += dt) > 6) { guardando = 0; if (!h.morto) salvar(); }
};
const desenhar = (dt, t) => {
  h.y = chao(h.x, h.z); h.alto = lerp(h.alto || 0, buf('voo') ? 2.1 : 0, min(1, dt * 7)); H.position.set(h.x, h.y + h.alto + (buf('voo') ? sin(t * 12) * .09 : 0), h.z);
  MENSAGEIRO.g.visible = !h.fora && temMensageiro(); for (const c of CATIVOS) c.g.visible = !h.fora && ativo(c) && dist(c, h) < 55; animarPraca(dt, t); const cel = buf('pena'); if (cel !== h.cel) { h.cel = cel; for (const [m, k] of [[elmo3d, 'elmo'], [escudo3d, 'escudo'], [couraca3d, 'couraca']]) { m.material = cel ? matCeleste : MAT; m.visible = cel || !!S.pecas[k]; } }
  H.rotation.y = h.dir; animar(H, h.ph, h.anda, h.golpe, t); const voa = buf('voo'), pen = buf('pena'); h.asa = lerp(h.asa || 0, pen || voa ? 1 : 0, min(1, dt * 10)); asaD.visible = asaE.visible = h.asa > .06;
  if (asaD.visible) { if (pen || voa) asaD.geometry = asaE.geometry = pen ? asaGeo : asaAmor; const a = voa ? sin(t * 12) * .62 + .12 : sin(t * 7) * .35, s = h.asa * (voa ? 1.2 : 1); asaD.scale.set(s, s, s); asaE.scale.set(-s, s, s); asaD.rotation.set(0, lerp(1.3, voa ? .25 : .5, h.asa), a); asaE.rotation.set(0, -asaD.rotation.y, -a); }
  if (voa && !h.morto) { H.rotation.x = .12 + .4 * h.anda; H.pE.rotation.x = .35 + sin(t * 5) * .12; H.pD.rotation.x = .55 - sin(t * 5) * .12; if (h.golpe <= 0) { H.bE.rotation.set(.35, 0, .55); H.bD.rotation.set(.35, 0, -.55); } if (!pausado && random() < dt * 18) { const s = random() < .5 ? 1 : -1, l = .8 + random() * 1.9; brilha(h.x + cos(h.dir) * l * s, h.y + h.alto + 1.6, h.z - sin(h.dir) * l * s, random() < .6 ? '#fff4f6' : '#ffb3c2', .36, .9, (random() - .5), -.3, (random() - .5), 1.4); } }
  if (voo > 0 && !pausado) voo -= dt; ave.visible = voo > 0 || !jogando; if (ave.visible) { const a = t * 1.1, r = jogando ? 6 : 9, y = jogando ? 5.5 + max(0, voo - 5.5) * 8 + max(0, 1.2 - voo) * 12 : 8; ave.position.set(h.x + cos(a) * r + (jogando ? 0 : 5), h.y + y, h.z + sin(a) * r - (jogando ? 0 : 4)); ave.rotation.set(0, -a, .25); const f = sin(t * 6) * .55; ave.a.rotation.set(0, 0, f); ave.b.rotation.set(0, 0, -f); ave.cauda.forEach((c, i) => { c.rotation.x = sin(t * 3 + i * .9) * .16; c.rotation.z = sin(t * 2.2 + i) * .12; }); if (!pausado && random() < dt * 34) brilha(ave.position.x + (random() - .5) * 1.6, ave.position.y - .2, ave.position.z + (random() - .5) * 1.6, random() < .5 ? '#ffb04a' : '#ff6a1c', .3 + random() * .4, .8 + random() * .6, 0, -.4, 0, 1); }
  agua.position.y = AGUA + sin(t * .8) * .06; animarJardim(dt, t); const n = h.fora ? 0 : bioma(h.x, h.z).n; h.fora ? cena.fog.color.copy(K3) : cena.fog.color.lerpColors(K1, K2, n); cena.background.copy(cena.fog.color); sol.color.lerpColors(L1, L2, n); ceu.color.lerpColors(C1, C2, n);
  const s = min(1, dt * 7), capa = !jogando; const oo = olhar || h; cam.x = lerp(cam.x, oo.x, s); cam.z = lerp(cam.z, oo.z, s); cam.y = lerp(cam.y, olhar ? chao(olhar.x, olhar.z) + (LW > 760 ? .2 : 0) : h.y, s); zoomA = lerp(zoomA, capa ? 26 : olhar ? olhar.zoom || 15 : aberto === 'escolha' ? 9 : zoom, min(1, dt * 6)); const inc = lerp(.72, .98, (zoomA - 13) / 21) - (capa ? .32 : 0); tremor = max(0, tremor - dt * 1.6); const tr = calmo ? 0 : tremor * .6, alvoLado = capa && LW > 900 ? -7 : aberto === 'arvore' && LW > 760 ? 4.5 : aberto === 'escolha' && LW > 760 ? 2 : 0, lado = capa ? alvoLado : (cam.lado = lerp(cam.lado || 0, alvoLado, min(1, dt * 6)));
  camera.position.set(cam.x + lado + (random() - .5) * tr, cam.y + 1 + sin(inc) * zoomA + (random() - .5) * tr, cam.z + cos(inc) * zoomA); camera.lookAt(cam.x + lado, cam.y + (aberto === 'escolha' && LW <= 760 ? -1.6 : olhar ? LW > 760 ? -.6 : -1.6 : 1), cam.z); camera.updateMatrixWorld();
  sol.target.position.set(Math.round(cam.x), cam.y, Math.round(cam.z) - 3); sol.position.set(sol.target.position.x - 26, cam.y + 52, sol.target.position.z + 22);
  if (jogando && !pausado) { foco = rato.ok ? sobre(rato.x, rato.y) : null; tela.style.cursor = foco ? foco.t === 'atacar' ? 'crosshair' : 'pointer' : 'default'; const p = rato.ok && noChao(rato.x, rato.y); if (p) { rato.cx = p.x; rato.cz = p.z; } }
  U.uT.value = t; U.uH.value.set(h.x, h.z); montarBrilhos(t); subirBrilhos(); render.render(cena, camera); desenharTinta(t); if (jogando && (tHud -= dt) <= 0) { tHud = .1; atualizarHud(); }
};
let ant = performance.now(), relogio = 0;
const quadro = t => {
  requestAnimationFrame(quadro); const bruto = t - ant; ant = t; const dt = min(.05, bruto / 1000); relogio += dt; if (jogando && !pausado) { const q = congela > 0 ? .08 : 1; congela -= dt; passo(dt * q); } else if (!jogando || olhar) moverFx(dt); desenhar(dt, relogio);
  if (qualidade === 0 && bruto < 200 && jogando) { media = lerp(media, bruto, .03); lento = media > 21 ? lento + dt : 0; folga = media < 17.5 ? folga + dt : 0; if (lento > 2.5 && grau > 0) { grau--; lento = 0; media = 16; ajustar(); } }
};
const escolherHeroi = () => { h.dir = 0; espada.visible = true; cam.x = h.x; cam.z = h.z; abrir('escolha'); };
const abertura = () => falar('O caderno', 'espadas', [`${TRIO[S.quem].n}, do ${TRIO[S.quem].povo}, começa hoje na Escola dos Armeiros, em Sião, capital de Shalém. A lâmina do seu povo agora é sua.`, 'Nenhum mestre quis ficar com os três aprendizes difíceis. Bezalel pôs os três na mesma turma: “O ferro com o ferro se afia.” Provérbios 27:17.', 'Antes de lutar, guarde a palavra: aperte V para decorar o primeiro versículo.', 'Faz anos que ninguém vê a Ave de Fogo. Muitos já dizem que é só um mito.', 'Perto da fonte há um pastor, Joshua. Ele parece estar esperando alguém.'], () => avisar(clique ? 'Clique para andar, atacar e falar · Espaço esquiva' : 'W A S D anda · clique ataca · Espaço esquiva · F fala'));
const comecar = nova => { ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume?.(); if (nova) preparar({}); jogando = true; $('#inicio').hidden = true; $('#hud').hidden = false; tela.focus(); if (nova) escolherHeroi(); };

for (const [x, z] of [[7, 7], [-8, 7], [-7, -8], [8, -8]]) HALOS.push({ x, y: chao(x, z) + 2.9, z, c: cor('#ffb85a'), s: 4.2, f: .6 });
HALOS.push({ x: 2.4, y: chao(0, -18) + 1, z: -14.9, c: cor('#ff7a2a'), s: 4.5, f: .7 }, { x: PORTAO.x, y: chao(PORTAO.x, PORTAO.z) + 5, z: PORTAO.z - 16, c: cor('#ff3a12'), s: 20, f: .4 }, { x: JX, y: 3, z: 0, c: cor('#ff5a5a'), s: 6, f: .3 });
pintarMapa(); ajustar(); vestir(); replantar(); const salvo = carregar(); if (salvo) preparar(salvo); h.y = chao(h.x, h.z); cam.x = h.x; cam.z = h.z; cam.y = h.y; if (!salvo) { S.vida = vidaMax(); S.en = enMax(); }
mostrarModo(); $('#modo').onclick = mudarModo; const bj = $('#jogar'); bj.disabled = false; bj.textContent = salvo ? `Continuar (nível ${salvo.nv})` : 'Começar'; bj.onclick = () => comecar(!salvo); const br = $('#recomecar'); br.hidden = !salvo; let sim = 0; br.onclick = () => { if (!sim++) { br.textContent = 'Apagar progresso mesmo?'; return; } comecar(true); };
window.jogo = { get S() { return S; }, get h() { return h; }, ins, passo, desenhar, render, F, M, BAUS, OVELHAS, aguas, chefe, chao, usarFruto, usarFalsa, clamar, responder, descer, receberPena, atacar, esquivar, tecla, MAS, get penaChao() { return penaChao; }, entrarJardim, sairJardim, atitude, NO_JARDIM, abrir, declarar, CATIVOS, MENSAGEIRO, COLEGAS, POVO, LARKIN, CLERIGO, TRONO, falsaAve, preparar, conversar, mudarModo, get clique() { return clique; }, TRIO, vidaMax, ataque, cordeiro, ferirHeroi, get cam() { return camera; }, get grau() { return grau; }, get media() { return media; }, get pausado() { return pausado; } };
requestAnimationFrame(quadro);
})();
