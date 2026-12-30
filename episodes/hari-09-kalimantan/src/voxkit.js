// Style-Port of /vox paper-collage engine to short-studio Three.js r175 (window.renderAt(t)).
// Single-engine rule: imports ONLY from root node_modules via /vendor/three/ importmap.
import * as THREE from 'three';

export const W = 1080;
export const H = 1920;
export const RAD = Math.PI / 180;
export const V3 = THREE.Vector3;

export const PAPER = '#f6efe0';
export const INK = '#1c1a19';
export const YELLOW = '#ffd426';
export const RED = '#e0261c';
export const CYAN = '#38e8ff';
export const ABYSS = '#0c3558';

// ---------------------------------------------------------------- time & deterministic maths
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const easeOutBack = (x) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const t = clamp(x);
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
export const hash = (n) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};
export const rng = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const SM = 12;
export const stepOf = (t) => Math.floor(t * SM + 1e-4);
export const onTwos = (t) => stepOf(t) / SM;
export const jitter = (id, t, amt) => (hash(id * 17.3 + stepOf(t) * 3.71) * 2 - 1) * amt;
export const poses = (list, t, t0) => {
  const i = stepOf(t) - stepOf(t0);
  return i < 0 ? 0 : list[Math.min(i, list.length - 1)];
};
export const POP = [0.36, 0.80, 1.09, 0.95, 1.03, 0.985, 1.01, 1];

export function keys(K, t) {
  const n = K.length;
  if (t <= K[0][0]) return K[0][1];
  if (t >= K[n - 1][0]) return K[n - 1][1];
  let i = 0;
  while (t > K[i + 1][0]) i++;
  const d = (a) => (K[a + 1][1] - K[a][1]) / (K[a + 1][0] - K[a][0]);
  const m = (a) => {
    if (a === 0 || a === n - 1) return 0;
    const p = d(a - 1);
    const q = d(a);
    return p * q <= 0 ? 0 : (2 * p * q) / (p + q);
  };
  const h = K[i + 1][0] - K[i][0];
  const u = (t - K[i][0]) / h;
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * K[i][1] +
    (u3 - 2 * u2 + u) * h * m(i) +
    (-2 * u3 + 3 * u2) * K[i + 1][1] +
    (u3 - u2) * h * m(i + 1)
  );
}

export const canvas = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const g = c.getContext('2d', { willReadFrequently: true });
  if (draw) draw(g, c.width, c.height);
  return c;
};

// ---------------------------------------------------------------- PCSS contact-hardening shadows (r175 compatible)
const DEPTH = 26;
let shadowPatched = false;
export function patchPCSS() {
  if (shadowPatched) return;
  shadowPatched = true;
  let s = THREE.ShaderChunk.shadowmap_pars_fragment;
  if (s.includes('#ifdef USE_SHADOWMAP') && s.includes('unpackRGBAToDepth') && s.includes('SHADOWMAP_TYPE_PCF')) {
    s = s.replace(
      '#ifdef USE_SHADOWMAP',
      `#ifdef USE_SHADOWMAP
  float vIgn(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
  vec2 vVog(int i,float n,float f){ float r=sqrt((float(i)+.5)/n), a=float(i)*2.39996323+f; return r*vec2(cos(a),sin(a)); }
  float vPcss(sampler2D sm, vec4 sc, float R, vec2 G){
    float f=vIgn(gl_FragCoord.xy)*6.2831853, sr=R*2.4, sum=0., n=0.;
    for(int i=0;i<16;i++){ vec2 o=vVog(i,16.,f)*sr; float z=unpackRGBAToDepth(texture2D(sm,sc.xy+o))-dot(G,o); if(z<sc.z-.0004){ sum+=z; n+=1.; } }
    if(n<1.) return 1.;
    float pr=max(R*(sc.z-sum/n)*${DEPTH.toFixed(1)}, .00038), lit=0.;
    for(int i=0;i<24;i++) { vec2 o=vVog(i,24.,f+1.7)*pr; lit+=step(sc.z,unpackRGBAToDepth(texture2D(sm,sc.xy+o))-dot(G,o)+.00025); }
    return lit/24.;
  }`
    );
    s = s.replace(
      'float shadow = 1.0;',
      'float shadow = 1.0; vec3 sdx = dFdx( shadowCoord.xyz ), sdy = dFdy( shadowCoord.xyz ); float sdt = sdx.x * sdy.y - sdx.y * sdy.x; vec2 sG = abs( sdt ) < 1e-14 ? vec2( 0. ) : clamp( vec2( sdy.y * sdx.z - sdx.y * sdy.z, sdx.x * sdy.z - sdx.x * sdy.z ) / sdt, -2.5, 2.5 );'
    );
    s = s
      .replace('#if defined( SHADOWMAP_TYPE_PCF )', 'shadow = vPcss( shadowMap, shadowCoord, shadowRadius, sG );\n#elif defined( SHADOWMAP_TYPE_PCF )')
      .replace('#elif defined( SHADOWMAP_TYPE_PCF )', '#if 1\n#elif 0');
    THREE.ShaderChunk.shadowmap_pars_fragment = s;
  }
}

export function lamp(scene, { dir, color = 0xffffff, intensity = 2, size = 0.2, span = 8, at = [0, 0, 0], map = 2048, bias = -0.0006 }) {
  const l = new THREE.DirectionalLight(color, intensity);
  const d = new V3(...dir).normalize();
  l.target.position.set(...at);
  l.position.set(...at).addScaledVector(d, DEPTH / 2);
  l.castShadow = true;
  l.shadow.mapSize.set(map, map);
  const c = l.shadow.camera;
  c.left = c.bottom = -span;
  c.right = c.top = span;
  c.near = 0;
  c.far = DEPTH;
  c.updateProjectionMatrix();
  l.shadow.radius = size / (2 * span);
  l.shadow.bias = bias;
  l.shadow.normalBias = 0.004;
  l.userData.dir = d;
  l.userData.size = size;
  scene.add(l, l.target);
  return l;
}

