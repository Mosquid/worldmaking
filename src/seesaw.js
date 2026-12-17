import { SIT } from './character.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// The seesaw from the Blend Swap "Playground" file (tools/export_playground.py).
//
// Press E to sit and bounce, or use the plank as a balance board:
// step onto the low end and walk along the plank. When you pass the middle, your
// weight tips it the other way. Jump onto the high end to bang it down.

const PIVOT_HEIGHT = 0.445; // metres, the axle above the ground
const PIVOT_Z = 0.027; // metres, the axle is a little off the middle of the model
const TOP = 0.116; // metres from the axle up to the top of the plank
const HALF_LENGTH = 1.45; // metres from the axle to each end of the plank
const HALF_WIDTH = 0.2; // metres; the plank is 0.31 m wide, a little extra makes it easier
const MAX_TILT = 0.22; // radians (13°), then the end touches the ground
const SEAT = 1.18; // metres from the axle to either seat
const REACH = 1.25; // metres from a seat where E works
const WEIGHT = 6; // rad/s² for each metre that you stand away from the middle
const DAMPING = 1.5; // per second; higher makes the plank move more slowly
const BOUNCE = 0.3; // how much speed is left when an end hits the ground (0 = none)
const STEP = 0.3; // metres; you can step up this much, a higher plank is a wall

export async function createSeesaw(url, { x = 0, z = 0, rotation = 0 } = {}) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const model = gltf.scene;
  model.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  // The export script made the plank its own object, with its origin on the axle.
  const plank = model.getObjectByName('seesaw_plank');
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotation;
  group.add(model);

  let end = 1; // +1 or -1, whichever end you chose
  let tilt = MAX_TILT; // radians; positive puts the +z end down. It starts with that end on the ground
  let spin = 0; // rad/s

  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  const local = { x: 0, z: 0 };
  // World position -> position across the plank (x) and along it from the axle (z).
  function toLocal(px, pz) {
    const dx = px - x;
    const dz = pz - z;
    local.x = dx * cos - dz * sin;
    local.z = dx * sin + dz * cos - PIVOT_Z;
    return local;
  }

  // Height of the plank top at a point (local), or -1 where there is no plank.
  function plankAt(lx, lz) {
    if (Math.abs(lx) > HALF_WIDTH || Math.abs(lz) > HALF_LENGTH) return -1;
    return PIVOT_HEIGHT + TOP * Math.cos(tilt) - lz * Math.sin(tilt);
  }

  return {
    group,
    action: 'sit on the seesaw',
    help: 'W / S: bounce up / down · E: get off',
    pose: SIT.bench,
    distance(p) {
      const l = toLocal(p.x, p.z);
      const gap = Math.hypot(l.x, Math.abs(l.z) - SEAT);
      return gap <= REACH ? gap : Infinity;
    },
    start(p) {
      end = toLocal(p.x, p.z).z < 0 ? -1 : 1;
    },
    stop(p) {
      p.x += cos * 0.65;
      p.z -= sin * 0.65;
    },
    use(player) {
      const along = end * SEAT * Math.cos(tilt);
      player.position.x = x + (along + PIVOT_Z) * sin;
      player.position.z = z + (along + PIVOT_Z) * cos;
      player.rotation.y = rotation + (end > 0 ? Math.PI : 0);
      return plankAt(0, along);
    },
    // Height of the ground under the feet: the plank if you stand on it, else 0.
    floorAt(p) {
      const l = toLocal(p.x, p.z);
      const h = plankAt(l.x, l.z);
      return h <= p.y + STEP ? Math.max(h, 0) : 0;
    },
    // player: the character's root object. before: its position at the start of this frame.
    update(dt, player, before, input) {
      const p = player.position;
      const l = toLocal(p.x, p.z);
      const h = plankAt(l.x, l.z);

      // Your weight pushes your end of the plank down: more when you stand further out.
      // You count only while your feet are on the plank, not in the air.
      // W pushes off the ground. S puts more weight on the seat.
      if (input) spin += WEIGHT * end * SEAT * (1 - 2 * input.forward) * dt;
      else if (h >= 0 && Math.abs(p.y - h) < 0.05) spin += WEIGHT * l.z * dt;
      spin *= Math.exp(-DAMPING * dt);
      tilt += spin * dt;
      if (Math.abs(tilt) > MAX_TILT) {
        tilt = Math.sign(tilt) * MAX_TILT;
        spin *= -BOUNCE;
      }
      plank.rotation.x = tilt;

      // The plank from the side is a wall when it is higher than a step. Go back to where you were.
      if (!input && h > p.y + STEP) {
        p.x = before.x;
        p.z = before.z;
      }
    },
  };
}
