// Gobble Dash 4 — keyboard + mouse input. Edge-triggered: the live loop
// polls once per frame and each press is consumed exactly once, so a held
// key never auto-repeats a jump.
window.GD3 = window.GD3 || {};
(function (GD3) {
  'use strict';

  var Input = {
    jumpHeld: false,
    _jump: false,
    _jumpReleased: false,
    _slide: false,
    _pause: false,
    _mute: false,
    _restart: false,

    pressJump: function () {
      if (!this.jumpHeld) this._jump = true;
      this.jumpHeld = true;
      GD3.AudioSys.ensure();
    },

    releaseJump: function () {
      this.jumpHeld = false;
      this._jumpReleased = true;
    },

    // One frame's worth of input; edges are cleared on read.
    poll: function () {
      var out = {
        jump: this._jump,
        slide: this._slide,
        pause: this._pause,
        mute: this._mute,
        restart: this._restart,
        jumpHeld: this.jumpHeld,
        jumpReleased: this._jumpReleased,
      };
      this._jump = false;
      this._jumpReleased = false;
      this._slide = false;
      this._pause = false;
      this._mute = false;
      this._restart = false;
      return out;
    },

    attach: function (canvas) {
      var self = this;
      window.addEventListener('keydown', function (e) {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          if (!e.repeat) self.pressJump();
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          e.preventDefault();
          if (!e.repeat) self._slide = true;
        } else if (e.code === 'KeyP' || e.code === 'Escape') {
          if (!e.repeat) self._pause = true;
        } else if (e.code === 'KeyM') {
          if (!e.repeat) self._mute = true;
        } else if (e.code === 'Enter') {
          if (!e.repeat) self._restart = true;
        }
      });
      window.addEventListener('keyup', function (e) {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          self.releaseJump();
        }
      });
      if (canvas) {
        canvas.addEventListener('mousedown', function (e) {
          e.preventDefault();
          self.pressJump();
        });
        window.addEventListener('mouseup', function () {
          self.releaseJump();
        });
      }
    },
  };

  GD3.Input = Input;
})(window.GD3);
