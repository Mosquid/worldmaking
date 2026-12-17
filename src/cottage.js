import * as THREE from 'three';

const MIN_DISTANCE = 50; // metres to the door
const MAX_DISTANCE = 150;
const BAY = 2; // metres per wall section
const HEIGHT = 3; // metres
const FLOOR = 0.12;
const PASSAGE = 0.65; // metres either side of the door centre, leaving room for shoulders
const BUFFER = 0.25; // metres between feet and wall
const WALLS = ['#ffd28c', '#9dcfbe', '#f0a58b', '#a7ccea'];
const ROOFS = ['#a34335', '#375d6c', '#476650'];
const WOOD = '#79472e';
const TRIM = '#ffefcb';
const pick = list => list[Math.floor(Math.random() * list.length)];

// Reuse the same cube and paints even when the whole house moves.
const cube = new THREE.BoxGeometry();
const paints = new Map();
function block(parent, paint, x, y, z, width, height, depth) {
  if (!paints.has(paint)) paints.set(paint, new THREE.MeshStandardMaterial({ color: paint }));
  const mesh = new THREE.Mesh(cube, paints.get(paint));
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, depth);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function build(group) {
  const columns = pick([3, 4, 5]);
  const rows = pick([2, 3, 4]);
  const w = columns * BAY / 2;
  const d = rows * BAY / 2;
  const doorway = Math.floor(Math.random() * columns);
  const doorX = (doorway + 0.5) * BAY - w;
  const paint = pick(WALLS);
  const tiles = pick(ROOFS);
  const roof = new THREE.Group();
  group.add(roof);
  for (let i = 0; i < columns * 2; i++) {
    block(group, i % 2 ? '#c28e5d' : '#ce9c69', (i + 0.5) * BAY / 2 - w, FLOOR / 2, 0, BAY / 2, FLOOR, 2 * d);
  }

  // Build each wall flat, then turn the whole wall to face its side of the house.
  function wall(x, z, angle, count, door = -1) {
    const side = new THREE.Group();
    group.add(side);
    side.position.set(x, 0, z);
    side.rotation.y = angle;
    for (let i = 0; i < count; i++) {
      const centre = (i + 0.5 - count / 2) * BAY;
      const isWindow = i !== door && (i === (door + 1) % count || Math.random() < 0.45);
      if (i !== door && !isWindow) {
        block(side, paint, centre, HEIGHT / 2, 0, BAY, HEIGHT, 0.18);
        continue;
      }
      const gap = isWindow ? 1.15 : 1.65;
      const post = (BAY - gap) / 2;
      for (const sign of [-1, 1]) {
        const edge = centre + sign * gap / 2;
        block(side, paint, edge + sign * post / 2, HEIGHT / 2, 0, post, HEIGHT, 0.18);
        block(side, isWindow ? TRIM : WOOD, edge, 1.25, 0, 0.11, 2.5, 0.24);
      }
      block(side, paint, centre, 2.75, 0, gap, 0.5, 0.18);
      block(side, isWindow ? TRIM : WOOD, centre, 2.5, 0, gap + 0.2, 0.14, 0.26);
      if (isWindow) {
        block(side, paint, centre, 0.55, 0, gap, 1.1, 0.18);
        block(side, WOOD, centre, 1.1, 0, gap + 0.28, 0.12, 0.34);
        block(side, TRIM, centre, 1.8, 0, 0.06, 1.4, 0.08);
        block(side, TRIM, centre, 1.8, 0, gap, 0.06, 0.08);
      }
    }
    for (const sign of [-1, 1]) block(side, WOOD, sign * count * BAY / 2, 1.5, 0, 0.25, 3, 0.25);
    block(side, WOOD, 0, 2.92, 0, count * BAY, 0.18, 0.24);
    return side;
  }
  const front = wall(0, -d, 0, columns, doorway);
  const back = wall(0, d, 0, columns);
  const left = wall(-w, 0, Math.PI / 2, rows);
  const right = wall(w, 0, Math.PI / 2, rows);
  const layers = pick([1, 4, 6]);
  for (let i = 0; i < layers; i++) {
    block(roof, tiles, 0, HEIGHT + 0.16 + i * 0.32, 0, 2 * (w + 0.4) * (1 - i / layers), 0.32, 2 * d + 0.8);
  }
  if (Math.random() < 0.65) {
    const top = HEIGHT + layers * 0.32 + 0.6;
    block(roof, '#994c38', w / 2, (top + HEIGHT) / 2, d / 2, 0.65, top - HEIGHT, 0.65);
    block(roof, WOOD, w / 2, top, d / 2, 0.8, 0.2, 0.8);
  }
  // Solid rectangles include a little space for the player's shoulders.
  const walls = [
    [-w - BUFFER, -w + BUFFER, -d - BUFFER, d + BUFFER],
    [w - BUFFER, w + BUFFER, -d - BUFFER, d + BUFFER],
    [-w - BUFFER, w + BUFFER, d - BUFFER, d + BUFFER],
    [-w - BUFFER, doorX - PASSAGE, -d - BUFFER, -d + BUFFER],
    [doorX + PASSAGE, w + BUFFER, -d - BUFFER, -d + BUFFER],
  ];
  return { w, d, walls, doorX, roof, front, back, left, right };
}

