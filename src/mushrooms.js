import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Collectible mushrooms from MushroomShader.blend.
//
// The world is split into square cells (10 m × 10 m = 100 m² by default), and each cell
// holds one mushroom at a random spot inside it. The spot comes from a hash of the cell
// coordinates, so the world is stable: walk away and come back, and the mushroom is still
// there. A collected mushroom's cell is remembered, so it does not grow back.
//
// The .blend shades the cap with a procedural Cycles node group that glTF cannot hold.
// The look is rebuilt here: a cap that goes from dark brown on top to orange at the rim,
// orange gills underneath, and a glowing yellow stem (translucent in the original render).

const HEIGHT = 0.55; // metres, before the per-mushroom size spread
const COLLECT_RADIUS = 0.7;
const POP_TIME = 0.35;
const SINK = 0.4; // part of the height that is under the ground, so the stem looks short
// Mushrooms shrink away over the same distance as the grass patch edge, so none stand
// on the bare ground past the grass.
const FADE_START = 9;
const FADE_END = 13;

const CAP_TOP = new THREE.Color(0.28, 0.15, 0.08);
const CAP_RIM = new THREE.Color(0.8, 0.45, 0.18);
const GILLS = new THREE.Color(0.8, 0.28, 0.09);

// Integer hash of a cell and a salt to [0, 1).
function hash(x, z, salt) {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(salt, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

async function loadTemplate(url) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const template = new THREE.Group();
  let stemMaterial;
  let height = 0;
  gltf.scene.traverse((o) => {
    if (o.isMesh) height = Math.max(height, new THREE.Box3().setFromObject(o).max.y);
  });

  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const geometry = o.geometry;
    let material;
    if (o.material.name === 'cap') {
      // Colour each vertex: gills on faces that point down, else a brown-to-orange
      // gradient from the top of the cap to the rim, with a little speckle.
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox;
      const pos = geometry.attributes.position;
      const nrm = geometry.attributes.normal;
      const colors = new Float32Array(pos.count * 3);
      const c = new THREE.Color();
      for (let i = 0; i < pos.count; i++) {
        if (nrm.getY(i) < -0.15) {
          c.copy(GILLS);
        } else {
          const t = THREE.MathUtils.smoothstep((pos.getY(i) - min.y) / (max.y - min.y), 0.15, 0.95);
          c.copy(CAP_RIM).lerp(CAP_TOP, t).multiplyScalar(0.85 + 0.3 * hash(i, 7, 3));
        }
        c.toArray(colors, i * 3);
      }
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, emissive: GILLS, emissiveIntensity: 0.08 });
    } else {
      material = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.7, 0.53, 0.15), roughness: 0.4, emissive: new THREE.Color(1, 0.75, 0.25), emissiveIntensity: 0.8 });
      stemMaterial = material;
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    template.add(mesh);
  });
  template.scale.setScalar(HEIGHT / height);
  return { template, stemMaterial };
}

export async function createMushrooms(url, { cellSize = 10, radius = 4, clearings = [], onCollect } = {}) {
  const { template, stemMaterial } = await loadTemplate(url);
  const group = new THREE.Group();
  const live = new Map(); // cell key -> { root, x, z, pop }
  const collected = new Set();
  let count = 0;

  function spawn(ix, iz, key) {
    const margin = 1;
    const px = ix * cellSize + margin + hash(ix, iz, 1) * (cellSize - 2 * margin);
    const pz = iz * cellSize + margin + hash(ix, iz, 2) * (cellSize - 2 * margin);
    // A mushroom inside a clearing would grow through a play element: this cell gets none.
    if (clearings.some((c) => Math.hypot(px - c.x, pz - c.z) < c.radius + 0.3)) return;
    const inner = template.clone();
    const root = new THREE.Group();
    root.add(inner);
    const size = 0.8 + hash(ix, iz, 6) * 0.5;
    const sink = -SINK * HEIGHT * size;
    root.position.set(px, sink, pz);
    root.rotation.set((hash(ix, iz, 4) - 0.5) * 0.25, hash(ix, iz, 3) * Math.PI * 2, (hash(ix, iz, 5) - 0.5) * 0.25, 'YXZ');
    root.scale.setScalar(1e-4);
    group.add(root);
    live.set(key, { root, size, sink, pop: -1 });
  }

  return {
    group,
    // A new building can cover mushrooms that were loaded before it appeared.
    clearSpot(spot) {
      for (const [key, m] of live) {
        const p = m.root.position;
        if (Math.hypot(p.x - spot.x, p.z - spot.z) < spot.radius + 0.3) {
          group.remove(m.root);
          live.delete(key);
        }
      }
    },
    get count() {
      return count;
    },
    update(dt, time, player) {
      // Keep one mushroom per cell within `radius` cells of the player.
      const pcx = Math.floor(player.x / cellSize);
      const pcz = Math.floor(player.z / cellSize);
      for (let ix = pcx - radius; ix <= pcx + radius; ix++) {
        for (let iz = pcz - radius; iz <= pcz + radius; iz++) {
          const key = `${ix},${iz}`;
          if (!live.has(key) && !collected.has(key)) spawn(ix, iz, key);
        }
      }

      stemMaterial.emissiveIntensity = 0.6 + 0.35 * Math.sin(time * 2.5);

      for (const [key, m] of live) {
        const { root } = m;
        const far = Math.max(Math.abs(Math.floor(root.position.x / cellSize) - pcx), Math.abs(Math.floor(root.position.z / cellSize) - pcz)) > radius + 1;
        if (far && m.pop < 0) {
          group.remove(root);
          live.delete(key);
          continue;
        }

        if (m.pop < 0) {
          const dist = Math.hypot(root.position.x - player.x, root.position.z - player.z);
          root.scale.setScalar(m.size * (1 - THREE.MathUtils.smoothstep(dist, FADE_START, FADE_END)) + 1e-4);
          const near = dist < COLLECT_RADIUS && player.y < 1;
          if (near) {
            m.pop = 0;
            collected.add(key);
            count++;
            onCollect?.(count);
          }
          continue;
        }

        // Pop: jump up and swell, then shrink away and spin.
        m.pop += dt;
        const t = Math.min(m.pop / POP_TIME, 1);
        root.position.y = m.sink + Math.sin(t * Math.PI) * 0.6;
        root.scale.setScalar(m.size * (1 + Math.sin(t * Math.PI) * 0.6) * (1 - t * t));
        root.rotation.y += dt * 12;
        if (t >= 1) {
          group.remove(root);
          live.delete(key);
        }
      }
    },
  };
}
