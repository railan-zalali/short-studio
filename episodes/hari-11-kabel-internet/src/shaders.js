// Custom GLSL Shaders: Water Surface Refraction, Atmospheric Fresnel, Volumetric God-Rays, Laser Streams
import * as THREE from 'three';

// 1. Fresnel Atmospheric Halo for Sunlit Earth
export function createAtmosphereMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    uniforms: {
      uColor: { value: new THREE.Color('#38c8ff') },
      uSunDir: { value: new THREE.Vector3(0.65, 0.45, 0.6).normalize() },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      uniform vec3 uColor;
      uniform vec3 uSunDir;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float rim = pow(clamp(0.72 - dot(vNormal, viewDir), 0.0, 1.0), 3.2);
        float sun = 0.48 + 0.52 * clamp(dot(-vNormal, uSunDir) * 0.8 + 0.35, 0.0, 1.0);
        gl_FragColor = vec4(uColor * (1.25 * rim * sun), rim * sun * 0.92);
      }
    `,
  });
}

// 2. Animated Underwater Water Surface Shader (Snell Fresnel + Sunlit Caustic Sparkles + Wave Displacement!)
export function createWaterSurfaceMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color('#095880') },
      uShallowColor: { value: new THREE.Color('#2ce4ff') },
      uSunDir: { value: new THREE.Vector3(0.25, 0.92, -0.3).normalize() },
      uOpacity: { value: 0.90 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w = sin(p.x * 0.85 + uTime * 2.1) * 0.22 +
                  cos(p.z * 0.72 - uTime * 1.7) * 0.19 +
                  sin((p.x + p.z) * 1.65 + uTime * 2.8) * 0.09;
        p.y += w;
        vWave = w;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepColor, uShallowColor, uSunDir;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vWave;

      float waveFn(vec2 p) {
        return sin(p.x * 1.6 + uTime * 2.4) * cos(p.y * 1.4 - uTime * 1.9) * 0.5 +
               sin(p.x * 3.1 - p.y * 2.3 + uTime * 3.1) * 0.25;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float h0 = waveFn(p);
        float hx = waveFn(p + vec2(0.12, 0.0));
        float hz = waveFn(p + vec2(0.0, 0.12));
        vec3 n = normalize(vec3((h0 - hx) * 2.4, 1.0, (h0 - hz) * 2.4));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        // Works smoothly from BOTH above and below the water surface (Snell's window!)
        float facing = abs(dot(n, viewDir));
        float fresnel = pow(1.0 - facing, 2.6);

        // Refracted chromatic caustic sparkle
        float c1 = pow(clamp(0.5 + 0.5 * sin(p.x * 2.3 + uTime * 2.2) * cos(p.y * 2.1 - uTime * 1.8), 0.0, 1.0), 4.0);
        float c2 = pow(clamp(0.5 + 0.5 * sin(p.x * 3.7 - p.y * 2.9 - uTime * 2.9), 0.0, 1.0), 5.0);
        vec3 col = mix(uDeepColor, uShallowColor, clamp(fresnel * 0.72 + c1 * 0.35 + vWave * 0.55 + 0.22, 0.0, 1.0));

        // Sun glint specular
        vec3 halfV = normalize(uSunDir + (viewDir.y < 0.0 ? -viewDir : viewDir));
        float spec = pow(max(dot(n, halfV), 0.0), 48.0);
        col += vec3(0.92, 0.98, 1.0) * (spec * 1.45 + c2 * 0.65);

        // Soft circular horizon fade so no hard plane edges ever show
        float radial = length(vWorldPos.xz) / 28.0;
        float edgeFade = 1.0 - smoothstep(0.58, 1.0, radial);

        gl_FragColor = vec4(col, uOpacity * edgeFade * (0.55 + 0.45 * fresnel + c1 * 0.22));
      }
    `,
  });
}

// 3. Volumetric Underwater God-Ray Shaft Shader
export function createGodRayMaterial(colorHex = '#62e8ff', opacity = 0.22) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uSeed: { value: 1.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime, uOpacity, uSeed;
      uniform vec3 uColor;
      void main() {
        // Soft top-to-bottom attenuation + horizontal Gaussian beam profile + shimmer streaks
        float edge = sin(vUv.x * 3.1415926);
        edge = pow(max(edge, 0.0), 2.2);
        float vertical = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
        float streak = 0.65 + 0.35 * sin(vUv.x * 24.0 + uTime * 1.5 + uSeed * 6.0);
        float pulse = 0.80 + 0.20 * sin(uTime * 1.1 + uSeed * 4.3);
        float a = edge * vertical * streak * pulse * uOpacity;
        gl_FragColor = vec4(uColor * 1.3, a);
      }
    `,
  });
}

// 4. Volumetric Laser Stream Shader (Internal Reflection Pulse along Glass Fiber Core!)
export function createLaserStreamMaterial(colorHex = '#48f2ff', speed = 2.6, freq = 5.0) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uSpeed: { value: speed },
      uFreq: { value: freq },
      uIntensity: { value: 1.65 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      uniform float uTime, uSpeed, uFreq, uIntensity;
      uniform vec3 uColor;
      void main() {
        vec3 n = normalize(vNormal);
        vec3 v = normalize(vViewPos);
        float core = pow(abs(dot(n, v)), 1.4);
        float packet = pow(max(0.0, sin((vUv.y * uFreq - uTime * uSpeed) * 6.2831853)), 6.0);
        float packet2 = pow(max(0.0, sin((vUv.y * uFreq * 1.7 - uTime * uSpeed * 1.35 + 1.2) * 6.2831853)), 10.0);
        float zig = 0.72 + 0.28 * sin(vUv.x * 18.0 + vUv.y * 12.0 - uTime * 8.0);
        vec3 col = mix(uColor, vec3(1.0, 1.0, 1.0), packet * 0.75 + packet2 * 0.5);
        float a = clamp((0.36 + packet * 0.75 + packet2 * 0.55) * core * zig, 0.0, 1.0);
        gl_FragColor = vec4(col * uIntensity * (0.65 + packet * 0.95), a);
      }
    `,
  });
}

// 5. Electric High-Voltage Copper Arc Shimmer (10.000 V DC)
export function createElectricArcMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime, uIntensity;
      void main() {
        float w1 = sin(vUv.y * 28.0 - uTime * 14.0 + sin(vUv.x * 18.0) * 1.8);
        float w2 = cos(vUv.x * 22.0 + uTime * 18.0 - vUv.y * 16.0);
        float bolt = pow(max(0.0, 1.0 - abs(w1 * 0.6 + w2 * 0.4)), 9.0);
        float ring = 0.4 + 0.6 * sin(vUv.y * 14.0 + uTime * 9.0);
        vec3 col = mix(vec3(1.0, 0.65, 0.14), vec3(1.0, 0.96, 0.75), bolt);
        float a = (bolt * 0.92 + 0.16 * ring) * uIntensity;
        gl_FragColor = vec4(col * (1.2 + bolt * 1.3), clamp(a, 0.0, 1.0));
      }
    `,
  });
}
