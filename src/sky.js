// One background draw: moving cloud banks and celestial discs share world directions.
// The scene owns the clock and the east-to-west paths, including reduced motion.
export function createSky(THREE) {
  const uniforms = {
    uTime: { value: 0 },
    uTop: { value: new THREE.Color(0x8d9291) },
    uHorizon: { value: new THREE.Color(0xddbc8e) },
    uSunDirection: { value: new THREE.Vector3(13, 7, -8).normalize() },
    uSunColor: { value: new THREE.Color(0xffbd76) },
    uSunOpacity: { value: 1 },
    uSunSize: { value: .014 },
    uMoonDirection: { value: new THREE.Vector3(-13, 11, 8).normalize() },
    uMoonOpacity: { value: 0 },
    uNight: { value: 0 }
  };
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
    uniforms,
    vertexShader: `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      uniform float uTime, uSunOpacity, uSunSize, uMoonOpacity, uNight;
      uniform vec3 uTop, uHorizon, uSunDirection, uSunColor, uMoonDirection;
      varying vec3 vDirection;

      float hash(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * .1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }
      float noise(vec2 p) {
        vec2 cell = floor(p), f = fract(p);
        vec2 s = f * f * (3. - 2. * f);
        return mix(mix(hash(cell), hash(cell + vec2(1., 0.)), s.x),
          mix(hash(cell + vec2(0., 1.)), hash(cell + 1.), s.x), s.y);
      }
      float fbm(vec2 p) {
        float value = 0.;
        float weight = .533;
        mat2 turn = mat2(.80, -.60, .60, .80);
        for (int i = 0; i < 4; i++) {
          value += noise(p) * weight;
          p = turn * p * 2.03 + vec2(13.7, 9.2);
          weight *= .5;
        }
        return value;
      }
      float crater(vec2 p, vec2 center, float radius) {
        float r = length(p - center) / radius;
        return -.12 * (1. - smoothstep(.55, .95, r))
          + .065 * (smoothstep(.76, .91, r) - smoothstep(.96, 1.16, r));
      }
      void main() {
        vec3 d = normalize(vDirection);
        float height = d.y;
        float aboveHorizon = smoothstep(-.012, .025, height);
        vec3 color = mix(uHorizon, uTop, smoothstep(-.025, .68, height));
        // A subdued belt keeps the horizon distinct without painting the entire sky orange.
        float sunDot = clamp(dot(d, uSunDirection), -1., 1.);
        float sunAngle = sqrt(max(0., 2. * (1. - sunDot)));
        float dayDisc = (1. - smoothstep(uSunSize * .92, uSunSize, sunAngle))
          * uSunOpacity * aboveHorizon;
        float sunGlow = exp(-sunAngle * 11.) * .22 * uSunOpacity * aboveHorizon;
        color += uSunColor * sunGlow;

        // Project an elevated cloud layer; all presets use the same slow world-space wind.
        vec2 plane = d.xz / max(height + .23, .23);
        vec2 flow = vec2(uTime * .010, uTime * .0035);
        vec2 p = plane * vec2(1.55, 1.85) + flow;
        float broad = fbm(p);
        float fine = noise(p * 7.1 + vec2(-uTime * .007, uTime * .004));
        float cloud = smoothstep(.49, .685, broad + (fine - .5) * .11);
        cloud *= smoothstep(.015, .16, height);
        float lightFacing = pow(max(0., sunDot), 3.);
        float volume = clamp((broad - .46) * 2.6, 0., 1.);
        vec3 cloudShade = mix(uTop * .72, uHorizon * .92, .52 + lightFacing * .27);
        vec3 cloudLight = mix(vec3(.91, .91, .84), uHorizon * 1.16, .48);
        cloudLight = mix(cloudLight, uTop * 1.45 + vec3(.035), uNight);
        vec3 cloudColor = mix(cloudLight, cloudShade, volume * .64);
        cloudColor += uSunColor * lightFacing * (1. - volume) * .10 * (1. - uNight);

        // Stable stars emerge gently at night and are covered by the cloud layer.
        if (uNight > .01 && height > .04) {
          vec2 starGrid = vec2(atan(d.z, d.x) * 112., asin(d.y) * 92.);
          vec2 starCell = floor(starGrid);
          float seed = hash(starCell + 7.3);
          vec2 starCenter = vec2(hash(starCell + 19.1), hash(starCell + 31.7));
          float star = (1. - smoothstep(.018, .068, length(fract(starGrid) - starCenter)))
            * step(.9955, seed) * smoothstep(.04, .3, height);
          color += vec3(.55, .65, .79) * star * uNight * .52;
        }

        // The sun disc uses the exact direction of the shadow-casting light.
        color = mix(color, uSunColor * 3.1, dayDisc);

        // Full moon opposite the sun: a deliberate visual preset, not a dated ephemeris.
        float moonDot = clamp(dot(d, uMoonDirection), -1., 1.);
        float moonAngle = sqrt(max(0., 2. * (1. - moonDot)));
        float moonRadius = .016;
        if (uMoonOpacity > .001 && moonAngle < moonRadius * 1.12 && height > 0.) {
          vec3 east = normalize(cross(vec3(0., 1., 0.), uMoonDirection));
          vec3 up = normalize(cross(uMoonDirection, east));
          vec2 uv = vec2(dot(d, east), dot(d, up)) / moonRadius;
          float mask = 1. - smoothstep(.94, 1., length(uv));
          vec3 normal = vec3(uv, sqrt(max(0., 1. - dot(uv, uv))));
          float lighting = .24 + .76 * max(0., dot(normal, normalize(vec3(.025, .02, 1.))));
          float terrain = .90 + (noise(uv * 9.5) - .5) * .16;
          terrain += crater(uv, vec2(-.30, .27), .24);
          terrain += crater(uv, vec2(.31, -.20), .18);
          terrain += crater(uv, vec2(-.15, -.43), .13);
          terrain += crater(uv, vec2(.38, .40), .11);
          vec3 moonColor = vec3(.69, .78, .86) * lighting * terrain * 1.65;
          color = mix(color, moonColor, mask * uMoonOpacity * aboveHorizon);
        }
        color += vec3(.20, .28, .38) * exp(-moonAngle * 25.) * uMoonOpacity * .13 * aboveHorizon;
        color = mix(color, cloudColor, cloud * .91);
        gl_FragColor = vec4(color, 1.);
      }
    `
  });
  const group = new THREE.Mesh(new THREE.SphereGeometry(130, 32, 16), material);
  group.name = 'World sky with clouds, sun and moon';
  // Shade visible sky gaps after opaque foliage; covered pixels fail depth early.
  group.renderOrder = 1000;
  group.frustumCulled = false;
  const update = ({time = 0, top, horizon, sunDirection, sunColor, sunOpacity = 1,
    sunSize = .014, moonDirection, moonOpacity = 0, night = 0, cameraPosition} = {}) => {
    uniforms.uTime.value = time;
    if (top) uniforms.uTop.value.copy(top);
    if (horizon) uniforms.uHorizon.value.copy(horizon);
    if (sunDirection) uniforms.uSunDirection.value.copy(sunDirection).normalize();
    if (sunColor) uniforms.uSunColor.value.copy(sunColor);
    if (moonDirection) uniforms.uMoonDirection.value.copy(moonDirection).normalize();
    uniforms.uSunOpacity.value = THREE.MathUtils.clamp(sunOpacity, 0, 1);
    uniforms.uSunSize.value = sunSize;
    uniforms.uMoonOpacity.value = THREE.MathUtils.clamp(moonOpacity, 0, 1);
    uniforms.uNight.value = THREE.MathUtils.clamp(night, 0, 1);
    if (cameraPosition) group.position.copy(cameraPosition);
  };
  const diagnostics = {
    cloudLayers: 1,
    cloudMotion: 'slow world-space drift with evolving edges',
    celestialRendering: 'shared directional background shader',
    moonPhase: 'full moon artistic preset opposite sun',
    drawCalls: 1,
    triangles: group.geometry.index.count / 3
  };
  group.userData.skyDetails = diagnostics;
  return {group, update, uniforms, diagnostics};
}