export function moveLamp(l, x, z, span) {
  l.target.position.set(x, 0, z);
  l.position.set(x, 0, z).addScaledVector(l.userData.dir, DEPTH / 2);
  const c = l.shadow.camera;
  c.left = c.bottom = -span;
  c.right = c.top = span;
  c.updateProjectionMatrix();
  l.shadow.radius = (l.userData.size || 0.2) / (2 * span);
}

// ---------------------------------------------------------------- renderer & post-process printer
export function createVoxStudio(canvasEl, ss = 1.0) {
  patchPCSS();
  const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const texture = (cv, srgb = true) => {
    const t = new THREE.CanvasTexture(cv);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    t.needsUpdate = true;
    return t;
  };

  // Paper fibre normal map (seamless 512px)
  const FIBRE = (() => {
    const N = 512;
    const r = rng(5);
    const c = canvas(N, N, (g) => {
      g.fillStyle = '#808080';
      g.fillRect(0, 0, N, N);
      for (let i = 0; i < 2400; i++) {
        const x = r() * N;
        const y = r() * N;
        const a = r() * 6.283;
        const l = 5 + r() * r() * 38;
        const b = (r() - 0.5) * 0.9;
        const w = 0.5 + r() * 1.1;
        const up = r() > 0.42;
        g.strokeStyle = `rgba(${up ? '255,255,255' : '0,0,0'},${(0.05 + r() * 0.20).toFixed(3)})`;
        g.lineWidth = w;
        for (const ox of [-N, 0, N]) {
          for (const oy of [-N, 0, N]) {
            if (x + ox < -50 || x + ox > N + 50 || y + oy < -50 || y + oy > N + 50) continue;
            g.beginPath();
            g.moveTo(x + ox, y + oy);
            g.quadraticCurveTo(
              x + ox + Math.cos(a) * l * 0.5,
              y + oy + Math.sin(a) * l * 0.5,
              x + ox + Math.cos(a + b) * l,
              y + oy + Math.sin(a + b) * l
            );
            g.stroke();
          }
        }
      }
    });
    const d = c.getContext('2d').getImageData(0, 0, N, N).data;
    const h = new Float32Array(N * N);
    const out = new Uint8Array(N * N * 4);
    for (let i = 0; i < N * N; i++) h[i] = d[i * 4] / 255 + (r() - 0.5) * 0.14;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const a = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)];
        const b = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
        const k = 1 / Math.hypot(a * 1.4, b * 1.4, 1);
        const o = (y * N + x) * 4;
        out[o] = (-a * 1.4 * k * 0.5 + 0.5) * 255;
        out[o + 1] = (-b * 1.4 * k * 0.5 + 0.5) * 255;
        out[o + 2] = (k * 0.5 + 0.5) * 255;
        out[o + 3] = 255;
      }
    }
    const t = new THREE.DataTexture(out, N, N);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = maxAniso;
    t.channel = 1;
    t.needsUpdate = true;
    return t;
  })();

  const rtW = Math.round(W * ss);
  const rtH = Math.round(H * ss);
  const shotRT = new THREE.WebGLRenderTarget(rtW, rtH, { samples: 4, type: THREE.HalfFloatType });
  shotRT.depthTexture = new THREE.DepthTexture(rtW, rtH);
  shotRT.depthTexture.type = THREE.UnsignedIntType;

  const printU = {
    uC: { value: shotRT.texture },
    uD: { value: shotRT.depthTexture },
    uN: { value: new THREE.Vector2(0.4, 90) },
    uFocus: { value: 12 },
    uBlur: { value: 0.6 },
    uS: { value: 0 },
    uFl: { value: 1 },
    uWarm: { value: 1.0 },
  };

  const printerScene = new THREE.Scene();
  printerScene.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: printU,
        depthTest: false,
        vertexShader: `varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }`,
        fragmentShader: `
          varying vec2 vU;
          uniform sampler2D uC, uD;
          uniform vec2 uN;
          uniform float uFocus, uBlur, uS, uFl, uWarm;
          float zAt(vec2 u){ float d=texture2D(uD,u).r*2.-1.; return 2.*uN.x*uN.y/(uN.y+uN.x-d*(uN.y-uN.x)); }
          float coc(float z){ return clamp((abs(z-uFocus)-1.35)/z*uBlur*44.,0.,7.5); }
          float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
          void main(){
            vec2 px=1./vec2(${W}.,${H}.);
            float c0=coc(zAt(vU)), f=h(gl_FragCoord.xy)*6.283185;
            vec3 s=texture2D(uC,vU).rgb; float n=1.;
            if(uBlur > 0.02){
              for(int i=0;i<24;i++){
                float r=sqrt((float(i)+.5)/24.)*7.5, a=float(i)*2.39996+f;
                vec2 u=vU+vec2(cos(a),sin(a))*r*px;
                float c=coc(zAt(u));
                if(zAt(u)>zAt(vU)) c=min(c,c0*1.15);
                float w=smoothstep(r-1.,r+.5,c)/max(1.,c*.35);
                s+=texture2D(uC,u).rgb*w; n+=w;
              }
            }
            vec3 c=s/n;
            // Warm desk-lamp falloff (gentle so shadows never crush to pure black!)
            vec2 q=vU-vec2(.42,.58); q.x*=.78;
            float vig=mix(1.05,mix(0.84,0.72,uWarm),smoothstep(.16,.92,length(q)));
            c*=vig*uFl;
            // Filmic soft highlight roll-off
            c=c/(1.+max(c-.88,0.)*.68);
            // Linear -> sRGB
            c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
            // Subtle warm print grade
            float l=dot(c,vec3(.3,.59,.11));
            c=mix(vec3(l),c,1.09);
            c=mix(c,c*c*(3.-2.*c),.16);
            c+=mix(vec3(.012,.009,.008),vec3(.0,-.001,-.004),l)*uWarm;
            // Tactile paper print grain
            float g=(h(floor(gl_FragCoord.xy*.85)+uS*7.31)+h(floor(gl_FragCoord.xy*.55)+uS*3.17)-1.);
            c+=g*.022;
            gl_FragColor=vec4(clamp(c,0.,1.),1.);
          }`,
      })
    )
  );
  const flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, W / H, 0.35, 110);

  function aim({ x, y = 0, z, dist, el, az = 0, fov = 38, roll = 0 }) {
    const e = el * RAD;
    const a = az * RAD;
    camera.fov = fov;
    camera.position.set(
      x + dist * Math.cos(e) * Math.sin(a),
      y + dist * Math.sin(e),
      z + dist * Math.cos(e) * Math.cos(a)
    );
    camera.up.set(Math.sin(roll * RAD), Math.cos(roll * RAD), 0);
    camera.lookAt(x, y, z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  function develop(t, focus, blur = 0.65, bg = '#b69f7f', warm = 1.0) {
    printU.uN.value.set(camera.near, camera.far);
    printU.uFocus.value = camera.position.distanceTo(focus);
    printU.uBlur.value = blur;
    printU.uS.value = stepOf(t) % 97;
    printU.uFl.value = 1 + jitter(99, t, 0.006);
    printU.uWarm.value = warm;
    renderer.setRenderTarget(shotRT);
    renderer.setClearColor(bg, 1);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(printerScene, flatCam);
  }

  return { renderer, scene, camera, texture, FIBRE, aim, develop };
}

// ---------------------------------------------------------------- paper geometry kit
export const FIBRE_UNITS = 2.1;

export const paperMat = (FIBRE, { map = null, color = PAPER, rough = 0.55, glow = color === YELLOW || color === RED ? 0.16 : 0, side = THREE.FrontSide } = {}) =>
  new THREE.MeshStandardMaterial({
    map,
    color: map ? '#ffffff' : color,
    roughness: 0.94,
    metalness: 0,
    normalMap: FIBRE,
    normalScale: new THREE.Vector2(rough, rough),
    emissive: glow ? (map ? '#ffffff' : color) : '#000000',
    emissiveMap: glow ? map : null,
    emissiveIntensity: glow,
    side,
  });

export const rectCut = (w, h, seed, j = 0.018) =>
  [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ].map(([x, y], i) => [x + (hash(seed + i) - 0.5) * 2 * j, y + (hash(seed + i + 9) - 0.5) * 2 * j]);

let sheetId = 0;
export function sheet(FIBRE, poly, { tex = null, box = null, color = PAPER, back = PAPER, thick = 0.016, folds = [], fold = 0, rough = 0.52, glow } = {}) {
  let A = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    A += a[0] * b[1] - b[0] * a[1];
  }
  if (A < 0) poly = poly.slice().reverse();
  const xs = poly.map((p) => p[0]);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const ys = poly.map((p) => p[1]);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const b = box || [x0, y0, x1, y1];
  const cuts = [x0 - 1e-6, ...folds.filter((f) => f > x0 + 0.01 && f < x1 - 0.01), x1 + 1e-6];
  const zc = cuts.map((_, i) => (i === 0 || i === cuts.length - 1 ? 0 : i % 2 ? fold : -fold));
  const zAt = (x) => {
    if (cuts.length < 3) return 0;
    let i = 0;
    while (i < cuts.length - 2 && x > cuts[i + 1]) i++;
    return lerp(zc[i], zc[i + 1], clamp((x - cuts[i]) / (cuts[i + 1] - cuts[i])));
  };
  const clipX = (P, c, s) => {
    const o = [];
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      const q = P[(i + 1) % P.length];
      const a = (p[0] - c) * s >= 0;
      const d = (q[0] - c) * s >= 0;
      if (a) o.push(p);
      if (a !== d) {
        const k = (c - p[0]) / (q[0] - p[0]);
        o.push([c, lerp(p[1], q[1], k)]);
      }
    }
    return o;
  };
  const F = [];
  const R = [];
  const ox = hash(++sheetId) * 5;
  const oy = hash(sheetId + 50) * 5;
  const T = thick / 2;
  const push = (arr, x, y, z) => arr.push(x, y, z);

  for (let i = 0; i < cuts.length - 1; i++) {
    let P = cuts.length > 2 ? clipX(clipX(poly, cuts[i], 1), cuts[i + 1], -1) : poly;
    P = P.filter((p, k) => {
      const q = P[(k + 1) % P.length];
      return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6;
    });
    if (P.length < 3) continue;
    const V = P.map((p) => new THREE.Vector2(p[0], p[1]));
    for (const [a, c, d] of THREE.ShapeUtils.triangulateShape(V, [])) {
      for (const k of [a, c, d]) push(F, P[k][0], P[k][1], zAt(P[k][0]) + T);
      for (const k of [a, d, c]) push(R, P[k][0], P[k][1], zAt(P[k][0]) - T);
    }
    for (let k = 0; k < P.length; k++) {
      const p = P[k];
      const q = P[(k + 1) % P.length];
      if ([i, i + 1].some((n) => n > 0 && n < cuts.length - 1 && Math.abs(p[0] - cuts[n]) < 1e-5 && Math.abs(q[0] - cuts[n]) < 1e-5)) continue;
      const zp = zAt(p[0]);
      const zq = zAt(q[0]);
      push(R, p[0], p[1], zp - T);
      push(R, q[0], q[1], zq - T);
      push(R, q[0], q[1], zq + T);
      push(R, p[0], p[1], zp - T);
      push(R, q[0], q[1], zq + T);
      push(R, p[0], p[1], zp + T);
    }
  }
  const pos = new Float32Array([...F, ...R]);
  const n = pos.length / 3;
  const uv = new Float32Array(n * 2);
  const uv1 = new Float32Array(n * 2);
  const g = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3];
    const y = pos[i * 3 + 1];
    uv[i * 2] = (x - b[0]) / (b[2] - b[0]);
    uv[i * 2 + 1] = (y - b[1]) / (b[3] - b[1]);
    uv1[i * 2] = x / FIBRE_UNITS + ox;
    uv1[i * 2 + 1] = y / FIBRE_UNITS + oy;
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
  g.computeVertexNormals();
  g.addGroup(0, F.length / 3, 0);
  g.addGroup(F.length / 3, R.length / 3, 1);
  const m = new THREE.Mesh(g, [paperMat(FIBRE, { map: tex, color, rough, glow }), paperMat(FIBRE, { color: back, rough: 0.65 })]);
  m.castShadow = m.receiveShadow = true;
  m.userData.size = [x1 - x0, y1 - y0];
  return m;
}

