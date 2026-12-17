import * as THREE from 'three';

// Instanced grass blades in a square patch that wraps around the player.
// The vertex shader moves each blade by whole patch widths so that it stays near the
// player, which makes the field endless with no per-frame CPU work. Blades keep their
// world position, so they do not slide as the player walks. Near the patch edge they
// shrink to nothing, and fog hides what is left.
//
// Sizes and colours follow grass.blend: a dense short layer and a sparse long,
// yellow-green layer about four times as tall. That file stores its grass as hair
// particles, which glTF cannot hold, so the blades are made here.

const SEGMENTS = 4;
const MAX_CLEARINGS = 10; // how many circles without grass the shader checks

function bladeGeometry() {
  // A tapered strip from y = 0 to y = 1, width 1 at the base, closing to a point.
  const positions = [];
  const indices = [];
  for (let i = 0; i < SEGMENTS; i++) {
    const y = i / SEGMENTS;
    const w = 0.5 * (1 - y ** 1.6);
    positions.push(-w, y, 0, w, y, 0);
  }
  positions.push(0, 1, 0);
  for (let i = 0; i < SEGMENTS - 1; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const last = (SEGMENTS - 1) * 2;
  indices.push(last, last + 1, last + 2);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  return g;
}

const vertexShader = /* glsl */ `
  #include <fog_pars_vertex>
  #define MAX_CLEARINGS ${MAX_CLEARINGS}
  uniform float uTime;
  uniform vec3 uPlayer;
  uniform vec3 uClear[MAX_CLEARINGS]; // circles with no grass: x, z, radius
  uniform float uSize;
  uniform float uWidth;
  uniform float uWind;
  attribute vec2 aOffset;
  attribute vec4 aParams; // height, yaw, lean direction, colour variation
  varying float vY;
  varying float vVar;

  void main() {
    vec2 rel = mod(aOffset - uPlayer.xz + uSize * 0.5, uSize) - uSize * 0.5;
    vec2 base = uPlayer.xz + rel;
    float fade = 1.0 - smoothstep(uSize * 0.32, uSize * 0.5, length(rel));
    float h = aParams.x * fade;
    // Blades inside a clearing have no height, so nothing grows through the play elements.
    for (int i = 0; i < MAX_CLEARINGS; i++) {
      h *= smoothstep(uClear[i].z, uClear[i].z + 0.15, length(base - uClear[i].xy));
    }
    float y = position.y;

    float c = cos(aParams.y), s = sin(aParams.y);
    vec3 p = vec3(position.x * uWidth * c, 0.0, -position.x * uWidth * s);

    // Bend: a resting lean, gusts of wind that roll across the field, and a push
    // away from the player's feet (not while the player is high in the air).
    float gust = sin(uTime * 1.3 + base.x * 0.25 + base.y * 0.15) * 0.6
               + sin(uTime * 2.9 + base.x * 1.1 - base.y * 0.8) * 0.25;
    vec2 bend = vec2(cos(aParams.z), sin(aParams.z)) * 0.25 + vec2(0.8, 0.45) * (gust * 0.5 + 0.35) * uWind;
    vec2 away = base - uPlayer.xz;
    float d = length(away) + 1e-4;
    float push = (1.0 - smoothstep(0.15, 0.7, d)) * (1.0 - smoothstep(0.1, 0.5, uPlayer.y));
    bend += away / d * push * 1.6;

    float k = y * y;
    vec2 off = bend * k;
    // Shorten the blade as it bends, so its length stays about the same.
    float up = y * inversesqrt(1.0 + dot(off, off));
    vec3 world = vec3(base.x, 0.0, base.y) + p * (0.5 + 0.5 * fade) + vec3(off.x * h, up * h, off.y * h);

    vY = y;
    vVar = aParams.w;
    vec4 mvPosition = viewMatrix * vec4(world, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const fragmentShader = /* glsl */ `
  #include <fog_pars_fragment>
  uniform vec3 uBase;
  uniform vec3 uTip;
  varying float vY;
  varying float vVar;

  void main() {
    vec3 color = mix(uBase, uTip, smoothstep(0.0, 1.0, vY));
    color *= 0.8 + 0.4 * vVar;
    // Darker at the root, like light blocked by the blades around it.
    color *= mix(0.45, 1.0, smoothstep(0.0, 0.6, vY));
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

function grassLayer({ count, size, height, heightVar, width, base, tip, uniforms }) {
  const geometry = bladeGeometry();
  geometry.instanceCount = count;
  const offsets = new Float32Array(count * 2);
  const params = new Float32Array(count * 4);
  // Jittered grid: even cover with no visible rows.
  const cells = Math.ceil(Math.sqrt(count));
  const cell = size / cells;
  for (let i = 0; i < count; i++) {
    offsets[i * 2] = ((i % cells) + Math.random()) * cell;
    offsets[i * 2 + 1] = (Math.floor(i / cells) + Math.random()) * cell;
    params[i * 4] = height * (1 - heightVar + Math.random() * heightVar * 2);
    params[i * 4 + 1] = Math.random() * Math.PI * 2;
    params[i * 4 + 2] = Math.random() * Math.PI * 2;
    params[i * 4 + 3] = Math.random();
  }
  geometry.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 2));
  geometry.setAttribute('aParams', new THREE.InstancedBufferAttribute(params, 4));

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    side: THREE.DoubleSide,
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      ...uniforms,
      uSize: { value: size },
      uWidth: { value: width },
      uBase: { value: new THREE.Color(base) },
      uTip: { value: new THREE.Color(tip) },
    },
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false; // Blades move in the shader; the geometry has no useful bounds.
  return mesh;
}

// clearings: a list of circles { x, z, radius } (metres) where no grass grows.
export function createGrass({ size = 28, density = 1, clearings = [] } = {}) {
  // Shared by both layers, so one update moves everything.
  const uniforms = {
    uTime: { value: 0 },
    uPlayer: { value: new THREE.Vector3() },
    uWind: { value: 1 },
    // Unused places get radius -1, which clears nothing.
    uClear: { value: Array.from({ length: MAX_CLEARINGS }, (_, i) => clearings[i] ? new THREE.Vector3(clearings[i].x, clearings[i].z, clearings[i].radius) : new THREE.Vector3(0, 0, -1)) },
  };
  const group = new THREE.Group();
  group.add(
    grassLayer({ count: Math.round(110000 * density), size, height: 0.22, heightVar: 0.45, width: 0.035, base: '#1f3812', tip: '#6f9a3a', uniforms }),
    grassLayer({ count: Math.round(9000 * density), size, height: 0.75, heightVar: 0.35, width: 0.03, base: '#3b4417', tip: '#b39c48', uniforms }),
  );

  return {
    group,
    uniforms,
    update(time, player) {
      // The cottage moves each round. Keep its clearing in sync with the flowers.
      for (let i = 0; i < clearings.length; i++) {
        const c = clearings[i];
        uniforms.uClear.value[i].set(c.x, c.z, c.radius);
      }
      uniforms.uTime.value = time;
      uniforms.uPlayer.value.copy(player);
    },
  };
}
