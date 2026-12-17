import { SIT } from './character.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// The swing set with two seats, from the Blend Swap "Playground" file (tools/export_playground.py).
//
// Press E or jump onto a seat to sit in it. While you sit, the move keys do not walk:
// forward and back push the seat, and gravity pulls it back down. That is a pendulum.
// Push forward on the way forward and back on the way back to go higher. Press E or jump to get off.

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
  let selected = null;
  const seats = ['swing_seat_a', 'swing_seat_b'].map((name) => {
    const node = model.getObjectByName(name);
    return { node, angle: 0, spin: 0, top: new THREE.Vector3(), restX: node.position.x, restZ: node.position.z };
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

  function gap(s, p) {
    return Math.hypot(p.x - s.top.x, p.z - s.top.z);
  }

  function closest(p) {
    return gap(seats[0], p) <= gap(seats[1], p) ? seats[0] : seats[1];
  }

  return {
    group,
    action: 'sit on the swing',
    help: 'W / S: swing · E: get off',
    pose: SIT.swing,
    distance(p) {
      const d = gap(closest(p), p);
      return d <= 1 ? d : Infinity;
    },
    landed(p) {
      const s = closest(p);
      return gap(s, p) < SEAT_RADIUS && Math.abs(p.y - s.top.y) < 0.05;
    },
    start(p) {
      selected = closest(p);
      selected.spin += LAND_KICK;
    },
    stop(p) {
      // Step out on the side away from the other seat.
      const side = Math.sign(selected.restZ) * 0.7;
      p.x += side * sin;
      p.z += side * cos;
      selected = null;
    },
    use(player) {
      player.position.x = selected.top.x;
      player.position.z = selected.top.z;
      player.rotation.set(-selected.angle, heading, 0);
      return selected.top.y;
    },
    // Height of the ground under the feet: the seat if you are on it, else 0.
    floorAt(p) {
      for (const s of seats) if (gap(s, p) < SEAT_RADIUS && s.top.y <= p.y + STEP) return s.top.y;
      return 0;
    },
    update(dt, player, before, input) {
      const p = player.position;
      for (const s of seats) {
        // Gravity pulls each pendulum back to its lowest point.
        const push = s === selected ? PUSH * input.forward : 0;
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
        if (selected) continue;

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