export function flat(mesh) {
  const g = new THREE.Group();
  mesh.rotation.x = -Math.PI / 2;
  g.add(mesh);
  return g;
}

export function simplify(p, eps) {
  const run = (a, b, out) => {
    let m = 0;
    let k = -1;
    const [x0, y0] = p[a];
    const [x1, y1] = p[b % p.length];
    const L = Math.hypot(x1 - x0, y1 - y0) || 1e-9;
    for (let i = a + 1; i < b; i++) {
      const [x, y] = p[i];
      const d = Math.abs((x1 - x0) * (y - y0) - (y1 - y0) * (x - x0)) / L;
      if (d > m) {
        m = d;
        k = i;
      }
    }
    if (m > eps) {
      run(a, k, out);
      run(k, b, out);
    } else out.push(p[a]);
  };
  const o = [];
  const h = p.length >> 1;
  run(0, h, o);
  run(h, p.length, o);
  return o;
}

export function trace(cv, grow, res = 360) {
  const k = Math.min(1, res / Math.max(cv.width, cv.height));
  const pad = Math.ceil(grow * k) + 3;
  const w = Math.ceil(cv.width * k) + pad * 2;
  const h = Math.ceil(cv.height * k) + pad * 2;
  const m = canvas(w, h, (g) => {
    const r = grow * k;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * 6.2832;
      g.drawImage(cv, pad + Math.cos(a) * r, pad + Math.sin(a) * r, cv.width * k, cv.height * k);
    }
    g.drawImage(cv, pad, pad, cv.width * k, cv.height * k);
  });
  const d = m.getContext('2d').getImageData(0, 0, w, h).data;
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 127;
  const E = new Map();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!on(x, y)) continue;
      if (!on(x, y - 1)) E.set(y * 4096 + x, [x + 1, y, E.get(y * 4096 + x)]);
      if (!on(x + 1, y)) E.set(y * 4096 + x + 1, [x + 1, y + 1, E.get(y * 4096 + x + 1)]);
      if (!on(x, y + 1)) E.set((y + 1) * 4096 + x + 1, [x, y + 1, E.get((y + 1) * 4096 + x + 1)]);
      if (!on(x - 1, y)) E.set((y + 1) * 4096 + x, [x, y, E.get((y + 1) * 4096 + x)]);
    }
  }
  let best = [];
  while (E.size) {
    let id = E.keys().next().value;
    const loop = [];
    while (E.has(id)) {
      const e = E.get(id);
      if (e[2]) E.set(id, e[2]);
      else E.delete(id);
      loop.push([e[0], e[1]]);
      id = e[1] * 4096 + e[0];
    }
    if (loop.length > best.length) best = loop;
  }
  const n = best.length;
  const S = best.map((_, i) => {
    let x = 0;
    let y = 0;
    for (let j = -2; j <= 2; j++) {
      const q = best[(i + j + n) % n];
      x += q[0];
      y += q[1];
    }
    return [x / 5, y / 5];
  });
  return simplify(S, 1.2).map(([x, y]) => [(x - pad) / k, (y - pad) / k]);
}

