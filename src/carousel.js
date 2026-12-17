import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// The merry-go-round from the Blend Swap "Playground" file (tools/export_playground.py).
// It stands at one fixed spot in the world.
//
// - Press E to board, then A or D to spin. Let go to coast.
// - The rail is solid while you are lower than its top. Jump over it to get on or off.
// - On the platform, it carries you around: your position and your facing turn with it.

const RADIUS = 1; // metres, the outer rail of the model
const RAIL_TOP = 0.65; // metres; higher than this, you pass over the rail
const FLOOR = 0.1; // metres, the height of the platform floor
const POST_RADIUS = 0.2; // metres, the post and wheel in the middle
const PLAYER_RADIUS = 0.3; // metres, how wide the character is around its feet
const REACH = 0.4; // metres between the character and the rail that still count as "next to it"
const PUSH = 3; // rad/s² while holding A or D
const MAX_SPIN = 6; // rad/s, about one turn per second
const FRICTION = 0.25; // per second; higher stops it sooner

export async function createCarousel(url, { x = 0, z = 0 } = {}) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const model = gltf.scene;
  model.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true; // so the rider's shadow falls on the platform
    }
  });

  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.add(model);

  let boardingAngle = 0; // radians around the platform, measured from its own front
  let spin = 0; // rad/s, positive turns anticlockwise seen from above

  // Keep the distance from the centre between `min` and `max` by moving the player
  // along the line from the centre. They slide along the wall instead of stopping.
  function keepBetween(p, min, max) {
    const dx = p.x - x;
    const dz = p.z - z;
    const dist = Math.hypot(dx, dz);
    const r = THREE.MathUtils.clamp(dist, min, max);
    if (r === dist) return;
    if (!dist) {
      p.z = z + min;
      return;
    }
    p.x = x + (dx / dist) * r;
    p.z = z + (dz / dist) * r;
  }

  return {
    group,
    radius: RADIUS,
    // Height of the ground at a point: the platform floor inside the rail, else the grass.
    floorAt(p) {
      return Math.hypot(p.x - x, p.z - z) < RADIUS ? FLOOR : 0;
    },
    action: 'board the merry-go-round',
    help: 'A / D: spin · E: get off',
    distance(p) {
      const gap = Math.max(0, Math.hypot(p.x - x, p.z - z) - RADIUS);
      return gap <= PLAYER_RADIUS + REACH ? gap : Infinity;
    },
    start(p) {
      boardingAngle = Math.atan2(p.x - x, p.z - z) - model.rotation.y;
    },
    use(player) {
      const angle = model.rotation.y + boardingAngle;
      const r = (POST_RADIUS + RADIUS) / 2;
      player.position.x = x + r * Math.sin(angle);
      player.position.z = z + r * Math.cos(angle);
      player.rotation.y = angle + Math.PI;
      return FLOOR;
    },
    stop(p) {
      keepBetween(p, RADIUS + PLAYER_RADIUS + 0.1, Infinity);
    },
    update(dt, player, before, input) {
      if (input) spin = THREE.MathUtils.clamp(spin + input.right * PUSH * dt, -MAX_SPIN, MAX_SPIN);
      spin *= Math.exp(-FRICTION * dt);
      const turn = spin * dt;
      model.rotation.y += turn;
      if (input) return; // use() places the rider after the platform turns

      const p = player.position;
      const inside = Math.hypot(p.x - x, p.z - z) < RADIUS;

      // Standing on the platform: turn the player around the centre by the same angle.
      if (inside && p.y <= FLOOR) {
        const dx = p.x - x;
        const dz = p.z - z;
        const c = Math.cos(turn);
        const s = Math.sin(turn);
        p.x = x + dx * c + dz * s;
        p.z = z - dx * s + dz * c;
        player.rotation.y += turn;
      }

      // Walls: only while the feet are lower than the top of the rail.
      if (p.y < RAIL_TOP) {
        if (inside) keepBetween(p, POST_RADIUS + PLAYER_RADIUS, RADIUS - PLAYER_RADIUS);
        else keepBetween(p, RADIUS + PLAYER_RADIUS, Infinity);
      }
    },
  };
}
