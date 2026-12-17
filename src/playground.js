import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MathUtils } from 'three';
import { SIT } from './character.js';

const REACH = 0.9; // metres beyond the edge where E works
const STEP = 0.3; // metres the feet can step up
const SEAT = 0.5; // metres to the wooden slats

const BAR_HEIGHTS = [1.61, 2.32, 1.83]; // metres, from left to right along X
const SPACING = 1.56; // metres between posts
const CLIMB_SPEED = 1.1; // metres per second
const TOP = 1.05; // metres the feet rise before the hands reach the top beam
const REP_SPEED = 1.6; // full lifts per second

// Half sizes in metres. These pieces stay lined up with the world axes.
export const spots = [
  { name: 'bench', x: 3, z: 1.8, radius: 1.2, w: 1.07, d: 0.29, action: 'sit' },
  { name: 'parallelbars', x: 6, z: 4, radius: 1, w: 0.36, d: 0.77, action: 'do dips' },
  { name: 'pullupbars', x: 5, z: 13, radius: 2.5, w: 2.4, d: 0.04, action: 'do pull-ups' },
  { name: 'climbingframe', x: -7, z: 3, radius: 2.2, w: 0.5, d: 1.98, action: 'climb' },
];

// Push the feet back through the side they came in through, so you can slide along it.
function block(p, before, x, z, w, d) {
  if (Math.abs(p.x - x) >= w || Math.abs(p.z - z) >= d) return;
  if (Math.abs(before.x - x) >= w) p.x = x + Math.sign(before.x - x) * w;
  else p.z = z + (before.z < z ? -d : d);
}

export async function createPlayground(spot) {
  const { name, x, z, w, d, action } = spot;
  const { scene: group } = await new GLTFLoader().loadAsync('/models/' + name + '.glb');
  group.position.set(x, 0, z);
  group.traverse(o => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });

  function distance(p) {
    const gap = Math.hypot(Math.max(0, Math.abs(p.x - x) - w), Math.max(0, Math.abs(p.z - z) - d));
    return gap <= REACH ? gap : Infinity;
  }

  function update(p, before) {
    if (name === 'bench') {
      if (p.y + STEP < SEAT) block(p, before, x, z, w, d);
      else if (Math.abs(p.x - x) <= w && Math.abs(p.z - z) <= d) return SEAT;
    } else if (name === 'pullupbars') {
      // Leave room to walk between the four posts.
      for (let i = 0; i < 4; i++) block(p, before, x + (i - 1.5) * SPACING, z, 0.15, 0.15);
      if (p.y < 1.61) block(p, before, x - SPACING, z, SPACING / 2, 0.2);
      if (p.y < 1.83) block(p, before, x + SPACING, z, SPACING / 2, 0.2);
    } else if (name === 'parallelbars') {
      // The gap between the rails stays open when you let go.
      for (let side = -1; side <= 1; side += 2) block(p, before, x + side * 0.28, z, 0.13, d);
      block(p, before, x, z + 0.18, 0.28, 0.13);
    } else {
      block(p, before, x, z, w, d);
    }
    return 0;
  }

  const pose = { ...SIT.bench };
  let lift = 0;
  let bar = 0;
  let lane = 0;
  function start(p) {
    lift = 0;
    lane = MathUtils.clamp(p.z - z, -1.45, 1.45);
    bar = MathUtils.clamp(Math.round((p.x - x) / SPACING) + 1, 0, 2);
  }

  function stop(p) {
    // Stand in front of the bench so your feet land on the grass.
    if (name === 'bench') p.z = z + d + 0.35;
  }

  function use(player, input, dt) {
    const direction = input.forward;
    const p = player.position;
    player.rotation.y = 0;
    p.x = x;
    if (name === 'bench') {
      p.z = z + 0.08;
      return SEAT;
    }
    if (name === 'climbingframe') {
      // Face the grid on the outside of the frame.
      player.rotation.y = Math.PI / 2;
      p.x = x - 0.77;
      p.z = z + lane;
      lift = MathUtils.clamp(lift + direction * CLIMB_SPEED * dt, 0, TOP);
      pose.reach = -2.06;
      pose.elbow = 0.95;
      pose.climb = 0.32 * Math.sin(Math.PI * lift / 0.28); // one step per rung
      pose.thigh = -0.55;
      pose.knee = 0.95;
      return lift;
    }

    // Bend each arm halfway at the shoulder and back at the elbow to keep hands near the grip.
    lift = MathUtils.clamp(lift + direction * REP_SPEED * dt, 0, 1);
    if (name === 'parallelbars') {
      p.z = z - 0.15;
      pose.elbow = 1.65 * (1 - lift);
      pose.reach = pose.elbow / 2;
      return 0.76 - 0.24 * (1 - lift) ** 2;
    }
    p.x = x + (bar - 1) * SPACING;
    p.z = z - 0.29;
    pose.elbow = 2 * lift;
    pose.reach = -2.71 + 1.18 * lift;
    const feet = BAR_HEIGHTS[bar] - 2.0 + 0.35 * lift ** 2;
    // Tuck the legs on lower bars so the knees clear the grass.
    pose.drop = Math.max(0, -feet);
    pose.thigh = -0.5 - pose.drop;
    pose.knee = 1.7 + 1.8 * pose.drop;
    return Math.max(0, feet);
  }

  if (name !== 'bench') Object.assign(pose, { drop: 0, thigh: -0.5, knee: 1.7, elbow: 0.25 });
  const help = name === 'bench' ? 'E: stand up' : 'W / S: up / down · E: let go';
  return { group, distance, update, start, stop, use, action, pose, help };
}