export function createCottageSearch(clearings, button) {
  const group = new THREE.Group();
  const spot = { x: 0, z: 0, radius: -1 };
  let house;
  let found = false;
  let facing = 1;

  function start(p) {
    if (house && !found) return;
    group.clear();
    house = build(group);
    const { w, d, doorX } = house;
    spot.radius = Math.hypot(w, d) + 0.3;
    // Aim the entrance toward the starting side and keep the playground clear.
    do {
      const angle = Math.random() * Math.PI * 2;
      const range = THREE.MathUtils.randFloat(MIN_DISTANCE, MAX_DISTANCE);
      facing = Math.cos(angle) >= 0 ? 1 : -1;
      spot.x = p.x + Math.sin(angle) * range - facing * doorX;
      spot.z = p.z + Math.cos(angle) * range + facing * d;
    } while (clearings.some(c => c !== spot && Math.hypot(c.x - spot.x, c.z - spot.z) < c.radius + spot.radius + 2));
    group.position.set(spot.x, 0, spot.z);
    group.rotation.y = facing === 1 ? 0 : Math.PI;
    found = false;
    button.disabled = true;
  }

  function update(p, before) {
    if (!house) return 0;
    const { w, d, doorX } = house;
    let x = facing * (p.x - spot.x);
    let z = facing * (p.z - spot.z);
    const oldX = facing * (before.x - spot.x);
    const oldZ = facing * (before.z - spot.z);
    // Slide along solid walls. Only the gap in the front wall lets you cross.
    for (const [x0, x1, z0, z1] of house.walls) {
      if (x <= x0 || x >= x1 || z <= z0 || z >= z1) continue;
      if (oldX <= x0 + 1e-6) x = x0;
      else if (oldX >= x1 - 1e-6) x = x1;
      else z = oldZ <= z0 + 1e-6 ? z0 : z1;
      p.x = spot.x + facing * x;
      p.z = spot.z + facing * z;
    }
    const inside = Math.abs(x) < w && Math.abs(z) < d;
    if (!found) {
      found = inside;
      const metres = Math.ceil(Math.hypot(x - doorX, z + d));
      const label = found ? 'Cottage found! · F  New search' : metres <= 2 ? 'Walk through the doorway' : 'Cottage · ' + metres + ' m';
      if (button.textContent !== label) button.textContent = label;
      button.disabled = !found;
    }
    return inside ? FLOOR : 0;
  }

  // Hide a wall only if the sight line from the camera to the player crosses it.
  function crosses(edge, halfLength, a, b, playerA, playerB) {
    if ((a < edge) === (playerA < edge)) return false;
    const t = (edge - a) / (playerA - a);
    return Math.abs(b + t * (playerB - b)) < halfLength + BUFFER;
  }

  function view(p, camera) {
    if (!house) return;
    const { w, d, roof, front, back, left, right } = house;
    const x = facing * (camera.x - spot.x);
    const z = facing * (camera.z - spot.z);
    const px = facing * (p.x - spot.x);
    const pz = facing * (p.z - spot.z);
    front.visible = !crosses(-d, w, z, x, pz, px);
    back.visible = !crosses(d, w, z, x, pz, px);
    left.visible = !crosses(-w, d, x, z, px, pz);
    right.visible = !crosses(w, d, x, z, px, pz);
    const inside = Math.abs(px) < w && Math.abs(pz) < d;
    roof.visible = !inside && front.visible && back.visible && left.visible && right.visible;
  }
  return { group, spot, start, update, view };
}
