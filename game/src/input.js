// Keyboard + pointer input, exposed as named actions (input-systems skill:
// gameplay reads actions, never raw keys). Edge flags are one-shot: the game
// loop consumes them once per tick, so a press can never fire twice.

GD3.Input = (function () {
  const edges = { jump: false, slide: false, pause: false, mute: false, restart: false, jumpReleased: false };
  let jumpHeld = false;
  let attached = false;

  function press(action) {
    if (action === 'jump') { edges.jump = true; jumpHeld = true; }
    else if (action === 'slide') edges.slide = true;
    else if (action === 'pause') edges.pause = true;
    else if (action === 'mute') edges.mute = true;
    else if (action === 'restart') edges.restart = true;
  }

  function onKeyDown(e) {
    if (e.repeat) return;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') { press('jump'); e.preventDefault(); }
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') { press('slide'); e.preventDefault(); }
    else if (e.code === 'KeyP' || e.code === 'Escape') press('pause');
    else if (e.code === 'KeyM') press('mute');
    else if (e.code === 'Enter') press('restart');
  }

  function onKeyUp(e) {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      if (jumpHeld) edges.jumpReleased = true;
      jumpHeld = false;
    }
  }

  const I = {
    attach() {
      if (attached) return;
      attached = true;
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      window.addEventListener('pointerdown', (e) => {
        if (e.target && e.target.tagName === 'CANVAS') press('jump');
      });
    },
    // Read + clear all edges for this tick. jumpHeld stays live.
    poll() {
      const out = { jump: edges.jump, slide: edges.slide, pause: edges.pause, mute: edges.mute, restart: edges.restart, jumpHeld, jumpReleased: edges.jumpReleased };
      edges.jump = false;
      edges.slide = false;
      edges.pause = false;
      edges.mute = false;
      edges.restart = false;
      edges.jumpReleased = false;
      return out;
    },
    get jumpHeld() { return jumpHeld; },
    // Test/autopilot helper: inject an action as if the player pressed it.
    inject(action) { press(action); },
  };
  return I;
})();
