import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// The merry-go-round from the Blend Swap "Playground" file (tools/export_carousel.py).
// It stands at one fixed spot in the world.
//
// - Press E next to it (or at the wheel in the middle) to push it. Each push makes it
//   turn faster, and friction slows it down again.
// - The rail is solid while you are lower than its top. Jump over it to get on or off.
// - On the platform, it carries you around: your position and your facing turn with it.

const RADIUS = 1; // metres, the outer rail of the model
const RAIL_TOP = 0.65; // metres; higher than this, you pass over the rail
const FLOOR = 0.1; // metres, the height of the platform floor
const POST_RADIUS = 0.2; // metres, the post and wheel in the middle
const PLAYER_RADIUS = 0.3; // metres, how wide the character is around its feet
const REACH = 0.4; // metres between the character and the rail that still count as "next to it"
const PUSH = 1.2; // rad/s added by one push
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

  let spin = 0; // rad/s, positive turns anticlockwise seen from above

  // Keep the distance from the centre between `min` and `max` by moving the player
  // along the line from the centre. They slide along the wall instead of stopping.
  function keepBetween(p, min, max) {
    const dx = p.x - x;
    const dz = p.z - z;
    const dist = Math.hypot(dx, dz);
    const r = THREE.MathUtils.clamp(dist, min, max);
    if (r === dist) return;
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
    // A push turns it in the direction the player faces along the rim.
    // Facing straight at the centre gives no clear direction, so it then turns anticlockwise.
    push(player, yaw) {
      const dx = player.x - x;
      const dz = player.z - z;
      if (Math.hypot(dx, dz) > RADIUS + PLAYER_RADIUS + REACH || player.y > FLOOR + 0.2) return;
      // Which way does the rail move under the player's hands when it turns anticlockwise?
      // The answer is (dz, -dx). Compare it with the facing direction (sin yaw, cos yaw).
      const along = Math.sin(yaw) * dz - Math.cos(yaw) * dx;
      spin = THREE.MathUtils.clamp(spin + (along >= 0 ? PUSH : -PUSH), -MAX_SPIN, MAX_SPIN);
    },
    // player: the character's root object. Call this after the player moved.
    update(dt, player) {
      spin *= Math.exp(-FRICTION * dt);
      const turn = spin * dt;
      model.rotation.y += turn;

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
