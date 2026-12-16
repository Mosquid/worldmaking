import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createGround } from './ground.js';
import { SIT, gait, loadCharacter } from './character.js';
import { createGaitPanel } from './gaitPanel.js';
import { createGrass } from './grass.js';
import { createFlowers } from './flowers.js';
import { createMushrooms } from './mushrooms.js';
import { createCarousel } from './carousel.js';
import { createTower } from './tower.js';
import { createSeesaw } from './seesaw.js';
import { createSpringRider } from './springRider.js';
import { createSwing } from './swing.js';

const TURN_RATE = 10; // how fast the heading closes on the input direction
const MAX_TURN_SPEED = 7; // rad/s, about 0.45 s for a 180° turn

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const sky = new THREE.Color('#c9d3dc');
scene.background = sky;
// Sky-coloured fog: clear around the player, fully hidden by about 24 m. The grass patch
// ends at about 14 m, so the bare ground past it is already mostly fog.
scene.fog = new THREE.Fog(sky, 5, 24);

const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 500);
camera.position.set(0, 2.2, -4.5);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enablePan = false;
controls.enableDamping = true;
controls.minDistance = 2;
controls.maxDistance = 20;
controls.maxPolarAngle = Math.PI * 0.49;
controls.target.set(0, 1, 0);

scene.add(new THREE.HemisphereLight('#ffffff', '#6b705c', 1.4));
const sun = new THREE.DirectionalLight('#ffffff', 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
const SUN_OFFSET = new THREE.Vector3(6, 12, 4);
scene.add(sun, sun.target);

const ground = createGround();
scene.add(ground.mesh);

// Shadow-only plane that follows the player, so the shader ground stays simple.
const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.25 }));
shadowCatcher.rotation.x = -Math.PI / 2;
shadowCatcher.position.y = 0.002;
shadowCatcher.receiveShadow = true;
scene.add(shadowCatcher);

// Where the play elements stand (metres). Grass, flowers and mushrooms keep out of these circles.
const carouselSpot = { x: 2.5, z: 5, radius: 1.1 };
// Turned half a turn (rotation in radians), so the slide comes down towards the start point.
const towerSpot = { x: -4, z: 10, radius: 3.7, rotation: Math.PI };
// Turned a quarter turn, so you see it from the side at the start.
const seesawSpot = { x: 3, z: 9.5, radius: 1.7, rotation: Math.PI / 2 };
// Turned half a turn, so its front points to the right at the start.
const springRiderSpot = { x: 0.5, z: 7.5, radius: 0.8, rotation: Math.PI };
// Turned a quarter turn, so the seats face the start point.
const swingSpot = { x: -3, z: 4, radius: 1.7, rotation: Math.PI / 2 };
const clearings = [carouselSpot, towerSpot, seesawSpot, springRiderSpot, swingSpot];

const grass = createGrass({ clearings });
scene.add(grass.group);

const counter = document.getElementById('counter');
const countLabel = document.getElementById('count');
function showCount(n) {
  countLabel.textContent = n;
  // Restart the bump animation.
  counter.classList.remove('bump');
  void counter.offsetWidth;
  counter.classList.add('bump');
}

const [character, flowers, mushrooms, carousel, tower, seesaw, springRider, swing] = await Promise.all([
  loadCharacter('/models/character.glb'),
  createFlowers('/models/flowers.glb', { clearings }),
  createMushrooms('/models/mushroom.glb', { clearings, onCollect: showCount }),
  createCarousel('/models/carousel.glb', carouselSpot),
  createTower('/models/tower.glb', towerSpot),
  createSeesaw('/models/seesaw.glb', seesawSpot),
  createSpringRider('/models/springrider.glb', springRiderSpot),
  createSwing('/models/swing.glb', swingSpot),
]);
scene.add(flowers.group, mushrooms.group, carousel.group, tower.group, seesaw.group, springRider.group, swing.group);
scene.add(character.root);
createGaitPanel(gait);

const keys = new Set();
let sitting = false; // C sits down on the spot; C again, a move key or a jump stands you up
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Space') {
    e.preventDefault();
    sitting = false;
    if (!e.repeat) character.jump();
  }
  if (e.code === 'KeyC' && !e.repeat) sitting = !sitting;
  if (e.code === 'KeyE' && !e.repeat) carousel.push(character.root.position, character.root.rotation.y);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const forward = new THREE.Vector3();
