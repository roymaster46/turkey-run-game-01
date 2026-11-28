// Gobble Dash 5 — input. Keyboard, mouse and touch all feed one per-frame
// input object with rising edges, because the simulation consumes edges, not
// levels: a jump fires once per press, a release cuts the hop once, and a
// slow or repeated event can never burn the double jump. Tap the game to
// jump, hold the on-screen SLIDE button (or swipe down) to slide, tap the
// pause button to pause. Buttons stop propagation so a slide tap never jumps.
(function () {
  var GD3 = window.GD3 || (window.GD3 = {});

  var isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);

  var jumpEdge = false, jumpReleasedEdge = false, pauseEdge = false;
  var muteEdge = false, restartEdge = false;
  var jumpHeld = false, slideHeld = false;
  var touchStartY = null;

  function isJumpKey(code) {
    return code === 'Space' || code === 'ArrowUp' || code === 'KeyW';
  }
  function isSlideKey(code) {
    return code === 'ArrowDown' || code === 'KeyS';
  }

  function onKeyDown(e) {
    if (isJumpKey(e.code)) {
      e.preventDefault();
      if (!e.repeat) { jumpEdge = true; jumpHeld = true; }
    } else if (isSlideKey(e.code)) {
      e.preventDefault();
      slideHeld = true;
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (!e.repeat) pauseEdge = true;
    } else if (e.code === 'KeyM') {
      if (!e.repeat) muteEdge = true;
    } else if (e.code === 'Enter') {
      if (!e.repeat) restartEdge = true;
    }
  }

  function onKeyUp(e) {
    if (isJumpKey(e.code)) {
      jumpHeld = false;
      jumpReleasedEdge = true;
    } else if (isSlideKey(e.code)) {
      slideHeld = false;
    }
  }

  function pressJump() {
    jumpEdge = true;
    jumpHeld = true;
  }

  function releaseJump() {
    jumpHeld = false;
    jumpReleasedEdge = true;
  }

  function bind(canvas) {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      pressJump();
    });
    canvas.addEventListener('pointerup', function (e) {
      e.preventDefault();
      releaseJump();
    });
    canvas.addEventListener('pointercancel', function () { releaseJump(); });
    canvas.addEventListener('touchstart', function (e) {
      touchStartY = e.touches[0].clientY;
    }, { passive: true });
    canvas.addEventListener('touchmove', function (e) {
      if (touchStartY === null) return;
      var dy = e.touches[0].clientY - touchStartY;
      if (dy > 40) { slideHeld = true; touchStartY = null; }
    }, { passive: true });
    canvas.addEventListener('touchend', function () {
      touchStartY = null;
      if (slideHeld) slideHeld = false;
    }, { passive: true });
    var slideBtn = document.getElementById('btn-slide');
    if (slideBtn) {
      slideBtn.addEventListener('pointerdown', function (e) {
        e.preventDefault(); e.stopPropagation();
        slideHeld = true;
      });
      var endSlide = function (e) {
        e.preventDefault(); e.stopPropagation();
        slideHeld = false;
      };
      slideBtn.addEventListener('pointerup', endSlide);
      slideBtn.addEventListener('pointercancel', endSlide);
      slideBtn.addEventListener('pointerleave', endSlide);
    }
    var pauseBtn = document.getElementById('btn-pause');
    if (pauseBtn) {
      pauseBtn.addEventListener('pointerdown', function (e) {
        e.preventDefault(); e.stopPropagation();
        pauseEdge = true;
      });
    }
  }

  function poll() {
    var out = {
      jump: jumpEdge, slide: slideHeld, pause: pauseEdge,
      mute: muteEdge, restart: restartEdge,
      jumpHeld: jumpHeld, jumpReleased: jumpReleasedEdge
    };
    jumpEdge = false; jumpReleasedEdge = false;
    pauseEdge = false; muteEdge = false; restartEdge = false;
    return out;
  }

  function reset() {
    jumpEdge = false; jumpReleasedEdge = false; pauseEdge = false;
    muteEdge = false; restartEdge = false;
    jumpHeld = false; slideHeld = false; touchStartY = null;
  }

  GD3.Input = { bind: bind, poll: poll, reset: reset, isTouch: isTouch };
})();
