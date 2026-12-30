// Custom HalfFloat + DepthTexture Post-Processing Pipeline for Three.js r175
// Combines: Real Depth-of-Field (Bokeh) + Multi-Pass Bright Bloom + Underwater Water Refraction/CA + ACES Color Grade!
import * as THREE from 'three';

const FULLSCREEN_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export function createCinemaPost(renderer, width, height) {
  const halfW = Math.max(1, Math.floor(width / 2));
  const halfH = Math.max(1, Math.floor(height / 2));
  const qtrW = Math.max(1, Math.floor(width / 4));
  const qtrH = Math.max(1, Math.floor(height / 4));

  const mainRT = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    samples: 0,
  });
  mainRT.depthTexture = new THREE.DepthTexture(width, height);
  mainRT.depthTexture.type = THREE.UnsignedIntType;

  const bloomExtractRT = new THREE.WebGLRenderTarget(halfW, halfH, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  const blurRT1 = new THREE.WebGLRenderTarget(qtrW, qtrH, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  const blurRT2 = new THREE.WebGLRenderTarget(qtrW, qtrH, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });

  const flatScene = new THREE.Scene();
  const flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  flatScene.add(quad);

  // Pass 1: Bright Extract for Bloom
  const extractMat = new THREE.ShaderMaterial({
    uniforms: {
      uTex: { value: mainRT.texture },
      uThreshold: { value: 0.72 },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D uTex;
      uniform float uThreshold;
      void main() {
        vec3 col = texture2D(uTex, vUv).rgb;
        float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
        float soft = smoothstep(uThreshold - 0.16, uThreshold + 0.35, lum);
        gl_FragColor = vec4(col * soft, 1.0);
      }
    `,
  });

  // Pass 2/3: Separable 9-tap Gaussian Blur for creamy Bloom
  const blurMat = new THREE.ShaderMaterial({
    uniforms: {
      uTex: { value: null },
      uDir: { value: new THREE.Vector2(1 / qtrW, 0) },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D uTex;
      uniform vec2 uDir;
      void main() {
        vec3 sum = texture2D(uTex, vUv).rgb * 0.227027;
        sum += texture2D(uTex, vUv + uDir * 1.3846).rgb * 0.316216;
        sum += texture2D(uTex, vUv - uDir * 1.3846).rgb * 0.316216;
        sum += texture2D(uTex, vUv + uDir * 3.2308).rgb * 0.070270;
        sum += texture2D(uTex, vUv - uDir * 3.2308).rgb * 0.070270;
        gl_FragColor = vec4(sum, 1.0);
      }
    `,
  });

  // Pass 4: Composite — Depth of Field Bokeh + Underwater Refraction + Bloom + ACES ToneMap + Grade
  const finalMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: mainRT.texture },
      uDepth: { value: mainRT.depthTexture },
      uBloom: { value: blurRT2.texture },
      uRes: { value: new THREE.Vector2(width, height) },
      uNearFar: { value: new THREE.Vector2(0.1, 160) },
      uFocusDist: { value: 8.0 },
      uFocusRange: { value: 3.5 },
      uDofAmount: { value: 0.55 },
      uBloomStrength: { value: 0.58 },
      uWaterRefract: { value: 0.0 },
      uTime: { value: 0.0 },
      uExposure: { value: 1.08 },
      uWarmth: { value: 0.0 }, // 0 = marine cool-luminous, 1 = golden editorial
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D uColor, uDepth, uBloom;
      uniform vec2 uRes, uNearFar;
      uniform float uFocusDist, uFocusRange, uDofAmount, uBloomStrength;
      uniform float uWaterRefract, uTime, uExposure, uWarmth;

      float linearizeDepth(float d) {
        float z = d * 2.0 - 1.0;
        return (2.0 * uNearFar.x * uNearFar.y) /
               max(0.0001, (uNearFar.y + uNearFar.x - z * (uNearFar.y - uNearFar.x)));
      }

      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      vec3 acesFilm(vec3 x) {
        const float a = 2.51;
        const float b = 0.03;
        const float c = 2.43;
        const float d = 0.59;
        const float e = 0.14;
        return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
      }

      void main() {
        vec2 uv = vUv;

        // Subtle animated Snell water refraction ripple & edge chromatic dispersion
        vec2 refractOff = vec2(0.0);
        if (uWaterRefract > 0.001) {
          float w1 = sin(uv.y * 26.0 + uTime * 3.4 + sin(uv.x * 9.0 + uTime * 1.9) * 1.6);
          float w2 = cos(uv.x * 22.0 - uTime * 2.8 + cos(uv.y * 11.0 - uTime * 1.6) * 1.4);
          vec2 edge = uv - 0.5;
          float edgeMask = 0.35 + 0.9 * dot(edge, edge);
          refractOff = vec2(w1, w2) * 0.0038 * uWaterRefract * edgeMask;
          uv = clamp(uv + refractOff, vec2(0.001), vec2(0.999));
        }

        vec2 px = 1.0 / uRes;
        float zCenter = linearizeDepth(texture2D(uDepth, uv).r);
        float cocCenter = clamp((abs(zCenter - uFocusDist) - uFocusRange * 0.45) / max(0.5, zCenter), 0.0, 1.0) * uDofAmount * 7.5;

        // Golden-angle Bokeh DoF (14 taps)
        vec3 col = texture2D(uColor, uv).rgb;
        float weightSum = 1.0;
        if (cocCenter > 0.35) {
          float rot = hash2(gl_FragCoord.xy) * 6.2831853;
          for (int i = 0; i < 14; i++) {
            float r = sqrt((float(i) + 0.5) / 14.0) * cocCenter;
            float a = float(i) * 2.3999632 + rot;
            vec2 oUv = clamp(uv + vec2(cos(a), sin(a)) * r * px, vec2(0.001), vec2(0.999));
            float zSample = linearizeDepth(texture2D(uDepth, oUv).r);
            float w = zSample >= zCenter - 0.6 ? 1.0 : 0.45;
            col += texture2D(uColor, oUv).rgb * w;
            weightSum += w;
          }
          col /= weightSum;
        }

        // Subtle chromatic dispersion on refraction edge
        if (uWaterRefract > 0.02) {
          float ca = 0.0022 * uWaterRefract * length(vUv - 0.5) * 1.8;
          col.r = mix(col.r, texture2D(uColor, clamp(uv + vec2(ca, 0.0), 0.0, 1.0)).r, 0.45);
          col.b = mix(col.b, texture2D(uColor, clamp(uv - vec2(ca, 0.0), 0.0, 1.0)).b, 0.45);
        }

        // Additive Creamy Bloom
        vec3 bloom = texture2D(uBloom, uv).rgb;
        col += bloom * uBloomStrength;

        // Exposure + ACES Filmic Tone Mapping
        col *= uExposure;
        col = acesFilm(col);

        // Linear -> sRGB
        col = mix(col * 12.92, 1.055 * pow(max(col, vec3(1e-5)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), col));

        // Gentle cinematic color grade + lifted marine shadows (NO crushed black!)
        vec3 shadowTint = mix(vec3(0.018, 0.044, 0.068), vec3(0.032, 0.028, 0.022), uWarmth);
        vec3 highlightTint = mix(vec3(0.98, 1.02, 1.04), vec3(1.05, 1.01, 0.94), uWarmth);
        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        col = max(col, shadowTint * (1.0 - smoothstep(0.0, 0.35, luma)));
        col *= mix(vec3(1.0), highlightTint, smoothstep(0.35, 0.95, luma));

        // Slight vibrance boost for marine cyan & gold highlights
        float mx = max(col.r, max(col.g, col.b));
        float mn = min(col.r, min(col.g, col.b));
        float sat = mx - mn;
        col = mix(vec3(luma), col, 1.12 - sat * 0.12);

        // Soft vignette (never crushes corners dark!)
        vec2 q = vUv - 0.5;
        q.x *= 0.85;
        float vig = mix(1.03, 0.80, smoothstep(0.28, 0.88, length(q)));
        col *= vig;

        // Very subtle film grain
        float grain = (hash2(gl_FragCoord.xy + fract(uTime * 7.3) * 19.0) - 0.5) * 0.018;
        col += grain;

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  });

  function render(scene, camera, opts = {}) {
    const {
      focusDist = 8.0,
      focusRange = 4.0,
      dofAmount = 0.50,
      bloomStrength = 0.58,
      bloomThreshold = 0.72,
      waterRefract = 0.0,
      time = 0.0,
      exposure = 1.08,
      warmth = 0.0,
      clearColor = '#081b2e',
    } = opts;

    renderer.setRenderTarget(mainRT);
    renderer.setClearColor(clearColor, 1);
    renderer.clear(true, true, false);
    renderer.render(scene, camera);

    // Extract bright regions
    extractMat.uniforms.uThreshold.value = bloomThreshold;
    quad.material = extractMat;
    renderer.setRenderTarget(bloomExtractRT);
    renderer.render(flatScene, flatCam);

    // 2-pass separable Gaussian blur (twice for wide soft glow!)
    blurMat.uniforms.uTex.value = bloomExtractRT.texture;
    blurMat.uniforms.uDir.value.set(2.2 / qtrW, 0);
    quad.material = blurMat;
    renderer.setRenderTarget(blurRT1);
    renderer.render(flatScene, flatCam);

    blurMat.uniforms.uTex.value = blurRT1.texture;
    blurMat.uniforms.uDir.value.set(0, 2.2 / qtrH);
    renderer.setRenderTarget(blurRT2);
    renderer.render(flatScene, flatCam);

    blurMat.uniforms.uTex.value = blurRT2.texture;
    blurMat.uniforms.uDir.value.set(1.2 / qtrW, 0);
    renderer.setRenderTarget(blurRT1);
    renderer.render(flatScene, flatCam);

    blurMat.uniforms.uTex.value = blurRT1.texture;
    blurMat.uniforms.uDir.value.set(0, 1.2 / qtrH);
    renderer.setRenderTarget(blurRT2);
    renderer.render(flatScene, flatCam);

    // Final composite
    finalMat.uniforms.uNearFar.value.set(camera.near, camera.far);
    finalMat.uniforms.uFocusDist.value = focusDist;
    finalMat.uniforms.uFocusRange.value = focusRange;
    finalMat.uniforms.uDofAmount.value = dofAmount;
    finalMat.uniforms.uBloomStrength.value = bloomStrength;
    finalMat.uniforms.uWaterRefract.value = waterRefract;
    finalMat.uniforms.uTime.value = time;
    finalMat.uniforms.uExposure.value = exposure;
    finalMat.uniforms.uWarmth.value = warmth;

    quad.material = finalMat;
    renderer.setRenderTarget(null);
    renderer.render(flatScene, flatCam);
  }

  return { render };
}
