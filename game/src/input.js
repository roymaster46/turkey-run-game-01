// Keyboard + pointer input. One-shot presses (jump, slide, hide, pause,
// mute, confirm) are queued as bit flags and taken once by the loop, so a
// press between frames is never lost and never counted twice.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_JUMP = 4;
export const ACTION_SLIDE = 8;
export const ACTION_HIDE = 16;
export const ACTION_MUTE = 32;

const JUMP = new Set(['Space', 'ArrowUp', 'KeyW']);
const SLIDE = new Set(['ArrowDown', 'KeyS']);
const HIDE = new Set(['KeyH']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(target) {
  let actions = 0;
  let slideHeld = false;

  function press(code, event) {
    if (JUMP.has(code)) { if (!event.repeat) actions |= ACTION_JUMP; }
    else if (SLIDE.has(code)) { slideHeld = true; if (!event.repeat) actions |= ACTION_SLIDE; }
    else if (HIDE.has(code)) { if (!event.repeat) actions |= ACTION_HIDE; }
    else if (CONFIRM.has(code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (MUTE.has(code)) { if (!event.repeat) actions |= ACTION_MUTE; }
    else return false;
    return true;
  }

  window.addEventListener('keydown', (event) => {
    if (press(event.code, event)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (SLIDE.has(event.code)) slideHeld = false;
  });
  window.addEventListener('blur', () => { slideHeld = false; });
  target.addEventListener('pointerdown', (event) => {
    // Clicking the canvas during play jumps; on menus it confirms.
    actions |= ACTION_CONFIRM;
    if (event.clientY > target.getBoundingClientRect().height * 0.5) actions |= ACTION_JUMP;
  });

  return {
    slideHeld() { return slideHeld; },
    takeActions() { const taken = actions; actions = 0; return taken; },
  };
}
