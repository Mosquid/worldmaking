import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// The little motorbike on a spring, from the Blend Swap "Playground" file (tools/export_playground.py).
//
// Jump onto the seat to ride it. While you ride, the move keys do not walk:
// they push the bike, and the spring pulls it back. Push forward and back in turns
// to rock it more and more. Jump to get off.

const SEAT = new THREE.Vector3(-0.15, 0.641, 0); // metres, the top of the seat, from the bottom of the spring
const SEAT_RADIUS = 0.2; // metres; land this close to the seat to ride
const HALF_LENGTH = 0.57; // metres, half of the bike from front to back
const HALF_WIDTH = 0.22; // metres, half of the bike from side to side
const STIFFNESS = 40; // rad/s² for each radian of tilt: how hard the spring pulls back
const DAMPING = 1.2; // per second; higher stops the wobble sooner
const PUSH = 5; // rad/s² when you hold a move key
const LAND_KICK = 1.5; // rad/s; landing on the seat makes the bike nod forward
const MAX_TILT = 0.4; // radians (23°), the spring bends no further
const STEP = 0.3; // metres; you can step up this much, so the seat needs a jump

export async function createSpringRider(url, { x = 0, z = 0, rotation = 0 } = {}) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const model = gltf.scene;
  model.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  // The export script made the spring and the bike one object, with its origin at the bottom of the spring.
  const body = model.getObjectByName('springrider_body');
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotation;
  group.add(model);

  // Two tilts, like a joystick: pitch puts the front down (+) or up (-), roll leans to the side.
  let pitch = 0;
  let roll = 0;
  let pitchSpin = 0; // rad/s
  let rollSpin = 0; // rad/s
  let riding = false;
  const heading = rotation + Math.PI / 2; // the direction that the front of the bike points to
  const seat = new THREE.Vector3(); // the seat in world space, found again each frame

  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  const local = { x: 0, z: 0 };
  // World direction -> along the bike (x, + is forward) and across it (z).
  function toLocal(dx, dz) {
    local.x = dx * cos - dz * sin;
    local.z = dx * sin + dz * cos;
    return local;
  }

  // One spring: it pulls the tilt back to zero, and the damping slows the swing.
  function spring(angle, spin, push, dt) {
    spin += (push - STIFFNESS * angle) * dt;
    spin *= Math.exp(-DAMPING * dt);
    return spin;
  }

  function onSeat(p) {
    return Math.hypot(p.x - seat.x, p.z - seat.z) < SEAT_RADIUS;
  }

  return {
    group,
    // True while you sit on the bike. main.js then stops the walk and shows the seated pose.
    get riding() {
      return riding;
    },
    // Height of the ground under the feet: the seat if you are on it, else 0.
    floorAt(p) {
      return onSeat(p) && seat.y <= p.y + STEP ? seat.y : 0;
    },
    // player: the character's root object. before: its position at the start of this frame.
    // dir: the direction of the move keys in the world (zero when no key is down).
    update(dt, player, before, dir) {
      const p = player.position;
      const wasRiding = riding;
      riding = onSeat(p) && Math.abs(p.y - seat.y) < 0.05;
      if (riding && !wasRiding) pitchSpin += LAND_KICK;

      // While you ride, the move keys push the bike instead of moving you.
      const push = riding ? toLocal(dir.x, dir.z) : toLocal(0, 0);
      pitchSpin = spring(pitch, pitchSpin, PUSH * push.x, dt);
      rollSpin = spring(roll, rollSpin, PUSH * push.z, dt);
      pitch += pitchSpin * dt;
      roll += rollSpin * dt;
      if (Math.abs(pitch) > MAX_TILT) {
        pitch = Math.sign(pitch) * MAX_TILT;
        pitchSpin = 0;
      }
      if (Math.abs(roll) > MAX_TILT) {
        roll = Math.sign(roll) * MAX_TILT;
        rollSpin = 0;
      }
      body.rotation.set(roll, 0, -pitch);

      // Find the seat after the tilt, and keep the rider on it, facing the front.
      body.updateWorldMatrix(true, false);
      seat.copy(SEAT).applyMatrix4(body.matrixWorld);
      if (riding) {
        p.x = seat.x;
        p.z = seat.z;
        player.rotation.y = heading;
        // Rock with the bike. Pitch tips you forward, roll leans you to the side.
        player.rotation.x = pitch;
        player.rotation.z = roll;
      } else if (wasRiding) {
        player.rotation.x = 0;
        player.rotation.z = 0;
      }

      // The bike is a wall when you stand next to it on the ground. Go back to where you were.
      const l = toLocal(p.x - x, p.z - z);
      if (Math.abs(l.x) < HALF_LENGTH && Math.abs(l.z) < HALF_WIDTH && p.y < seat.y - STEP) {
        p.x = before.x;
        p.z = before.z;
      }
    },
  };
}