export function halftone(src, { pitch = 10, angle = 35, keep = 0.28, gamma = 1, lift = 0, ink = INK, paper = PAPER, spot = null } = {}) {
  const w = src.width;
  const h = src.height;
  const g = src.getContext('2d');
  const im = g.getImageData(0, 0, w, h);
  const d = im.data;
  const ca = (Math.cos(angle * RAD) * 6.2832) / pitch;
  const sa = (Math.sin(angle * RAD) * 6.2832) / pitch;
  const wd = Math.min(0.45, 2.2 / pitch);
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const I = hex(ink);
  const P = hex(paper);
  const S = spot && hex(spot);
  const sp = src.spot && src.spot.getContext('2d').getImageData(0, 0, w, h).data;
  for (let y = 0, o = 0; y < h; y++) {
    for (let x = 0; x < w; x++, o += 4) {
      if (!d[o + 3]) continue;
      const v = clamp(Math.pow(d[o] / 255, gamma) + lift);
      const s = (Math.cos(x * ca + y * sa) + Math.cos(-x * sa + y * ca)) * 0.25 + 0.5;
      const t = clamp((v * 1.12 - 0.06 - s) / wd + 0.5);
      const k = lerp(t, v, keep);
      const q = sp ? sp[o] / 255 : 0;
      for (let c = 0; c < 3; c++) {
        let p = P[c];
        if (S && q > 0) p = lerp(p, S[c], q);
        d[o + c] = lerp(I[c], p, k);
      }
    }
  }
  const out = canvas(w, h);
  out.getContext('2d').putImageData(im, 0, 0);
  return out;
}

export function cutout(FIBRE, textureFn, cv, { width = 2, edge = 0.04, thick = 0.02, folds = [], fold = 0, base = false, squareBase = false, glow = 0.04 } = {}) {
  const s = width / cv.width;
  const hh = cv.height * s;
  const px = Math.ceil(edge / s) + 4;
  const c = canvas(cv.width + px * 2, cv.height + px * 2, (g, w, h) => {
    g.fillStyle = PAPER;
    g.fillRect(0, 0, w, h);
    g.drawImage(cv, px, px);
  });
  let P = trace(cv, edge / s).map(([x, y]) => [x * s - width / 2, (base ? hh : hh / 2) - y * s]);
  if (squareBase) P = P.map(([x, y]) => [x, Math.max(0, y < 0.05 ? 0 : y)]);
  const y0 = base ? 0 : -hh / 2;
  const e = px * s;
  return sheet(FIBRE, P, {
    tex: textureFn(c),
    box: [-width / 2 - e, y0 - e, width / 2 + e, y0 + hh + e],
    thick,
    folds,
    fold,
    glow,
  });
}

