import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const { clamp, lerp, damp } = THREE.MathUtils;
const STEP_DOWN = 0.2; // metres; a smaller drop in the floor is a step, a bigger one is a fall

// Sit poses. The floor is where you sit: the grass, or the top of a seat.
// drop: metres the hips go down (the hip bone is 0.85 m above the feet).
// thigh, knee, reach (arms), lean: radians. Negative thigh and reach move the legs and arms forward.
export const SIT = {
  bench: { drop: 0.75, thigh: -1.5, knee: 1.5, reach: -0.25, lean: 0 },
  // On the spring rider: feet hang down, hands forward to the handlebars.
  seat: { drop: 0.75, thigh: -1.35, knee: 1.6, reach: -0.9, lean: 0.25 },
  // On the swing: lower legs hang down in front of the seat, hands up to the bars.
  swing: { drop: 0.75, thigh: -1.4, knee: 1.3, reach: -0.7, lean: 0 },
  // On the grass: legs out in front, lean back a little on the hands.
  ground: { drop: 0.78, thigh: -1.45, knee: 0.15, reach: 0.5, lean: -0.2 },
};
const STAND = { drop: 0, thigh: 0, knee: 0, reach: 0, lean: 0 };

// Gait tuning. Each pair is [walk value, run value]; the gait blends between them by speed.
// Angles are radians, distances are metres. main.js shows these values as sliders.
export const gait = {
  walkSpeed: 1.6,
  runSpeed: 4.5,
  strideLength: [1.4, 2.6], // metres per full cycle (two steps)
  stride: [0.5, 0.85], // thigh swing
  kneeSwing: [1.0, 1.7], // knee bend while the leg swings forward
  kneeFlex: [0.25, 0.45], // knee give just after the foot lands
  bounce: [0.04, 0.09], // body drop at each step
  hipTwist: [0.14, 0.22],
  hipDrop: [0.06, 0.08],
  chestTwist: [0.18, 0.3],
  lean: [0.05, 0.3],
  armSwing: [0.6, 1.0],
  elbow: [0.35, 1.1], // resting elbow bend
  elbowSwing: [0.45, 0.3], // extra bend when the arm swings forward
  armLag: 0.35, // 0 = arms stiff, 1 = very floppy
  armDown: 0.9, // how far the arms drop from the A-pose; higher puts the hands closer to the hips
  turnBank: 0.12,
  jumpVelocity: 6, // m/s at take-off; height = v² / (2 · gravity)
  gravity: 20, // m/s², stronger than real for a snappy jump
  jumpCrouch: 0.12, // seconds of anticipation before take-off
  landingSquash: 1.8,
  headNod: 0.6,
};

