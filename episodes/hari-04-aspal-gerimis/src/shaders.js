// Custom GLSL shaders for Hari 04:
// 1. Thin-film iridescent rainbow oil-water emulsion sheen on wet asphalt & pore surface
// 2. Glowing red laser slice plane (diegetic asphalt cut)
// 3. Hydro-oil contact-patch pressure ripple overlay (adapted from zach-d-films ripple concept)
// 4. Buoyancy water layer translucent shimmer
import * as THREE from 'three';

const NOISE_GLSL = /* glsl */`
  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.03 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }
`;

export function makeOilFilmMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uScrollZ: { value: 0 },
      uCenterGlow: { value: 0.0 },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime, uIntensity, uScrollZ, uCenterGlow;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      ${NOISE_GLSL}

      // Spectral thin-film interference approximation
      vec3 thinFilm(float d) {
        vec3 c = 0.5 + 0.5 * cos(6.28318 * (d + vec3(0.00, 0.33, 0.67)));
        return mix(vec3(0.18, 0.24, 0.34), c * vec3(1.05, 0.96, 1.12), 0.92);
      }

      void main() {
        vec2 p = vWorldPos.xz * 0.55 + vec2(0.0, uScrollZ * 0.55);
        float warp = fbm(p * 1.4 + vec2(uTime * 0.06, -uTime * 0.04));
        float film = fbm(p * 2.1 + warp * 1.9);
        float mask = smoothstep(0.30, 0.68, film);

        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(abs(dot(normalize(vNormalW), V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.0);

        // Organic rainbow band ripples across the slick
        float thickness = film * 2.6 + warp * 1.2 + fresnel * 1.15 + sin(uTime * 1.3 + vWorldPos.x * 2.1) * 0.08;
        vec3 rainbow = thinFilm(thickness);

        // Subtle warm/cool streetlight specular bounce inside oil patch
        float specBand = smoothstep(0.62, 0.95, sin(p.x * 5.0 + warp * 4.0) * 0.5 + 0.5);
        vec3 col = mix(rainbow, vec3(1.0, 0.88, 0.58), specBand * 0.16);

        // Soft outer fade so patch blends into wet asphalt seamlessly
        float edgeX = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x));
        float edgeY = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.86, 1.0, vUv.y));
        float patchFade = edgeX * edgeY;

        float alpha = mask * patchFade * (0.28 + 0.52 * fresnel + uCenterGlow * 0.25) * uIntensity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.86));
      }
    `,
  });
}

export function makeLaserSliceMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime, uOpacity;
      varying vec2 vUv;
      void main() {
        float beam = exp(-abs(vUv.y - 0.5) * 28.0);
        float halo = exp(-abs(vUv.y - 0.5) * 6.5) * 0.45;
        float scan = 0.72 + 0.28 * sin(vUv.x * 50.0 + uTime * 22.0);
        vec3 col = mix(vec3(1.0, 0.18, 0.18), vec3(1.0, 0.84, 0.65), beam * 0.8);
        float a = (beam + halo) * scan * uOpacity;
        if (a < 0.01) discard;
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.96));
      }
    `,
  });
}

export function makePressureRippleMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uColorA: { value: new THREE.Color('#FF4B4B') },
      uColorB: { value: new THREE.Color('#38E8FF') },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uProgress, uOpacity;
      uniform vec3 uColorA, uColorB;
      varying vec2 vUv;
      void main() {
        vec2 c = vUv - 0.5;
        float d = length(c) * 2.0;
        float r1 = exp(-pow((d - uProgress * 0.92) * 12.0, 2.0));
        float r2 = exp(-pow((d - max(0.0, uProgress - 0.22) * 0.92) * 10.0, 2.0)) * 0.65;
        float fade = (1.0 - smoothstep(0.65, 1.0, uProgress)) * (1.0 - smoothstep(0.85, 1.0, d));
        vec3 col = mix(uColorA, uColorB, clamp(d * 1.15, 0.0, 1.0));
        float a = (r1 + r2) * fade * uOpacity;
        if (a < 0.01) discard;
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.92));
      }
    `,
  });
}

export function makeWaterCrossSectionMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.72 },
      uOilTint: { value: 0.0 },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime, uOpacity, uOilTint;
      varying vec2 vUv;
      ${NOISE_GLSL}
      void main() {
        float w = sin(vUv.x * 16.0 + uTime * 3.0) * 0.018 + (fbm(vUv * 6.0 + vec2(uTime * 0.2, 0.0)) - 0.5) * 0.04;
        float topEdge = smoothstep(0.99, 0.92, vUv.y + w);
        vec3 deepWater = vec3(0.10, 0.48, 0.76);
        vec3 brightWater = vec3(0.22, 0.91, 1.00);
        vec3 waterCol = mix(deepWater, brightWater, pow(clamp(vUv.y, 0.0, 1.0), 1.4));

        // Subtle shimmer caustics
        float caust = pow(fbm(vec2(vUv.x * 9.0 + uTime * 0.4, vUv.y * 5.0 - uTime * 0.25)), 2.2) * 0.42;
        vec3 col = waterCol + vec3(0.35, 0.85, 1.0) * caust;

        // Bright cyan meniscus crest
        float crest = smoothstep(0.84, 0.96, vUv.y) * smoothstep(0.99, 0.95, vUv.y);
        col += vec3(0.55, 0.96, 1.0) * crest * 0.55;

        col = mix(col, vec3(0.96, 0.78, 0.28), uOilTint * 0.25);
        gl_FragColor = vec4(col, topEdge * uOpacity);
      }
    `,
  });
}

export function makeOilCrestMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.88 },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime, uOpacity;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      ${NOISE_GLSL}
      void main() {
        float n = fbm(vUv * vec2(7.0, 2.5) + vec2(uTime * 0.25, 0.0));
        // Golden amber motor oil topped with rainbow thin-film shimmer
        vec3 amber = vec3(0.94, 0.68, 0.14);
        vec3 darkOil = vec3(0.46, 0.30, 0.08);
        vec3 rainbow = 0.5 + 0.5 * cos(6.28318 * (n * 2.1 + vUv.x * 1.4 + uTime * 0.15 + vec3(0.0, 0.33, 0.67)));
        vec3 col = mix(darkOil, amber, smoothstep(0.12, 0.78, vUv.y));
        col = mix(col, rainbow * vec3(1.1, 1.0, 1.15), smoothstep(0.55, 0.96, vUv.y) * 0.62);
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
  });
}