// ---------------------------------------------------------------- typography on paper
export function strip(FIBRE, textureFn, text, { size = 0.22, bg = PAPER, fg = INK, pad = 0.42, seed = 1, track = 0.04, font = '"Archivo Black"' } = {}) {
  const px = 136;
  const f = `400 ${px}px ${font}`;
  const g0 = canvas(8, 8).getContext('2d');
  g0.font = f;
  g0.letterSpacing = `${track * px}px`;
  const tw = g0.measureText(text).width - track * px;
  const k = size / (px * 0.72);
  const w = tw + px * pad * 2;
  const h = px * 0.72 + px * pad * 1.45;
  const c = canvas(w, h, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.font = f;
    g.letterSpacing = `${track * px}px`;
    g.textBaseline = 'alphabetic';
    g.fillText(text, px * pad, h / 2 + px * 0.34);
  });
  const m = sheet(FIBRE, rectCut(w * k, h * k, seed * 31, 0.012), {
    tex: textureFn(c),
    box: [(-w * k) / 2, (-h * k) / 2, (w * k) / 2, (h * k) / 2],
    back: bg,
    glow: bg === YELLOW ? 0.18 : bg === RED ? 0.12 : 0,
  });
  m.userData.w = w * k;
  m.userData.h = h * k;
  return m;
}

export function headline(FIBRE, textureFn, lines, { width = 4.5, highlight = '', padX = 0.34, padY = 0.28, seed = 3, hlColor = YELLOW } = {}) {
  const cw = 1500;
  const k = width / cw;
  const g0 = canvas(8, 8).getContext('2d');
  const inner = (width - padX * 2) / k;
  let px = 340;
  const wide = (p) => {
    g0.font = `500 ${p}px "Newsreader"`;
    g0.letterSpacing = `${-0.02 * p}px`;
    return Math.max(...lines.map((l) => g0.measureText(l).width));
  };
  px = Math.min(340, (340 * inner) / wide(340));
  wide(px);
  const lh = px * 1.02;
  const ch = Math.round(lh * lines.length + (padY * 2) / k - px * 0.10);
  const height = ch * k;
  const T = [];
  const c = canvas(cw, ch);
  const tx = textureFn(c);
  const m = sheet(FIBRE, rectCut(width, height, seed * 13, 0.024), {
    tex: tx,
    box: [-width / 2, -height / 2, width / 2, height / 2],
    thick: 0.02,
    glow: 0.05,
  });
  lines.forEach((l, i) => {
    T.push({ l, x: (cw - g0.measureText(l).width) / 2, y: padY / k + lh * i + px * 0.78 });
  });
  let hl = null;
  if (highlight) {
    T.forEach((o) => {
      const idx = o.l.indexOf(highlight);
      if (idx >= 0 && !hl) {
        const a = g0.measureText(o.l.slice(0, idx)).width;
        hl = { x: o.x + a - px * 0.06, w: g0.measureText(highlight).width + px * 0.12, y: o.y - px * 0.34 };
      }
    });
  }
  let last = -1;
  m.userData.swipe = (p) => {
    p = Math.round(clamp(p) * 50) / 50;
    if (p === last) return;
    last = p;
    const g = c.getContext('2d');
    const r = rng(8);
    g.fillStyle = PAPER;
    g.fillRect(0, 0, cw, ch);
    if (hl && p > 0) {
      const hh = px * 0.80;
      const N = 40;
      g.save();
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < N; i++) {
          const v = i / (N - 1) - 0.5;
          const y = hl.y + v * hh;
          const a = (r() - 0.5) * px * 0.05 - v * px * 0.08;
          const b = (r() - 0.5) * px * 0.05 - v * px * 0.08;
          const e = hl.x + a + (hl.w + b - a) * p;
          g.globalAlpha = pass ? 0.06 + 0.11 * r() : 0.94;
          g.fillStyle = pass ? '#c59200' : hlColor;
          if (pass && r() < 0.42) continue;
          g.fillRect(hl.x + a, y, Math.max(0, e - hl.x - a), hh / N + 1.8);
        }
      }
      g.restore();
    }
    g.font = `500 ${px}px "Newsreader"`;
    g.letterSpacing = `${-0.02 * px}px`;
    g.fillStyle = INK;
    T.forEach((o) => g.fillText(o.l, o.x, o.y));
    tx.needsUpdate = true;
  };
  m.userData.tip = (p) => (hl ? [(hl.x + hl.w * p) * k - width / 2, height / 2 - hl.y * k] : [0, 0]);
  m.userData.height = height;
  m.userData.swipe(0);
  return m;
}

// ---------------------------------------------------------------- loose desk papers & desk surface
export const newsprint = (w, h, cols, seed, bg = '#e7dfd0') =>
  canvas(w, h, (g) => {
    const r = rng(seed);
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(42,36,30,.62)';
    const cw = (w - 40) / cols;
    for (let c = 0; c < cols; c++) {
      for (let y = 30; y < h - 20; y += 14) {
        if (r() < 0.06) {
          y += 10;
          continue;
        }
        const n = r() < 0.14 ? 0.55 : 1;
        let x = 22 + c * cw;
        const e = 22 + c * cw + (cw - 20) * n;
        while (x < e) {
          const l = Math.min(e - x, 10 + r() * 34);
          g.fillRect(x, y, l, 6);
          x += l + 5;
        }
      }
    }
  });

