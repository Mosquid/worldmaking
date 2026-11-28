import GUI from 'three/addons/libs/lil-gui.module.min.js';

// Live sliders for the gait values. "Copy values" puts the current gait on the
// clipboard as JSON, so good settings can go back into character.js.
export function createGaitPanel(gait) {
  const defaults = structuredClone(gait);
  const gui = new GUI({ title: 'Gait' });
  const walk = gui.addFolder('Walk');
  const run = gui.addFolder('Run').close();
  const general = gui.addFolder('General');

  for (const [key, value] of Object.entries(gait)) {
    if (Array.isArray(value)) {
      const max = Math.max(...value) * 3;
      walk.add(value, 0, 0, max, 0.01).name(key);
      run.add(value, 1, 0, max, 0.01).name(key);
    } else {
      general.add(gait, key, 0, key === 'armLag' ? 1 : Math.max(value * 3, 1), 0.01);
    }
  }

  gui.add({ copy: () => navigator.clipboard.writeText(JSON.stringify(gait, null, 2)) }, 'copy').name('Copy values');
  // Reset in place: the sliders hold references to the walk/run arrays.
  const reset = () => {
    for (const [key, value] of Object.entries(defaults)) {
      if (Array.isArray(value)) gait[key].splice(0, value.length, ...value);
      else gait[key] = value;
    }
    gui.controllersRecursive().forEach((c) => c.updateDisplay());
  };
  gui.add({ reset }, 'reset').name('Reset');
  gui.close();
  return gui;
}