const right = new THREE.Vector3();
const move = new THREE.Vector3();
const posLabel = document.getElementById('pos');
const clock = new THREE.Clock();
let speed = 0;
let cameraFloor = 0; // follows the floor height smoothly, so the camera rises when you climb but not when you jump

function readInput() {
  const f = (keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown'));
  const r = (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft'));
  // Movement is relative to the camera view, flattened onto the ground.
  camera.getWorldDirection(forward);
  forward.y = 0;
  forward.normalize();
  right.crossVectors(forward, THREE.Object3D.DEFAULT_UP);
  return move.set(0, 0, 0).addScaledVector(forward, f).addScaledVector(right, r);
}

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const dir = readInput();
  const moving = dir.lengthSq() > 0;
  if (moving) sitting = false;
  const running = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const targetSpeed = moving ? (running ? gait.runSpeed : gait.walkSpeed) : 0;
  const player = character.root;
  let turnRate = 0;
  let headingError = 0;
  if (moving) {
    dir.normalize();
    const targetYaw = Math.atan2(dir.x, dir.z);
    headingError = Math.atan2(Math.sin(targetYaw - player.rotation.y), Math.cos(targetYaw - player.rotation.y));
    const maxStep = MAX_TURN_SPEED * dt;
    const turn = THREE.MathUtils.clamp(headingError * (1 - Math.exp(-TURN_RATE * dt)), -maxStep, maxStep);
    player.rotation.y += turn;
    turnRate = dt > 0 ? turn / dt : 0;
  }
  // Slow down while facing away from the input, so a reversal is a pivot, not a wide loop.
  const facing = Math.max(0, Math.cos(headingError));
  // Sitting stops you at once, so you do not slide on your bottom.
  speed = sitting ? 0 : THREE.MathUtils.damp(speed, targetSpeed * (0.25 + 0.75 * facing), 6, dt);
  // Move along the facing direction so turns look natural.
  const step = speed * dt;
  const before = player.position.clone();
  player.position.x += Math.sin(player.rotation.y) * step;
  player.position.z += Math.cos(player.rotation.y) * step;
  // Spins the merry-go-round, carries a rider, and keeps the player out of its rail.
  carousel.update(dt, player);
  // Walls, rails and the slide of the play house.
  tower.update(dt, player, before);
  // Tips the seesaw towards your weight.
  seesaw.update(dt, player, before);
  // Rocks the spring rider. While you ride it, the move keys push the bike.
  springRider.update(dt, player, before, dir);
  // Swings the two seats. While you sit in one, forward and back push it.
  swing.update(dt, player, before, dir);
  const floor = Math.max(
    carousel.floorAt(player.position),
    tower.floorAt(player.position),
    seesaw.floorAt(player.position),
    springRider.floorAt(player.position),
    swing.floorAt(player.position),
  );

  // The camera follows the player but keeps its orbit offset.
  const delta = player.position.clone().sub(before);
  const nextFloor = THREE.MathUtils.damp(cameraFloor, floor, 4, dt);
  delta.y = nextFloor - cameraFloor;
  cameraFloor = nextFloor;
  camera.position.add(delta);
  controls.target.set(player.position.x, 1 + cameraFloor, player.position.z);
  controls.update();

  // On the spring rider and on the swing you do not walk, so stop the walk animation and sit on the seat.
  const riding = springRider.riding || swing.riding;
  const sitPose = springRider.riding ? SIT.seat : swing.riding ? SIT.swing : sitting ? SIT.ground : null;
  character.update(dt, riding ? 0 : speed, riding ? 0 : turnRate, floor, sitPose);
  ground.follow(player.position);
  grass.update(clock.elapsedTime, player.position);
  flowers.update(clock.elapsedTime, player.position);
  mushrooms.update(dt, clock.elapsedTime, player.position);
  shadowCatcher.position.x = player.position.x;
  shadowCatcher.position.z = player.position.z;
  sun.position.copy(player.position).add(SUN_OFFSET);
  sun.target.position.copy(player.position);

  posLabel.textContent = `x ${player.position.x.toFixed(1)}  z ${player.position.z.toFixed(1)}`;
  renderer.render(scene, camera);
});