export const gridPaper = (px = 512) =>
  canvas(px, px, (g, w, h) => {
    g.fillStyle = '#dde7e4';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(48,112,130,.36)';
    for (let i = 0; i <= w; i += 24) {
      g.lineWidth = i % 120 ? 1.2 : 2.8;
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, h);
      g.moveTo(0, i);
      g.lineTo(w, i);
      g.stroke();
    }
  });

export function desk(FIBRE, textureFn, { color = '#bfa682', size = 68 } = {}) {
  const tex = textureFn(
    canvas(512, 512, (g, w, h) => {
      const r = rng(19);
      g.fillStyle = color;
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 3) {
        const v = (r() - 0.5) * 14;
        g.fillStyle = v > 0 ? `rgba(255,244,224,${v / 220})` : `rgba(60,42,24,${-v / 210})`;
        g.fillRect(0, y, w, 3);
      }
      for (let i = 0; i < 65; i++) {
        g.strokeStyle = `rgba(82,58,34,${0.05 + r() * 0.08})`;
        g.lineWidth = 1 + r() * 2.5;
        const y0 = r() * h;
        g.beginPath();
        g.moveTo(0, y0);
        g.bezierCurveTo(w * 0.33, y0 + (r() - 0.5) * 18, w * 0.66, y0 + (r() - 0.5) * 18, w, y0);
        g.stroke();
      }
    })
  );
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  const d = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    paperMat(FIBRE, { map: tex, rough: 0.78 })
  );
  const uv = d.geometry.attributes.uv;
  const uv1 = uv.clone();
  for (let i = 0; i < uv1.array.length; i++) uv1.array[i] *= size / FIBRE_UNITS;
  d.geometry.setAttribute('uv1', uv1);
  d.rotation.x = -Math.PI / 2;
  d.receiveShadow = true;
  return d;
}

// ---------------------------------------------------------------- props
export const solid = (color, rough = 0.5, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...more });
export const addMesh = (g, geo, m, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  g.add(o);
  return o;
};

export function pin(color = RED) {
  const g = new THREE.Group();
  addMesh(g, new THREE.SphereGeometry(0.11, 24, 18), solid(color, 0.25, { emissive: color, emissiveIntensity: 0.14 }), 0, 0.38, 0);
  addMesh(g, new THREE.CylinderGeometry(0.014, 0.009, 0.36, 10), solid('#9c968e', 0.28, { metalness: 0.65 }), 0, 0.16, 0);
  g.rotation.set(0.08, 0, -0.11);
  return g;
}

export function thread(textureFn, radius = 0.036, color = RED, max = 380) {
  const K = 8;
  const n = max;
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * (K + 1) * 3);
  const nor = new Float32Array(n * (K + 1) * 3);
  const uv = new Float32Array(n * (K + 1) * 2);
  const idx = [];
  for (let i = 0; i < n - 1; i++) {
    for (let k = 0; k < K; k++) {
      const a = i * (K + 1) + k;
      const b = a + K + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  const t = textureFn(
    canvas(64, 64, (c) => {
      c.fillStyle = color;
      c.fillRect(0, 0, 64, 64);
      for (let i = -64; i < 128; i += 32) {
        c.strokeStyle = 'rgba(55,0,0,.48)';
        c.lineWidth = 7;
        c.beginPath();
        c.moveTo(i, 0);
        c.lineTo(i + 64, 64);
        c.stroke();
        c.strokeStyle = 'rgba(255,205,180,.30)';
        c.lineWidth = 6;
        c.beginPath();
        c.moveTo(i + 14, 0);
        c.lineTo(i + 78, 64);
        c.stroke();
      }
    })
  );
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const m = new THREE.Mesh(
    g,
    new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, emissive: color, emissiveIntensity: 0.16 })
  );
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  const T = new V3();
  const A = new V3();
  const B = new V3();
  const UP = new V3(0, 1, 0);
  m.lay = (p, soft = 0) => {
    for (let q = 0; q < (soft ? 3 : 0); q++) {
      const o = p;
      p = o.map((v, i) => {
        const r = Math.min(soft, i, o.length - 1 - i);
        if (!r) return v;
        let a = 0, b = 0, d = 0;
        for (let j = -r; j <= r; j++) {
          a += o[i + j][0];
          b += o[i + j][1];
          d += o[i + j][2];
        }
        const n2 = 2 * r + 1;
        return [a / n2, b / n2, d / n2];
      });
    }
    const c = Math.min(p.length, n);
    let L = 0;
    for (let i = 0; i < c; i++) {
      const a = p[Math.max(0, i - 1)];
      const b = p[Math.min(c - 1, i + 1)];
      T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      if (Math.abs(T.y) > 0.98) A.set(1, 0, 0);
      else A.crossVectors(T, UP).normalize();
      B.crossVectors(A, T);
      if (i) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]);
      for (let k = 0; k <= K; k++) {
        const u = (k / K) * 6.2832;
        const o = i * (K + 1) + k;
        const ca = Math.cos(u);
        const sa = Math.sin(u);
        const nx = A.x * ca + B.x * sa;
        const ny = A.y * ca + B.y * sa;
        const nz = A.z * ca + B.z * sa;
        pos[o * 3] = p[i][0] + nx * radius;
        pos[o * 3 + 1] = p[i][1] + ny * radius;
        pos[o * 3 + 2] = p[i][2] + nz * radius;
        nor[o * 3] = nx;
        nor[o * 3 + 1] = ny;
        nor[o * 3 + 2] = nz;
        uv[o * 2] = L / 0.18;
        uv[o * 2 + 1] = k / K;
      }
    }
    g.setDrawRange(0, Math.max(0, c - 1) * K * 6);
    for (const a of ['position', 'normal', 'uv']) g.attributes[a].needsUpdate = true;
  };
  return m;
}

export function popup(mesh, { x = 0, y = 0, z = 0, lean = 0, yaw = 0 } = {}) {
  const g = new THREE.Group();
  const h = new THREE.Group();
  h.add(mesh);
  g.add(h);
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  g.open = (k) => {
    g.visible = k > 0.02;
    h.rotation.x = (-Math.PI / 2) * (1 - k) - lean * k;
  };
  g.open(0);
  return g;
}

