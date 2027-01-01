import * as THREE from 'three';

export function createSkyDome(preset) {
  const uniforms = {
    uTopColor: { value: new THREE.Color(preset.skyTop) },
    uMidColor: { value: new THREE.Color(preset.skyMid) },
    uBottomColor: { value: new THREE.Color(preset.skyBottom) },
    uSunDir: { value: new THREE.Vector3(...preset.sunDir).normalize() },
    uSunColor: { value: new THREE.Color(preset.sunColor) },
    uSunSize: { value: preset.sunSize ?? 0.996 },
    uStarAlpha: { value: preset.starAlpha ?? 0.0 },
    uTime: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uBottomColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunSize;
      uniform float uStarAlpha;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

        vec3 col = mix(uBottomColor, uMidColor, smoothstep(0.32, 0.56, h));
        col = mix(col, uTopColor, smoothstep(0.55, 0.96, h));

        // Soft sun / moon disc + atmospheric halo
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float halo = pow(sunDot, 7.0) * 0.42;
        float corona = pow(sunDot, 48.0) * 0.65;
        float disc = smoothstep(uSunSize - 0.0025, uSunSize, sunDot);
        col += uSunColor * (halo + corona + disc * 1.1);

        // Twinkling stars for twilight / night
        if (uStarAlpha > 0.01 && dir.y > 0.06) {
          vec3 grid = floor(dir * 120.0);
          float rnd = hash(grid);
          if (rnd > 0.992) {
            float twinkle = 0.55 + 0.45 * sin(uTime * 2.4 + rnd * 900.0);
            float fade = smoothstep(0.06, 0.35, dir.y);
            col += vec3(0.92, 0.96, 1.0) * uStarAlpha * twinkle * fade * 0.95;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(185, 28, 18), mat);
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}

export function createWaterMaterial(preset = {}) {
  const uniforms = {
    uTime: { value: 0 },
    uDeepColor: { value: new THREE.Color(preset.waterDeep || '#0f4c69') },
    uShallowColor: { value: new THREE.Color(preset.waterShallow || '#28a9b8') },
    uFoamColor: { value: new THREE.Color(preset.waterFoam || '#d9f8ff') },
    uSunDir: { value: new THREE.Vector3(...(preset.sunDir || [0.6, 0.7, 0.4])).normalize() },
    uSunColor: { value: new THREE.Color(preset.sunColor || '#fff2d0') },
    uOpacity: { value: preset.waterOpacity ?? 0.9 },
  };

  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w1 = sin(p.x * 1.45 + uTime * 2.1) * 0.035;
        float w2 = cos(p.y * 1.75 - uTime * 1.8) * 0.028;
        p.z += w1 + w2;

        // Approximate perturbed normal in plane space (rotated X -90deg in world)
        float dx = cos(p.x * 1.45 + uTime * 2.1) * 0.05;
        float dy = -sin(p.y * 1.75 - uTime * 1.8) * 0.048;
        vec3 n = normalize(vec3(-dx, -dy, 1.0));

        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * n);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uFoamColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 n = normalize(vNormalW);

        float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 2.5);
        float caustic = sin(vWorldPos.x * 2.2 + uTime * 1.4) * cos(vWorldPos.z * 2.6 - uTime * 1.6);
        float caustic2 = sin((vWorldPos.x + vWorldPos.z) * 3.1 - uTime * 1.9);
        float shimmer = smoothstep(0.25, 0.95, caustic * 0.5 + caustic2 * 0.5 + 0.35);

        vec3 base = mix(uDeepColor, uShallowColor, clamp(0.28 + fresnel * 0.65 + shimmer * 0.25, 0.0, 1.0));

        // Crisp specular glints
        vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(n, halfVec), 0.0), 64.0) * 1.35;
        base += uSunColor * spec;

        // Soft shoreline foam along UV borders
        float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float waveFoam = sin(vWorldPos.x * 3.5 + vWorldPos.z * 2.5 + uTime * 2.6) * 0.015;
        float foam = 1.0 - smoothstep(0.01, 0.095 + waveFoam, edge);
        base = mix(base, uFoamColor, foam * 0.58);

        gl_FragColor = vec4(base, uOpacity);
      }
    `,
  });
}

export function createLightConeMaterial(colorHex = '#ffcb74', opacity = 0.22) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        // vUv.y == 1 at apex, 0 at wide bottom opening
        float verticalFade = smoothstep(0.0, 0.42, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        vec3 v = normalize(vViewPos);
        float edgeSoft = pow(abs(dot(normalize(vNormalV), v)), 1.35);
        float alpha = verticalFade * edgeSoft * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

export function createPlacementRingMaterial(colorHex = '#4eff78') {
  const uniforms = {
    uColor: { value: new THREE.Color(colorHex) },
    uTime: { value: 0 },
  };
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float dist = length(p);
        if (dist > 1.0) discard;

        float angle = atan(p.y, p.x);
        float dash = step(0.0, sin(angle * 10.0 - uTime * 3.2));
        float outerRing = smoothstep(0.84, 0.89, dist) * (1.0 - smoothstep(0.95, 1.0, dist));
        float innerRing = smoothstep(0.32, 0.36, dist) * (1.0 - smoothstep(0.41, 0.45, dist));
        float pulse = smoothstep(0.0, 0.9, 1.0 - abs(dist - fract(uTime * 0.65))) * 0.14;
        float fill = (1.0 - dist) * 0.12;

        float alpha = outerRing * (0.35 + 0.65 * dash) + innerRing * 0.55 + pulse + fill;
        gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.92));
      }
    `,
  });
}

export function createShockwaveMaterial(colorHex = '#62ff6e') {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uProgress: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uProgress;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float d = length(p);
        float radius = mix(0.15, 0.96, uProgress);
        float width = mix(0.22, 0.07, uProgress);
        float ring = 1.0 - smoothstep(0.0, width, abs(d - radius));
        float alpha = ring * (1.0 - uProgress) * 0.95;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(uColor * 1.4, alpha);
      }
    `,
  });
}

// Cinematic miniature diorama color grading pass:
// subtle S-curve micro-contrast, warm-highlight / cool-shadow split toning, and optical vignette.
export const MiniatureGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uContrast: { value: 1.08 },
    uSaturation: { value: 1.12 },
    uVignette: { value: 0.28 },
    uWarmth: { value: 0.03 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uVignette;
    uniform float uWarmth;
    varying vec2 vUv;

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;

      // Subtle filmic S-curve lift/contrast in linear HDR space
      col = max(col, vec3(0.0));
      vec3 curved = pow(col, vec3(uContrast));

      // Gentle saturation boost for rich painted-maquette vibrance
      float luma = dot(curved, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), curved, uSaturation);

      // Subtle warm-key / cool-shadow split toning
      float hi = smoothstep(0.25, 0.95, luma);
      float lo = 1.0 - smoothstep(0.0, 0.42, luma);
      col += vec3(uWarmth, uWarmth * 0.45, -uWarmth * 0.5) * hi;
      col += vec3(-uWarmth * 0.35, -uWarmth * 0.1, uWarmth * 0.65) * lo;

      // Smooth optical lens vignette
      vec2 d = (vUv - 0.5) * 1.65;
      float vig = 1.0 - dot(d, d) * uVignette;
      col *= clamp(vig, 0.55, 1.0);

      gl_FragColor = vec4(max(col, vec3(0.0)), tex.a);
    }
  `,
};