// Damped spring for secondary motion: follows a target with lag and overshoot.
class Spring {
  constructor(frequency, damping) {
    this.f = frequency;
    this.z = damping;
    this.x = 0;
    this.v = 0;
  }
  step(target, dt) {
    const w = 2 * Math.PI * this.f;
    const steps = Math.ceil(dt / (1 / 240));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.v += (w * w * (target - this.x) - 2 * this.z * w * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}

// The model has no animations, so this file makes a procedural walk and run cycle.
// Each pose is a rotation around an axis in character space (+Z forward,
// +X to the character's left), applied relative to the bone's rest pose.
export async function loadCharacter(url) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const model = gltf.scene;

  model.traverse((o) => {
    if (o.isSkinnedMesh) {
      o.material = new THREE.MeshStandardMaterial({ color: '#d8c7b4', roughness: 0.8 });
      o.castShadow = true;
      o.frustumCulled = false;
    }
  });

  // Put the feet on y = 0.
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  model.position.y = -box.min.y;
  const baseY = model.position.y;

  const root = new THREE.Group();
  root.add(model);
  // Turn first, then tilt: a tilt (the spring rider rocks you) then leans along the facing.
  root.rotation.order = 'YXZ';
  root.updateMatrixWorld(true);

  const bones = {};
  model.traverse((o) => {
    if (o.isBone) bones[o.name] = { bone: o, rest: o.quaternion.clone() };
  });

  const tmp = new THREE.Quaternion();
  const delta = new THREE.Quaternion();
  const parentQ = new THREE.Quaternion();
  const modelInv = new THREE.Quaternion();

  // Set a bone to its rest pose, then rotate it by [axis, angle] pairs around fixed
  // character-space axes. The axes ignore how the parent bones are posed, so an elbow
  // bends forward around X even when the upper arm is lowered or swung.
  // Pose parents before children: this reads the parent's current orientation.
  function pose(name, ...rotations) {
    // GLTFLoader strips dots from node names: 'DEF-thigh.L' becomes 'DEF-thighL'.
    const b = bones[THREE.PropertyBinding.sanitizeNodeName(name)];
    delta.identity();
    for (const [axis, angle] of rotations) delta.premultiply(tmp.setFromAxisAngle(axis, angle));
    // Parent orientation in character space, then move the rotation into the parent's frame.
    b.bone.parent.getWorldQuaternion(parentQ).premultiply(modelInv);
    delta.multiply(parentQ).premultiply(parentQ.invert());
    b.bone.quaternion.copy(b.rest).premultiply(delta);
  }

  const springs = {
    forearmL: new Spring(3, 0.3),
    forearmR: new Spring(3, 0.3),
    handL: new Spring(4, 0.25),
    handR: new Spring(4, 0.25),
    head: new Spring(2.5, 0.35),
    bank: new Spring(1.5, 0.7),
    squash: new Spring(3.5, 0.4), // 0 = standing, 1 = deep crouch
  };

  let phase = 0;
  let move = 0; // 0 = idle, 1 = moving
  let run = 0; // 0 = walk, 1 = run
  let air = 0; // 0 = on the ground, 1 = airborne pose
  const sit = { ...STAND }; // the sit pose now; it moves smoothly towards the chosen pose
  let time = 0;
  let prevBob = 0;

  // Jump: 'ground' -> 'crouch' (anticipation) -> 'air' -> landing squash on the spring.
  let jumpState = 'ground';
  let crouchTime = 0;
  let height = 0;
  let vy = 0;

  function jump() {
    if (jumpState !== 'ground') return;
    jumpState = 'crouch';
    crouchTime = 0;
  }

  // floor: how high the ground is under the feet (0 on the grass, higher on a platform).
  function updateJump(dt, floor) {
    // Walking on the ground: follow small changes in the floor (steps, ramps, the slide).
    // A bigger drop (the edge of a platform) makes you fall.
    if (jumpState === 'ground') {
      if (height - floor < STEP_DOWN) height = floor;
      else {
        jumpState = 'air';
        vy = 0;
      }
    }
    if (jumpState === 'crouch') {
      crouchTime += dt;
      if (crouchTime >= gait.jumpCrouch) {
        jumpState = 'air';
        vy = gait.jumpVelocity;
      }
    } else if (jumpState === 'air') {
      vy -= gait.gravity * dt;
      height += vy * dt;
      if (height <= floor) {
        height = floor;
        // A harder landing squashes deeper.
        springs.squash.v += Math.min(-vy, 12) * gait.landingSquash;
        jumpState = 'ground';
      }
    }
    root.position.y = height;
    air = damp(air, jumpState === 'air' ? 1 : 0, 10, dt);
    return clamp(springs.squash.step(jumpState === 'crouch' ? 1 : 0, dt), -0.3, 1.2);
  }

  // Angles for one leg. p is that leg's phase: the foot lands at p = PI/2,
  // stance lasts until 3PI/2 (cos p < 0), then the leg swings forward.
  function leg(p, g) {
    const s = Math.sin(p);
    const c = Math.cos(p);
    const stance = c < 0;
    const pushOff = Math.max(0, -s) ** 3 * (stance ? 1 : 0.6);
    return {
      // Negative X swings the leg forward.
      thigh: -s * g('stride'),
      knee: g('kneeSwing') * Math.max(0, c) ** 1.5 + (stance ? g('kneeFlex') * Math.max(0, -Math.sin(2 * p)) : 0) + 0.05,
      // Toes up as the heel lands, toes down at push-off.
      foot: -0.3 * Math.max(0, s) ** 2 + 0.55 * pushOff,
      toe: -0.7 * pushOff,
    };
  }

  // speed: horizontal speed in m/s. turnRate: yaw speed in rad/s. dt: seconds.
  // floor: height of the ground under the feet in metres.
  // sitPose: one of the SIT poses while you sit, or null while you stand.
  function update(dt, speed, turnRate = 0, floor = 0, sitPose = null) {
    time += dt;
    const squash = updateJump(dt, floor);
    const sitTarget = sitPose ?? STAND;
    for (const k in sit) sit[k] = damp(sit[k], sitTarget[k], 12, dt);
    const grounded = 1 - air;

    // Turning on the spot still takes steps: count the turn as some ground speed for the legs.
    const stepSpeed = (speed + Math.abs(turnRate) * 0.35) * (jumpState === 'air' ? 0 : 1);
    move = damp(move, clamp(stepSpeed / gait.walkSpeed, 0, 1), 6, dt);
    run = damp(run, clamp((speed - gait.walkSpeed) / (gait.runSpeed - gait.walkSpeed), 0, 1), 4, dt);
    // Value blended between walk and run, scaled by how much the character walks on the ground.
    const g = (key) => lerp(gait[key][0], gait[key][1], run) * move * grounded;

    phase += (dt * stepSpeed * Math.PI * 2) / lerp(gait.strideLength[0], gait.strideLength[1], run);
    const s = Math.sin(phase);

    const L = leg(phase, g);
    const R = leg(phase + Math.PI, g);

    // Body bounce: sharp dip just after each heel strike, round top at mid-stance.
    const bob = -g('bounce') * (1 - Math.abs(Math.cos(phase - 0.3)));
    const breathe = Math.sin(time * 1.6) * (1 - move) * grounded;
    // Crouch and landing lower the hips; the legs bend below to keep the feet down.
    model.position.y = baseY + bob - squash * 0.16 - sit.drop;
    model.getWorldQuaternion(modelInv).invert();

    // Lean into turns, with a little lag. Only real forward speed makes a lean, and it has a limit.
    const bankTarget = clamp(-turnRate * gait.turnBank * clamp(speed / gait.runSpeed, 0, 1), -0.25, 0.25);
    const bank = springs.bank.step(bankTarget * grounded, dt);

    // Hips twist toward the forward leg and drop on the swing side.
    const hipTwist = -s * g('hipTwist');
    const hipDrop = s * g('hipDrop');
    pose('DEF-spine', [Y, hipTwist], [Z, hipDrop + bank]);

    // Squash: thighs forward, knees bend, feet tilt back to stay flat (thigh + knee + foot ≈ 0).
    // Air: knees tuck up and the toes point down.
    const sqThigh = -squash * 0.55;
    const sqKnee = squash * 1.1;
    const airThigh = -air * 1.0;
    const airKnee = air * 1.6;
    for (const [side, l, tuck] of [['L', L, 1], ['R', R, 0.7]]) {
      const climb = (sitPose?.climb ?? 0) * (side === 'L' ? 1 : -1);
      const thigh = l.thigh + sqThigh + airThigh * tuck + sit.thigh + climb;
      const knee = l.knee + sqKnee + airKnee * tuck + sit.knee - climb;
      pose(`DEF-thigh.${side}`, [X, thigh], [Z, -hipDrop]);
      pose(`DEF-shin.${side}`, [X, knee]);
      pose(`DEF-foot.${side}`, [X, l.foot - squash * 0.55 + air * 0.35]);
      pose(`DEF-toe.${side}`, [X, l.toe]);
    }

    // Upper body: lean forward with speed and in a crouch, chest twists against the hips.
    const lean = g('lean') + squash * 0.35 - air * 0.05 + sit.lean;
    const chestTwist = s * g('chestTwist');
    pose('DEF-spine.001', [X, lean * 0.5]);
    pose('DEF-spine.002', [X, lean * 0.5 + breathe * 0.02], [Y, -hipTwist * 0.6], [Z, -hipDrop * 0.7]);
    pose('DEF-spine.003', [X, breathe * 0.015], [Y, chestTwist - hipTwist * 0.4], [Z, -bank * 0.5]);

    // Head stays level and looks ahead, with a springy nod on each step and landing.
    const bodyY = bob - squash * 0.16;
    const bobVelocity = dt > 0 ? (bodyY - prevBob) / dt : 0;
    prevBob = bodyY;
    const nod = springs.head.step(-bobVelocity * gait.headNod * 0.15, dt);
    pose('DEF-spine.004', [X, -lean * 0.6 + nod * 0.5], [Y, -chestTwist * 0.5]);
    pose('DEF-spine.005', [X, -lean * 0.3 + nod * 0.5], [Y, -chestTwist * 0.4], [Z, bank * 0.4]);

    // Arms swing against the legs. Forearms and hands follow on springs, so they lag and overshoot.
    // In a crouch the arms pull back; in the air they lift up and out.
    const lag = gait.armLag;
    for (const k of ['forearmL', 'forearmR', 'handL', 'handR']) springs[k].z = lerp(0.9, 0.12, lag);
    // Rest pose is an A-pose; lower the arms to the sides, a bit less when running.
    const armDown = gait.armDown - 0.12 * run - air * 0.75;
    const swing = g('armSwing');
    const elbow = sitPose?.elbow ?? (0.25 + g('elbow') + air * 0.4);
    for (const [side, sign] of [['L', 1], ['R', -1]]) {
      const armS = s * sign; // > 0: this arm swings back
      const shoulderTarget = armS * swing + squash * 0.7 - air * 0.35 + sit.reach - sign * (sitPose?.climb ?? 0) * 0.5;
      const forearmTarget = -(elbow + g('elbowSwing') * Math.max(0, -armS));
      const forearm = springs[`forearm${side}`].step(forearmTarget, dt);
      // The hand trails the arm: the spring's distance behind the swing.
      const handTrail = springs[`hand${side}`].step(shoulderTarget, dt) - shoulderTarget;
      pose(`DEF-shoulder.${side}`, [X, -armS * swing * 0.1], [Z, -sign * (0.03 * run + air * 0.1)]);
      pose(`DEF-upper_arm.${side}`, [Z, -sign * (armDown - breathe * 0.02)], [X, shoulderTarget]);
      pose(`DEF-forearm.${side}`, [X, forearm]);
      pose(`DEF-hand.${side}`, [X, handTrail * 0.8]);
    }
  }

  update(0, 0);
  return { root, update, jump, get grounded() { return jumpState === 'ground'; } };
}
