import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// The play house with the slide, from the Blend Swap "Playground" file (tools/export_playground.py).
//
// - Walk up one of the two ladders to the deck.
// - Step onto the slide and it carries you down. It speeds up on the steep part.
// - The rails stop you from walking off the deck. A jump over a rail still works.
//
// The tower is a list of "surfaces": rectangles with a height. A surface that is a little
// higher than your feet is a step, and you walk up it. A surface that is much higher is a
// wall. A big drop is an edge with a rail, so you cannot walk off it.

const DECK = 1.65; // metres, the height of the deck floor
const STEP = 0.3; // metres; you can step up this much, and a bigger change is a wall or an edge
const RAIL = 0.8; // metres; jump higher than this above the floor and you pass over the rails
const SLIDE_GRAVITY = 9.8; // m/s², pulls you down the slide (more = faster)
const SLIDE_DRAG = 1.5; // per second, slows you on the slide (more = slower top speed)
const GROUND_DRAG = 5; // per second; after the slide you glide on a little, then stop

// Heights of the slide bed along its length, measured on the model: [z, height] in metres.
const SLIDE_PROFILE = [
  [0.59, 1.66],
  [1.0, 1.57],
  [2.6, 0.29],
  [3.25, 0.15],
];

function slideHeight(z) {
  for (let i = 1; i < SLIDE_PROFILE.length; i++) {
    const [z0, h0] = SLIDE_PROFILE[i - 1];
    const [z1, h1] = SLIDE_PROFILE[i];
    if (z <= z1) return h0 + ((h1 - h0) * (z - z0)) / (z1 - z0);
  }
  return SLIDE_PROFILE[SLIDE_PROFILE.length - 1][1];
}

// Rectangles in the model's own coordinates (metres, before the tower is moved or turned).
// The character is about 0.5 m wide, but the code checks only the point between its feet.
// So the floors stop a little inside the rails, and the slide and the ladders reach a little
// into the deck, to meet its floor. "wallOnly" rectangles are the real outlines: you cannot
// stand on them, but from below they are walls.
const ladder = (h) => Math.min(DECK, Math.max(0, h));
const SLIDE = { x0: 0.97, x1: 1.5, z0: 0.34, z1: 3.25, height: (x, z) => slideHeight(z) };
const SURFACES = [
  { x0: -0.88, x1: 1.8, z0: -1.95, z1: 0.34, height: () => DECK }, // the deck
  { x0: -1.13, x1: 2.05, z0: -2.2, z1: 0.59, height: () => DECK, wallOnly: true },
  SLIDE,
  { x0: 0.82, x1: 1.65, z0: 0.59, z1: 3.25, height: SLIDE.height, wallOnly: true },
  // The two ladders are steep ramps: 0 at the bottom, the deck height at the top.
  { x0: -2.05, x1: -0.88, z0: -0.3, z1: 0.32, height: (x) => ladder((DECK * (x + 2.05)) / 0.92) },
  { x0: -2.05, x1: -1.13, z0: -0.45, z1: 0.47, height: (x) => ladder((DECK * (x + 2.05)) / 0.92), wallOnly: true },
  { x0: 0.89, x1: 1.51, z0: -3.26, z1: -1.95, height: (x, z) => ladder((DECK * (z + 3.26)) / 1.06) },
  { x0: 0.74, x1: 1.66, z0: -3.26, z1: -2.2, height: (x, z) => ladder((DECK * (z + 3.26)) / 1.06), wallOnly: true },
];

export async function createTower(url, { x = 0, z = 0, rotation = 0 } = {}) {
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

  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  // World position -> the model's own coordinates, and back. Reused, so the loop allocates nothing.
  const local = { x: 0, z: 0 };
  function toLocal(px, pz) {
    const dx = px - x;
    const dz = pz - z;
    local.x = dx * cos - dz * sin;
    local.z = dx * sin + dz * cos;
    return local;
  }

  // The highest floor at a point (local coordinates) that is not higher than `limit`.
  // With limit = Infinity, it gives the top of whatever is there, walls too (0 = only grass).
  function heightAt(lx, lz, limit) {
    let best = 0;
    for (const s of SURFACES) {
      if (s.wallOnly && limit !== Infinity) continue;
      if (lx < s.x0 || lx > s.x1 || lz < s.z0 || lz > s.z1) continue;
      const h = s.height(lx, lz);
      if (h <= limit && h > best) best = h;
    }
    return best;
  }

  // Can the feet go from `floor` at height `y` to this point?
  function blocked(lx, lz, y, floor) {
    if (heightAt(lx, lz, Infinity) > y + STEP) return true; // a wall: the deck from below, a ladder from the side
    // An edge with a rail: a big drop, and you are not high enough to pass over the rail.
    return y < floor + RAIL && heightAt(lx, lz, y + STEP) < floor - STEP;
  }

  let slideSpeed = 0; // m/s along the slide, downhill

  return {
    group,
    hint(p) {
      const l = toLocal(p.x, p.z);
      if (p.y > DECK - 0.1 && heightAt(l.x, l.z, p.y + STEP)) return 'Walk onto the slide to glide down';
      if (Math.hypot(l.x + 2.05, l.z) < 1.2 || Math.hypot(l.x - 1.2, l.z + 3.26) < 1.2)
        return 'Walk up the ladder to reach the slide';
      return '';
    },
    // Height of the ground under the feet: the surface you stand on, or 0 on the grass.
    floorAt(p) {
      const l = toLocal(p.x, p.z);
      return heightAt(l.x, l.z, p.y + STEP);
    },
    // player: the character's root object. before: its position at the start of this frame.
    update(dt, player, before) {
      const p = player.position;
      const l = toLocal(p.x, p.z);
      let lx = l.x;
      let lz = l.z;

      // On the slide: gravity pulls you down the slope and drag slows you.
      const onSlide = lx > SLIDE.x0 && lx < SLIDE.x1 && lz > SLIDE.z0 && lz < SLIDE.z1 && p.y - slideHeight(lz) < 0.05;
      if (onSlide) {
        const slope = (slideHeight(lz) - slideHeight(lz + 0.05)) / 0.05;
        slideSpeed += SLIDE_GRAVITY * Math.sin(Math.atan(slope)) * dt;
        slideSpeed *= Math.exp(-SLIDE_DRAG * dt);
      } else {
        slideSpeed *= Math.exp(-GROUND_DRAG * dt);
      }
      lz += slideSpeed * dt;

      // Walls and rails. If the move is blocked, keep only the part along the wall
      // (old x or old z), so you slide along it instead of stopping dead.
      const b = toLocal(before.x, before.z);
      const bx = b.x;
      const bz = b.z;
      const floor = heightAt(bx, bz, p.y + STEP);
      if (blocked(lx, lz, p.y, floor)) {
        if (!blocked(bx, lz, p.y, floor)) lx = bx;
        else if (!blocked(lx, bz, p.y, floor)) lz = bz;
        else {
          lx = bx;
          lz = bz;
          slideSpeed = 0;
        }
      }

      // Back to world coordinates.
      p.x = x + lx * cos + lz * sin;
      p.z = z - lx * sin + lz * cos;
    },
  };
}
