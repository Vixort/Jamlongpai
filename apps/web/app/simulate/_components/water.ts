import * as THREE from 'three';

/**
 * Flood water surface. The simulation's depth grid arrives as a texture: RGB is the legend colour
 * for that depth (so the map still reads against the depth key), A is the depth itself (0–2 m).
 *
 * On top of the legend colour the shader adds what makes it look like water:
 * - ripples: two octaves of drifting noise bent into the surface normal
 * - fresnel: looking across the water it mirrors the overcast sky; looking down you see the colour
 * - a soft sun glint
 * - murk: shallow water is see-through, deep water opaque
 * - ragged, feathered edges instead of the 10 m grid squares
 * - rain: expanding rings where drops land, more of them the harder it rains
 */
export function waterMaterial(depthTex: THREE.Texture, sunDir: THREE.Vector3) {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uDepth: { value: null },
        uTime: { value: 0 },
        uRain: { value: 0 },
        uNight: { value: 0 },
        uSun: { value: sunDir.clone().normalize() },
        uSkyLow: { value: new THREE.Color('#6F8A90') },
        uSkyHigh: { value: new THREE.Color('#A9BEC1') },
        uSunColor: { value: new THREE.Color('#FFE6C4') },
      },
    ]),
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vec4 mvPosition = viewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      uniform sampler2D uDepth;
      uniform float uTime;
      uniform float uRain;
      uniform float uNight;
      uniform vec3 uSun;
      uniform vec3 uSkyLow;
      uniform vec3 uSkyHigh;
      uniform vec3 uSunColor;
      varying vec2 vUv;
      varying vec3 vWorld;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      // Wind ripples: two drifting octaves.
      float waves(vec2 p) {
        return noise(p * 0.35 + vec2(uTime * 0.12, uTime * 0.05)) * 0.6
             + noise(p * 0.9 - vec2(uTime * 0.07, -uTime * 0.11)) * 0.4;
      }
      // Rain rings on a 2.5 m grid: each cell has its own drop timing; only some fall, by intensity.
      vec2 rings(vec2 p, float offset) {
        vec2 cell = floor(p / 2.5 + offset);
        vec2 grad = vec2(0.0);
        for (int j = -1; j <= 1; j++)
          for (int i = -1; i <= 1; i++) {
            vec2 c = cell + vec2(float(i), float(j));
            float h = hash(c);
            if (h > uRain) continue;
            vec2 centre = (c + 0.2 + 0.6 * vec2(hash(c + 3.1), hash(c + 7.7)) - offset) * 2.5;
            float age = fract(uTime * 0.9 + h * 7.0);
            vec2 d = p - centre;
            float r = length(d);
            float ring = r - age * 1.6;
            float wave = exp(-ring * ring * 60.0) * (1.0 - age);
            grad += (r > 0.001 ? d / r : vec2(0.0)) * wave * sin(ring * 30.0);
          }
        return grad;
      }

      void main() {
        vec2 p = vec2(vWorld.x, -vWorld.z);
        vec4 tex = texture2D(uDepth, vUv);
        float depth = tex.a * 2.0;

        // Feathered, ragged shoreline: nudge the threshold with noise so it follows no grid.
        float edge = depth + (noise(p * 0.12) - 0.5) * 0.08 + (noise(p * 0.5) - 0.5) * 0.03;
        float shore = smoothstep(0.02, 0.09, edge);
        if (shore <= 0.001) discard;

        // Surface normal from the ripple height field, plus rain rings.
        float e = 0.6;
        float h0 = waves(p);
        vec2 slope = vec2(waves(p + vec2(e, 0.0)) - h0, waves(p + vec2(0.0, e)) - h0) / e * 0.35;
        if (uRain > 0.0) slope += (rings(p, 0.0) + rings(p, 0.5)) * 0.35;
        vec3 n = normalize(vec3(-slope.x, 1.0, slope.y));

        vec3 V = normalize(cameraPosition - vWorld);
        float cosT = clamp(dot(n, V), 0.0, 1.0);
        float fresnel = 0.03 + 0.97 * pow(1.0 - cosT, 5.0);
        vec3 R = reflect(-V, n);
        vec3 sky = mix(uSkyLow, uSkyHigh, clamp(R.y, 0.0, 1.0));
        float glint = pow(max(dot(R, normalize(uSun)), 0.0), 180.0) * 1.4;

        // Murk: ankle-deep water shows the street through it, chest-deep is solid colour.
        float murk = smoothstep(0.0, 1.0, depth);
        // Dimmer after dark, but still bright enough to read against the depth legend.
        vec3 body = tex.rgb * mix(1.08, 0.88, murk) * mix(1.0, 0.5, uNight);
        vec3 col = mix(body, sky, fresnel * 0.4) + uSunColor * glint;
        float alpha = mix(0.42, 0.86, murk);
        alpha = max(alpha, fresnel * 0.9) * shore;

        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
  // UniformsUtils.merge clones textures; the depth texture must be the live one we keep updating.
  (m.uniforms.uDepth as THREE.IUniform).value = depthTex;
  return m;
}
