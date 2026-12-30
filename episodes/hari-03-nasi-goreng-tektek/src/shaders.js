import * as THREE from 'three';

const NOISE_GLSL = /* glsl */`
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.08 + vec2(3.1, 7.4);
      a *= 0.5;
    }
    return v;
  }
`;

// Tapered, multi-tongue licking wok flame shader — rich crimson/orange/amber with subtle blue ignition base,
// sharp flickering wisps, ZERO milky pale-yellow teardrops or flat bottom seams!
export function makeFlameMaterial(seedOffset = 0.0, addBlend = false) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: addBlend ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uSeed: { value: seedOffset },
      uBlueBase: { value: addBlend ? 0.58 : 0.38 },
    },
    vertexShader: /* glsl */`
      uniform float uTime, uIntensity, uSeed;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      ${NOISE_GLSL}
      void main() {
        vUv = uv;
        vec3 p = position;
        float fastFlick = fbm(vec2(uv.x * 4.5 + uSeed, uv.y * 3.0 - uTime * 6.2)) - 0.5;
        float whip = sin(uv.y * 7.0 - uTime * 11.5 + uSeed * 6.3) * 0.06;
        float sway = pow(uv.y, 1.25) * (0.19 + 0.14 * uIntensity);
        p.x += (fastFlick * 1.15 + whip) * sway;
        p.z += (fbm(vec2(uv.x * 3.4 + uSeed + 5.7, uv.y * 2.8 - uTime * 5.1)) - 0.5) * sway * 0.85;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime, uIntensity, uSeed, uBlueBase;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      ${NOISE_GLSL}
      void main() {
        vec2 uv = vUv;
        // Domain-warped turbulent vertical flames -> crisp jagged tongues that lick & detach at tips!
        float warpX = (fbm(vec2(uv.x * 3.2 + uSeed, uv.y * 2.6 - uTime * 5.8)) - 0.5) * (0.18 + 0.34 * uv.y);
        float warpY = (fbm(vec2(uv.x * 5.0 - uSeed * 1.7, uv.y * 3.8 - uTime * 8.4)) - 0.5) * 0.14;
        vec2 wuv = vec2(uv.x + warpX, uv.y + warpY);

        float n1 = fbm(vec2(wuv.x * 5.8 + uSeed * 1.9, wuv.y * 3.6 - uTime * 7.8));
        float n2 = fbm(vec2(wuv.x * 11.4 - uSeed * 2.3, wuv.y * 6.8 - uTime * 13.2));
        float tongues = 0.55 + 0.45 * sin((wuv.x * 14.0 + uSeed * 4.0) + n1 * 3.2);
        float n = n1 * 0.52 + n2 * 0.30 + tongues * 0.18;

        // Curved base hugs wok rim cleanly with ZERO straight horizontal edge
        float xNorm = (uv.x - 0.5) * 2.0;
        float baseLift = 0.06 + 0.28 * pow(abs(xNorm), 1.65) + (n1 - 0.5) * 0.06;
        float yEff = clamp((uv.y - baseLift) / max(0.01, 1.0 - baseLift), 0.0, 1.0);

        // Taper fiercely into sharp wispy flame tips (never a fat rounded sausage!)
        float halfW = mix(0.46, 0.03, pow(yEff, 0.64)) * (0.68 + 0.62 * n);
        float dx = abs(uv.x - 0.5 + (n1 - 0.5) * 0.28 * yEff);
        float horiz = 1.0 - smoothstep(halfW * 0.18, halfW, dx);
        float vert = smoothstep(0.0, 0.16, yEff) * (1.0 - smoothstep(0.24, 0.96, yEff));

        // Break upper plume into detached licking flame wisps for authentic gas-wok fire
        float rawShape = horiz * vert * (0.58 + 1.05 * n);
        float alpha = smoothstep(0.30, 0.62, rawShape);

        // Fade smoothly at grazing angles so sheets never turn into hard vertical sticks
        float facing = smoothstep(0.10, 0.48, abs(dot(normalize(vWorldNormal), normalize(vViewDir))));
        alpha *= facing * clamp(uIntensity * ${addBlend ? '0.62' : '0.88'}, 0.0, ${addBlend ? '0.68' : '0.92'});
        if (alpha < 0.025) discard;

        // Deeper, linear-space saturated blackbody fire palette (fights ACES pastel-yellow desaturation!)
        // Vivid crimson outer tongues -> blazing fiery tangerine -> rich amber core -> crisp golden hot spot
        float heat = clamp(horiz * (1.0 - yEff * 0.80) * (0.48 + 0.78 * n2), 0.0, 1.0);
        vec3 crimson = vec3(0.68, 0.035, 0.002);
        vec3 redOrg  = vec3(1.18, 0.16, 0.004);
        vec3 orange  = vec3(1.32, 0.34, 0.012);
        vec3 gold    = vec3(1.30, 0.62, 0.045);
        vec3 hotCore = vec3(1.25, 0.84, 0.20);

        vec3 col = mix(crimson, redOrg, smoothstep(0.06, 0.30, heat));
        col = mix(col, orange, smoothstep(0.28, 0.56, heat));
        col = mix(col, gold, smoothstep(0.54, 0.80, heat));
        col = mix(col, hotCore, smoothstep(0.80, 0.99, heat));

        // Subtle bluish-cobalt gas-ignition root near the burner/rim base
        float blueKiss = (1.0 - smoothstep(0.0, 0.20, yEff)) * smoothstep(0.22, 0.72, horiz) * uBlueBase;
        col = mix(col, vec3(0.08, 0.44, 1.15), blueKiss);

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

// Smooth radial radiant heat glow shader for wok underside (ZERO sharp horizontal cutoff!)
export function makeWokHeatMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uLevel: { value: 0.0 },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uLevel;
      varying vec2 vUv;
      void main() {
        // vUv.y runs 0 at bottom center to 1 at outer radius of heat shell -> wider warm amber feather (ZERO black cutoff!)
        float radial = pow(clamp(1.0 - smoothstep(0.02, 0.98, vUv.y), 0.0, 1.0), 1.45);
        float alpha = radial * uLevel * 0.92;
        if (alpha < 0.005) discard;
        vec3 outerC = vec3(0.92, 0.24, 0.03);
        vec3 innerC = vec3(1.00, 0.62, 0.16);
        vec3 col = mix(outerC, innerC, pow(radial, 1.25));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

// High-pressure roaring blue-white jet burner flame shader
export function makeJetFlameMaterial(seedOffset = 0.0, weak = false) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPower: { value: weak ? 0.4 : 1.0 },
      uWeak: { value: weak ? 1.0 : 0.0 },
      uSeed: { value: seedOffset },
    },
    vertexShader: /* glsl */`
      uniform float uTime, uSeed;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.x += sin(uTime * 36.0 + uSeed * 11.0 + uv.y * 8.0) * 0.008 * uv.y;
        p.z += cos(uTime * 29.0 + uSeed * 7.0 + uv.y * 7.0) * 0.008 * uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime, uPower, uWeak, uSeed;
      varying vec2 vUv;
      ${NOISE_GLSL}
      void main() {
        float flicker = 0.84 + 0.22 * vnoise(vec2(uTime * 18.0 + uSeed, vUv.y * 4.5));
        float tip = 1.0 - smoothstep(0.20, 0.98, vUv.y);
        float dx = abs(vUv.x - 0.5) * 2.0;
        float cone = 1.0 - smoothstep(0.08, mix(0.95, 0.22, vUv.y), dx);
        float core = tip * cone * flicker;

        vec3 jetOuter = vec3(0.06, 0.40, 0.98);
        vec3 jetInner = vec3(0.45, 0.88, 1.00);
        vec3 weakOuter = vec3(0.14, 0.36, 0.78);
        vec3 weakTip = vec3(0.95, 0.56, 0.16);

        vec3 colJet = mix(jetOuter, jetInner, smoothstep(0.32, 0.85, core));
        vec3 colWeak = mix(weakOuter, weakTip, smoothstep(0.42, 0.85, vUv.y) * 0.65);
        vec3 col = mix(colJet, colWeak, uWeak);

        float alpha = smoothstep(0.06, 0.52, core) * uPower * (uWeak > 0.5 ? 0.62 : 0.85);
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

// Twilight-slate studio sky shader (rich warm-vs-cool separation, NO distracting white glare)
export function makeSkyMaterial({ top = 0x10192b, mid = 0x1e2e4a, horizon = 0x3b4d68, floor = 0x1a2333, warmGlow = 0.24 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      top: { value: new THREE.Color(top) },
      mid: { value: new THREE.Color(mid) },
      horizon: { value: new THREE.Color(horizon) },
      floorC: { value: new THREE.Color(floor) },
      uWarmGlow: { value: warmGlow },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }`,
    fragmentShader: /* glsl */`
      uniform vec3 top, mid, horizon, floorC;
      uniform float uWarmGlow;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float y = d.y;
        vec3 c = y > 0.0
          ? mix(mix(horizon, mid, smoothstep(0.0, 0.16, y)), top, smoothstep(0.14, 0.80, y))
          : mix(horizon, floorC, smoothstep(0.0, -0.18, y));
        float warmBand = exp(-pow((y - 0.05) * 4.5, 2.0)) * smoothstep(-0.2, -0.95, d.z) * uWarmGlow;
        c += vec3(0.75, 0.36, 0.09) * warmBand;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
  });
}
