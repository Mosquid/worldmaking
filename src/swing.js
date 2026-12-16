import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// The swing set with two seats, from the Blend Swap "Playground" file (tools/export_playground.py).
//
// Jump onto a seat to sit in it. While you sit, the move keys do not walk:
// forward and back push the seat, and gravity pulls it back down. That is a pendulum.
// Push forward on the way forward and back on the way back to go higher. Jump to get off.

const SEAT_DROP = 1.79; // metres from the middle of the top beam down to the top of the seat
const SEAT_BACK = 0.05; // metres; you sit this far behind the middle of the seat
const SEAT_RADIUS = 0.35; // metres; land this close to the middle of the seat to sit in it (the seat is 0.6 m wide)
const HALF_DEPTH = 0.25; // metres, half of the seat from back to front
const HALF_WIDTH = 0.33; // metres, half of the seat from side to side
const GRAVITY = 9.8; // m/s²; with a 1.79 m swing, one swing forward and back takes about 2.7 s
const DAMPING = 0.25; // per second; higher stops the swing sooner
const PUSH = 3; // rad/s² when you hold forward or back
const LAND_KICK = 0.4; // rad/s; landing on the seat sets it going a little
const MAX_ANGLE = 1.1; // radians (63°), the seat goes no higher
const LET_GO = 1; // seconds after you jump off before the seat can catch you again
const STEP = 0.3; // metres; you can step up this much, so the seat needs a jump

export async function createSwing(url, { x = 0, z = 0, rotation = 0 } = {}) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const model = gltf.scene;
  model.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotation;
  group.add(model);
  group.updateMatrixWorld(true);

  // The export script made each seat (with its two bars) one object, with its origin on the top beam.
  // angle: radians, 0 hangs straight down, + is forwards. spin: rad/s.
  // letGo: seconds left in which the seat does not catch you (you just jumped off).
  const seats = ['swing_seat_a', 'swing_seat_b'].map((name) => {
    const node = model.getObjectByName(name);
    return { node, angle: 0, spin: 0, riding: false, letGo: 0, top: new THREE.Vector3(), restX: node.position.x, restZ: node.position.z };
  });
  const SIT_POINT = new THREE.Vector3(-SEAT_BACK, -SEAT_DROP, 0); // where you sit, from the seat's origin
  function findTop(s) {
    s.node.updateWorldMatrix(true, false);
    s.top.copy(SIT_POINT).applyMatrix4(s.node.matrixWorld);
  }
  seats.forEach(findTop);

  const heading = rotation + Math.PI / 2; // the open front of the seats points this way
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  const local = { x: 0, z: 0 };
  // World direction -> along the swing (x, + is forwards) and along the beam (z).
  function toLocal(dx, dz) {
    local.x = dx * cos - dz * sin;
    local.z = dx * sin + dz * cos;
    return local;
  }

  function onSeat(s, p) {
    return s.letGo <= 0 && Math.hypot(p.x - s.top.x, p.z - s.top.z) < SEAT_RADIUS;
  }

  return {
    group,
    // True while you sit in a seat. main.js then stops the walk and shows the seated pose.
    get riding() {
      return seats[0].riding || seats[1].riding;
    },
    // Height of the ground under the feet: the seat if you are on it, else 0.
    floorAt(p) {
      for (const s of seats) if (onSeat(s, p) && s.top.y <= p.y + STEP) return s.top.y;
      return 0;
    },
    // player: the character's root object. before: its position at the start of this frame.
    // dir: the direction of the move keys in the world (zero when no key is down).
    update(dt, player, before, dir) {
      const p = player.position;
      for (const s of seats) {
        const wasRiding = s.riding;
        s.letGo -= dt;
        s.riding = onSeat(s, p) && Math.abs(p.y - s.top.y) < 0.05;
        if (s.riding && !wasRiding) s.spin += LAND_KICK;

        // A pendulum: gravity pulls the seat back to the lowest point, harder the higher it is.
        const push = s.riding ? PUSH * toLocal(dir.x, dir.z).x : 0;
        s.spin += (push - (GRAVITY / SEAT_DROP) * Math.sin(s.angle)) * dt;
        s.spin *= Math.exp(-DAMPING * dt);
        s.angle += s.spin * dt;
        if (Math.abs(s.angle) > MAX_ANGLE) {
          s.angle = Math.sign(s.angle) * MAX_ANGLE;
          s.spin = 0;
        }
        s.node.rotation.z = s.angle;

        // Find the seat after the swing, and keep the rider on it, facing the front.
        findTop(s);
        if (s.riding) {
          p.x = s.top.x;
          p.z = s.top.z;
          player.rotation.y = heading;
          // Lean with the bars: back when the seat is in front, forward when it is behind.
          player.rotation.x = -s.angle;
        } else if (wasRiding) {
          // You jumped off. Without this pause, the seat swings back under you and you land in it again.
          s.letGo = LET_GO;
          player.rotation.x = 0;
        }

        // A seat that hangs still is a wall when you stand next to it on the ground.
        // A seat that swings is not: it would trap you each time it came past.
        const still = Math.abs(s.angle) < 0.1 && Math.abs(s.spin) < 0.3;
        const l = toLocal(p.x - x, p.z - z);
        if (still && Math.abs(l.x - s.restX) < HALF_DEPTH && Math.abs(l.z - s.restZ) < HALF_WIDTH && p.y < s.top.y - STEP) {
          p.x = before.x;
          p.z = before.z;
        }
      }
    },
  };
}
