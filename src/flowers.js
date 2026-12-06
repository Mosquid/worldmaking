import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The three flowers from grass.blend, scattered in a patch that wraps around the player
// like the grass. There are few of them, so the wrap runs on the CPU each frame.
export async function createFlowers(url, { size = 28, count = 260, clearings = [] } = {}) {
  const gltf = await new GLTFLoader().loadAsync(url);
  gltf.scene.updateMatrixWorld(true);

  // One geometry per flower, with material colours baked into vertex colours.
  // The export has the stem along -Z; turn it to +Y and scale it to 1 m tall.
  const variants = gltf.scene.children.map((node) => {
    const parts = [];
    node.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
      const c = o.material.color;
      g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill([c.r, c.g, c.b]).flat(), 3));
      parts.push(g);
    });
    const merged = mergeGeometries(parts);
    merged.rotateX(Math.PI / 2);
    merged.computeBoundingBox();
    const s = 1 / merged.boundingBox.max.y;
    merged.scale(s, s, s);
    return merged;
  });

  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  const group = new THREE.Group();
  const meshes = variants.map((g) => {
    const m = new THREE.InstancedMesh(g, material, Math.ceil(count / variants.length));
    m.frustumCulled = false;
    group.add(m);
    return m;
  });

  const flowers = [];
  for (let i = 0; i < count; i++) {
    flowers.push({
      mesh: i % meshes.length,
      index: Math.floor(i / meshes.length),
      x: Math.random() * size,
      z: Math.random() * size,
      // grass.blend gives the flowers a wide size spread.
      height: 0.25 + Math.random() * 0.35,
      yaw: Math.random() * Math.PI * 2,
      sway: Math.random() * Math.PI * 2,
    });
  }

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const wrap = (v, center) => center + ((((v - center + size / 2) % size) + size) % size) - size / 2;

  return {
    group,
    update(time, player) {
      for (const f of flowers) {
        pos.set(wrap(f.x, player.x), 0, wrap(f.z, player.z));
        const dist = Math.hypot(pos.x - player.x, pos.z - player.z);
        // No flowers inside a clearing (where a play element stands).
        const inClearing = clearings.some((c) => Math.hypot(pos.x - c.x, pos.z - c.z) < c.radius);
        const fade = inClearing ? 0 : 1 - THREE.MathUtils.smoothstep(dist, size * 0.32, size * 0.5);
        const sway = Math.sin(time * 1.3 + pos.x * 0.25 + pos.z * 0.15 + f.sway * 0.3) * 0.12;
        e.set(sway * 0.6, f.yaw, sway, 'YXZ');
        q.setFromEuler(e);
        scale.setScalar(f.height * fade + 1e-4);
        meshes[f.mesh].setMatrixAt(f.index, m4.compose(pos, q, scale));
      }
      for (const m of meshes) m.instanceMatrix.needsUpdate = true;
    },
  };
}