// ---------------------------------------------------------------- Real Natural Earth + NOAA ETOPO1 Paper Map
export async function paperMap(FIBRE, textureFn, world, { lat, lon, box, creaseX = [], creaseZ = [], land = '#e3d5b7', sea = '#6f9fb0', ppu = 280, onDrawOverlay = null, scaleR = 6.371 }) {
  const R = scaleR;
  const la0 = lat * RAD;
  const lo0 = lon * RAD;
  const [x0, z0, x1, z1] = box;
  const w = Math.round((x1 - x0) * ppu);
  const h = Math.round((z1 - z0) * ppu);
  const at = (la, lo) => {
    la *= RAD;
    const dl = lo * RAD - lo0;
    const k = Math.sqrt(2 / Math.max(1e-6, 1 + Math.sin(la0) * Math.sin(la) + Math.cos(la0) * Math.cos(la) * Math.cos(dl)));
    return [
      R * k * Math.cos(la) * Math.sin(dl),
      -R * k * (Math.cos(la0) * Math.sin(la) - Math.sin(la0) * Math.cos(la) * Math.cos(dl)),
    ];
  };
  const img = await new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = no;
    i.src = 'data:image/jpeg;base64,' + world.relief;
  });
  const RW = img.width;
  const RH = img.height;
  const rd = canvas(RW, RH, (g) => g.drawImage(img, 0, 0)).getContext('2d').getImageData(0, 0, RW, RH).data;

  // Screened newsprint hillshade
  const q = 2;
  const rw = (w / q) | 0;
  const rh = (h / q) | 0;
  const rel = canvas(rw, rh, (g) => {
    const im = g.createImageData(rw, rh);
    const d = im.data;
    const pitch = 4.6;
    const c1 = (Math.cos(0.7) * 6.2832) / pitch;
    const s1 = (Math.sin(0.7) * 6.2832) / pitch;
    for (let j = 0, o = 0; j < rh; j++) {
      for (let i = 0; i < rw; i++, o += 4) {
        const x = x0 + ((i + 0.5) * q) / ppu;
        const y = -(z0 + ((j + 0.5) * q) / ppu);
        const p = Math.hypot(x, y) + 1e-9;
        const c = 2 * Math.asin(Math.min(1, p / (2 * R)));
        const sc = Math.sin(c);
        const cc = Math.cos(c);
        const la = Math.asin(clamp(cc * Math.sin(la0) + (y * sc * Math.cos(la0)) / p, -1, 1));
        const lo = lo0 + Math.atan2(x * sc, p * Math.cos(la0) * cc - y * Math.sin(la0) * sc);
        const u = (((lo / 6.2831853 + 0.5) % 1 + 1) % 1) * RW - 0.5;
        const v = (0.5 - la / Math.PI) * RH - 0.5;
        const iu = Math.floor(u);
        const iv = clamp(Math.floor(v), 0, RH - 2);
        const fu = u - iu;
        const fv = v - iv;
        const a = (iu + RW) % RW;
        const b = (iu + 1) % RW;
        const s =
          (lerp(
            lerp(rd[(iv * RW + a) * 4], rd[(iv * RW + b) * 4], fu),
            lerp(rd[((iv + 1) * RW + a) * 4], rd[((iv + 1) * RW + b) * 4], fu),
            fv
          ) -
            128) /
          128;
        const dark = clamp(-s * 1.45 - 0.02);
        const dot = (Math.cos(i * c1 + j * s1) + Math.cos(-i * s1 + j * c1)) * 0.25 + 0.5;
        const ink = clamp((dark * 1.2 - (1 - dot)) * 2.5 + 0.5) * smooth(0.02, 0.12, dark) * 0.58 + dark * 0.36;
        const li = clamp(s * 1.25 - 0.03);
        if (li > ink) {
          d[o] = 255;
          d[o + 1] = 252;
          d[o + 2] = 242;
          d[o + 3] = li * 225;
        } else {
          d[o] = 66;
          d[o + 1] = 56;
          d[o + 2] = 44;
          d[o + 3] = ink * 200;
        }
      }
    }
    g.putImageData(im, 0, 0);
  });

  const pathRings = (g, rings) => {
    g.beginPath();
    for (const r of rings) {
      let far = true;
      const P = [];
      for (let i = 0; i < r.length; i += 2) {
        const [x, z] = at(r[i + 1] / 100, r[i] / 100);
        P.push((x - x0) * ppu, (z - z0) * ppu);
        if (x > x0 - 1.5 && x < x1 + 1.5 && z > z0 - 1.5 && z < z1 + 1.5) far = false;
      }
      if (far) continue;
      g.moveTo(P[0], P[1]);
      for (let i = 2; i < P.length; i += 2) g.lineTo(P[i], P[i + 1]);
      g.closePath();
    }
  };

  const cv = canvas(w, h, (g) => {
    g.fillStyle = sea;
    g.fillRect(0, 0, w, h);
    g.lineJoin = 'round';
    // Graticule grid
    g.strokeStyle = 'rgba(28,48,58,.20)';
    g.lineWidth = 2;
    for (let la = -30; la <= 25; la += 5) {
      g.beginPath();
      for (let lo = 85; lo <= 145; lo += 1.5) {
        const [x, z] = at(la, lo);
        g.lineTo((x - x0) * ppu, (z - z0) * ppu);
      }
      g.stroke();
    }
    for (let lo = 85; lo <= 145; lo += 5) {
      g.beginPath();
      for (let la = -30; la <= 25; la += 1.5) {
        const [x, z] = at(la, lo);
        g.lineTo((x - x0) * ppu, (z - z0) * ppu);
      }
      g.stroke();
    }

    if (onDrawOverlay) {
      onDrawOverlay(g, { at, w, h, x0, z0, x1, z1, ppu, stage: 'under_land' });
    }

    // Coastal contour halo rings (vintage cartography!)
    pathRings(g, world.land);
    for (const [lw, c] of [
      [62, 'rgba(30,68,84,.22)'],
      [56, sea],
      [34, 'rgba(30,68,84,.30)'],
      [28, sea],
      [16, 'rgba(30,68,84,.42)'],
      [12, sea],
    ]) {
      g.strokeStyle = c;
      g.lineWidth = lw;
      g.stroke();
    }
    g.fillStyle = land;
    g.fill();
    g.save();
    g.clip();
    g.imageSmoothingQuality = 'high';
    g.drawImage(rel, 0, 0, w, h);
    g.restore();

    pathRings(g, [...world.lakes, ...world.holes]);
    g.fillStyle = sea;
    g.fill();
    g.strokeStyle = '#3f3a33';
    g.lineWidth = 2;
    g.stroke();

    pathRings(g, world.land);
    g.strokeStyle = '#39332b';
    g.lineWidth = 3.5;
    g.stroke();

    if (onDrawOverlay) {
      onDrawOverlay(g, { at, w, h, x0, z0, x1, z1, ppu, stage: 'over_land' });
    }

    // Worn fold creases
    const r = rng(21);
    for (const [list, isV] of [[creaseX, 1], [creaseZ, 0]]) {
      for (const c of list) {
        const p = (c - (isV ? x0 : z0)) * ppu;
        const L = isV ? h : w;
        for (let i = 0; i < L; i += 7) {
          const a = r();
          g.fillStyle = `rgba(252,246,232,${(0.18 + 0.50 * a * a).toFixed(2)})`;
          const ww = 2 + r() * r() * 8;
          if (isV) g.fillRect(p - ww / 2, i, ww, 8);
          else g.fillRect(i, p - ww / 2, 8, ww);
        }
        g.fillStyle = 'rgba(54,44,34,.22)';
        if (isV) g.fillRect(p + 3, 0, 2, h);
        else g.fillRect(0, p + 3, w, 2);
      }
    }

    // Clean cream map border frame
    g.strokeStyle = PAPER;
    g.lineWidth = 0.16 * ppu * 2;
    g.strokeRect(0, 0, w, h);
    g.strokeStyle = '#3b342c';
    g.lineWidth = 3;
    g.strokeRect(0.16 * ppu, 0.16 * ppu, w - 0.32 * ppu, h - 0.32 * ppu);
  });

  const nx = Math.round((x1 - x0) * 18);
  const nz = Math.round((z1 - z0) * 18);
  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz);
  geo.rotateX(-Math.PI / 2);
  geo.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const P = geo.attributes.position.array;
  const N = geo.attributes.normal.array;
  const uv1 = new Float32Array((P.length / 3) * 2);
  const B = new Float32Array(P.length / 3);
  for (let i = 0; i < P.length / 3; i++) {
    uv1[i * 2] = P[i * 3] / FIBRE_UNITS;
    uv1[i * 2 + 1] = P[i * 3 + 2] / FIBRE_UNITS;
  }
  geo.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
  const tent = (v, list, a) => {
    let s = 0;
    list.forEach((c, i) => {
      const d = Math.abs(v - c);
      s += (i % 2 ? -1 : 1) * a * Math.max(0, 1 - d / 0.85) ** 2;
    });
    return s;
  };
  const rest = (x, z) => {
    const ex = Math.max(0, 1 - Math.min(x - x0, x1 - x) / 0.9);
    const ez = Math.max(0, 1 - Math.min(z - z0, z1 - z) / 0.9);
    return (
      0.11 +
      tent(x, creaseX, 0.045) +
      tent(z, creaseZ, 0.04) +
      0.014 * Math.sin(x * 1.4 + z * 0.8) * Math.sin(z * 1.1 - x * 0.5) +
      0.14 * ex * ex * ez * ez +
      0.02 * (ex * ex * (1 + Math.sin(z * 2.0)) + ez * ez * (1 + Math.sin(x * 1.6)))
    );
  };
  for (let i = 0; i < B.length; i++) B[i] = rest(P[i * 3], P[i * 3 + 2]);
  const mesh = new THREE.Mesh(geo, paperMat(FIBRE, { map: textureFn(cv), rough: 0.48, side: THREE.DoubleSide }));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  const M = { mesh, at, wave: { dome: null, ring: null } };
  const dyn = (x, z) => {
    let y = 0;
    const { dome: a, ring: b } = M.wave;
    if (a && a.h) {
      const d = Math.hypot((x - a.x) / a.rx, (z - a.z) / a.rz);
      if (d < 1) {
        const c = 1 - d * d;
        y += a.h * c * c;
      }
    }
    if (b && b.h) {
      const d = (Math.hypot(x - b.x, (z - b.z) * 1.2) - b.r) / b.w;
      y += b.h * Math.exp(-d * d);
    }
    return y;
  };
  M.y = (x, z) => rest(x, z) + dyn(x, z);
  let was = null;
  M.refresh = () => {
    const k = JSON.stringify(M.wave);
    if (k === was) return;
    was = k;
    for (let i = 0; i < B.length; i++) P[i * 3 + 1] = B[i] + dyn(P[i * 3], P[i * 3 + 2]);
    const c = nx + 1;
    const sx = (x1 - x0) / nx;
    const rz = (z1 - z0) / nz;
    for (let j = 0, i = 0; j <= nz; j++) {
      for (let q2 = 0; q2 <= nx; q2++, i++) {
        const a = P[(i + (q2 < nx ? 1 : 0)) * 3 + 1] - P[(i - (q2 > 0 ? 1 : 0)) * 3 + 1];
        const b = P[(i + (j < nz ? c : 0)) * 3 + 1] - P[(i - (j > 0 ? c : 0)) * 3 + 1];
        const u = -a / (2 * sx);
        const v = -b / (2 * rz);
        const l = 1 / Math.hypot(u, 1, v);
        N[i * 3] = u * l;
        N[i * 3 + 1] = l;
        N[i * 3 + 2] = v * l;
      }
    }
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
  };
  M.refresh();
  return M;
}
