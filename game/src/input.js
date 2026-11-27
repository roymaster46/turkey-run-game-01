// Keyboard + mouse input, reduced to one-shot actions the game consumes.
// Space / ArrowUp / click = jump (pressed again mid-air = double jump).
// ArrowDown / S = slide. P = pause. M = mute. Nothing is hidden: every
// control is shown on the title screen and in the first-seconds hint.
export const ACTION_JUMP = 'jump';
export const ACTION_SLIDE = 'slide';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';
export const ACTION_CONFIRM = 'confirm';

export function createInput(canvas, onFirstGesture) {
  const queue = [];
  let slideHeld = false;
  let heard = false;

  function push(action) {
    queue.push(action);
    if (!heard) {
      heard = true;
      if (onFirstGesture) onFirstGesture();
    }
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    const code = event.code;
    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
      event.preventDefault();
      push(ACTION_JUMP);
      push(ACTION_CONFIRM);
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      event.preventDefault();
      slideHeld = true;
      push(ACTION_SLIDE);
    } else if (code === 'KeyP' || code === 'Escape') {
      push(ACTION_PAUSE);
    } else if (code === 'KeyM') {
      push(ACTION_MUTE);
    } else if (code === 'Enter') {
      push(ACTION_CONFIRM);
    }
  }

  function onKeyUp(event) {
    if (event.code === 'ArrowDown' || event.code === 'KeyS') slideHeld = false;
  }

  function onPointerDown(event) {
    event.preventDefault();
    push(ACTION_JUMP);
    push(ACTION_CONFIRM);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);

  return {
    // Take every queued action since the last frame, oldest first.
    drain() {
      const out = queue.splice(0, queue.length);
      return out;
    },
    isSlideHeld() {
      return slideHeld;
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
    },
  };
}
