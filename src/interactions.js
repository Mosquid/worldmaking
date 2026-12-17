// Each piece offers a distance in metres (Infinity when out of reach).
// Only the closest one gets the prompt and the E key.
const WALK = 'WASD / arrows: walk · Shift: run · Space: jump · C: sit';

export function createInteractions(character, pieces, hint) {
  const player = character.root;
  let active = null;
  let nearby = null;
  let leave = false;

  function mount(piece) {
    active = piece;
    active.start(player.position);
  }

  function toggle() {
    if (active) leave = true;
    else if (nearby && character.grounded) mount(nearby);
  }

  // Move off the ride inside the frame so the camera follows the whole step.
  function beginFrame() {
    if (!leave) return;
    active.stop?.(player.position);
    player.rotation.x = player.rotation.z = 0;
    active = null;
    leave = false;
  }

  function updateHint(sitting, towerHint) {
    nearby = null;
    let best = Infinity;
    if (!active && character.grounded) {
      for (const piece of pieces) {
        const distance = piece.distance(player.position);
        if (distance < best) {
          nearby = piece;
          best = distance;
        }
      }
    }
    let text = sitting ? 'C: stand up' : towerHint || WALK;
    if (nearby) text = 'E: ' + nearby.action;
    if (active) text = active.help + ' · Space: jump off';
    if (hint.textContent !== text) hint.textContent = text;
  }

  return {
    toggle, beginFrame, updateHint,
    get active() { return active; },
    jump() {
      if (active) leave = true;
      character.jump();
    },
    land() {
      for (const piece of pieces) {
        if (piece.landed?.(player.position)) {
          mount(piece);
          break;
        }
      }
    },
  };
}
