// Everything the player sees, painted on one canvas: stage parallax skies,
// the running turkey and the chasing farmer, every obstacle and pickup, the
// HUD, and the title / pause / caught / escaped screens. Pure drawing: it
// reads the world, never changes it.
import { GROUND_Y, STAGES, TURKEY, TURKEY_X, VIEW } from './config.js';
import { gradeFor } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const INK = '#2b1d12';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  function sky(state) {
    const stage = STAGES[state.stage];
    const g = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    g.addColorStop(0, stage.skyTop);
    g.addColorStop(0.55, stage.skyMid);
    g.addColorStop(1, stage.skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, GROUND_Y + 2);
    // Sun by day, moon by night.
    const sx = 1050;
    const sy = state.stage === 3 ? 110 : 120;
    ctx.fillStyle = stage.sun;
    ctx.beginPath();
    ctx.arc(sx, sy, state.stage === 3 ? 46 : 58, 0, Math.PI * 2);
    ctx.fill();
    if (state.stage === 3) {
      ctx.fillStyle = stage.skyTop;
      ctx.beginPath();
      ctx.arc(sx - 18, sy - 10, 38, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const c of state.clouds) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 62 * c.scale, 20 * c.scale, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + 38 * c.scale, c.y + 8, 44 * c.scale, 16 * c.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (state.stage !== 3) {
      ctx.strokeStyle = 'rgba(43,29,18,0.75)';
      ctx.lineWidth = 3;
      for (const b of state.birds) {
        const flap = Math.sin(b.phase) * 6;
        ctx.beginPath();
        ctx.moveTo(b.x - 12, b.y);
        ctx.quadraticCurveTo(b.x - 4, b.y - 8 - flap, b.x, b.y);
        ctx.quadraticCurveTo(b.x + 4, b.y - 8 - flap, b.x + 12, b.y);
        ctx.stroke();
      }
    } else {
      for (const f of state.fireflies) {
        const glow = 0.35 + 0.35 * Math.sin(f.phase);
        ctx.fillStyle = `rgba(255, 240, 140, ${glow.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function scenery(state) {
    const stage = STAGES[state.stage];
    const t = state.distance * 14; // px scrolled, for parallax
    ctx.save();
    if (state.stage === 0) {
      // Farmhouse, fence line and round hay bales on the horizon.
      const hx = 900 - (t * 0.25) % 1500;
      ctx.fillStyle = '#b5763a';
      ctx.fillRect(hx, 430, 190, 130);
      ctx.fillStyle = '#8a4a22';
      ctx.beginPath();
      ctx.moveTo(hx - 15, 432);
      ctx.lineTo(hx + 95, 360);
      ctx.lineTo(hx + 205, 432);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5d3a1a';
      ctx.fillRect(hx + 80, 490, 34, 70);
      ctx.fillStyle = '#7a4a24';
      for (let i = 0; i < 5; i++) {
        const bx = ((i * 260 - t * 0.45) % 1400 + 1400) % 1400 - 60;
        ctx.beginPath();
        ctx.arc(bx, 560, 42, Math.PI, 0);
        ctx.fill();
      }
    } else if (state.stage === 1) {
      // The big red barn and a windmill turning slowly.
      const bx = 820 - (t * 0.25) % 1500;
      ctx.fillStyle = '#a83226';
      ctx.fillRect(bx, 400, 220, 160);
      ctx.fillStyle = '#7c2318';
      ctx.beginPath();
      ctx.moveTo(bx - 12, 402);
      ctx.lineTo(bx + 110, 320);
      ctx.lineTo(bx + 232, 402);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f3e2c2';
      ctx.fillRect(bx + 88, 480, 44, 80);
      const wx = 240 - (t * 0.35) % 1500;
      ctx.strokeStyle = '#5d3a1a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(wx, 560);
      ctx.lineTo(wx, 380);
      ctx.stroke();
      const rot = state.time * 0.7;
      for (let i = 0; i < 4; i++) {
        const a = rot + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(wx, 380);
        ctx.lineTo(wx + Math.cos(a) * 62, 380 + Math.sin(a) * 62);
        ctx.stroke();
      }
    } else if (state.stage === 2) {
      // Inside the giant kitchen: window, hanging pans, a shelf of jars.
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(120, 120, 240, 200);
      ctx.fillStyle = '#5d3a1a';
      ctx.fillRect(120, 120, 240, 14);
      ctx.fillRect(230, 120, 14, 200);
      ctx.fillStyle = '#3a3a3a';
      for (let i = 0; i < 3; i++) {
        const px = 480 + i * 120;
        ctx.beginPath();
        ctx.arc(px, 180, 34, 0, Math.PI);
        ctx.fill();
        ctx.fillRect(px - 3, 146, 6, 34);
      }
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(820, 300, 340, 16);
      ctx.fillStyle = '#c96f4a';
      for (let i = 0; i < 4; i++) ctx.fillRect(850 + i * 70, 250, 34, 50);
    } else {
      // Night forest: pine silhouettes marching past.
      ctx.fillStyle = '#1d1428';
      for (let i = 0; i < 9; i++) {
        const px = ((i * 190 - t * 0.5) % 1500 + 1500) % 1500 - 80;
        ctx.beginPath();
        ctx.moveTo(px, 560);
        ctx.lineTo(px + 45, 380);
        ctx.lineTo(px + 90, 560);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(px + 38, 560, 14, 40);
      }
    }
    ctx.restore();
    // Ground: textured earth with a grassy top edge.
    ctx.fillStyle = stage.ground;
    ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
    ctx.fillStyle = stage.groundTop;
    ctx.fillRect(0, GROUND_Y, VIEW.width, 12);
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    for (let i = 0; i < 14; i++) {
      const gx = ((i * 97 - t) % 1400 + 1400) % 1400 - 40;
      ctx.beginPath();
      ctx.ellipse(gx, GROUND_Y + 44 + (i % 3) * 30, 26, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTurkey(state) {
    const p = state.player;
    const blink = state.time < state.invulnerableUntil && Math.floor(state.time * 14) % 2 === 0;
    if (blink) ctx.globalAlpha = 0.35;
    const runBob = p.grounded ? Math.abs(Math.sin(p.runPhase)) * 5 : 0;
    const squashY = 1 + p.squash;
    const squashX = 1 - p.squash * 0.7;
    ctx.save();
    ctx.translate(p.x + 32, GROUND_Y - runBob);
    ctx.scale(squashX, squashY);
    if (p.sliding) {
      // Low slide: body flat, beak forward, feet tucked.
      ctx.fillStyle = '#8a5a2b';
      ctx.beginPath();
      ctx.ellipse(6, -18, 40, 16, -0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f3e2c2';
      ctx.beginPath();
      ctx.ellipse(38, -22, 14, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff9a3d';
      ctx.beginPath();
      ctx.moveTo(50, -26);
      ctx.lineTo(66, -21);
      ctx.lineTo(50, -16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#c94f38';
      ctx.beginPath();
      ctx.arc(44, -12, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (blink) ctx.globalAlpha = 1;
      return;
    }
    const wingFlap = !p.grounded ? Math.sin(state.time * 22) * 0.9 : Math.sin(p.runPhase) * 0.25;
    // Tail feathers.
    ctx.fillStyle = '#6e4526';
    for (let i = -1; i <= 1; i++) {
      ctx.save();
      ctx.rotate(-0.7 + i * 0.35);
      ctx.beginPath();
      ctx.ellipse(-34, -34, 10, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Body.
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.ellipse(0, -32, 30, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a9713a';
    ctx.beginPath();
    ctx.ellipse(-4, -22, 20, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wing, flapping on a double jump.
    ctx.fillStyle = '#5d3a1a';
    ctx.save();
    ctx.translate(-6, -34);
    ctx.rotate(wingFlap);
    ctx.beginPath();
    ctx.ellipse(-8, 0, 20, 12, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Head, beak, wattle, eye.
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.arc(24, -62, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff9a3d';
    ctx.beginPath();
    ctx.moveTo(36, -66);
    ctx.lineTo(52, -60);
    ctx.lineTo(36, -54);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c94f38';
    ctx.beginPath();
    ctx.arc(34, -48, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d1428';
    ctx.beginPath();
    ctx.arc(28, -66, 3, 0, Math.PI * 2);
    ctx.fill();
    // Legs, mid-stride when grounded.
    ctx.strokeStyle = '#ff9a3d';
    ctx.lineWidth = 5;
    const legSwing = p.grounded ? Math.sin(p.runPhase) * 10 : 6;
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.lineTo(-6 + legSwing, 0);
    ctx.moveTo(8, -4);
    ctx.lineTo(8 - legSwing, 0);
    ctx.stroke();
    ctx.restore();
    if (blink) ctx.globalAlpha = 1;
    // Shield bubble.
    if (state.shield) {
      ctx.strokeStyle = 'rgba(255,217,77,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x + 32, GROUND_Y - 36, 52, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Gobble bubble, now and then.
    if (state.gobbles > 0 && (state.time % 7) < 1.4) {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(p.x + 96, GROUND_Y - 130, 52, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('GOBBLE!', p.x + 96, GROUND_Y - 123);
    }
  }

  function drawFarmer(state) {
    const fx = TURKEY_X - 320 + state.farmer * 2.8;
    if (fx < -140) return;
    const swing = Math.sin(state.time * 11) * 8;
    ctx.save();
    ctx.translate(fx, GROUND_Y);
    // Pitchfork first, so it reads as a threat.
    ctx.strokeStyle = '#8a6b3a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(66, -120);
    ctx.lineTo(66, -8);
    ctx.stroke();
    ctx.strokeStyle = '#c9c9c9';
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(66 + i * 9, -120);
      ctx.lineTo(66 + i * 9, -142);
      ctx.stroke();
    }
    // Legs and body: overalls, red shirt, straw hat.
    ctx.strokeStyle = '#2b3a55';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(30, -52);
    ctx.lineTo(30 + swing, 0);
    ctx.moveTo(44, -52);
    ctx.lineTo(44 - swing, 0);
    ctx.stroke();
    ctx.fillStyle = '#c94f38';
    ctx.fillRect(18, -104, 44, 54);
    ctx.fillStyle = '#2b3a55';
    ctx.fillRect(18, -78, 44, 28);
    ctx.fillStyle = '#f3c9a0';
    ctx.beginPath();
    ctx.arc(40, -118, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8c85a';
    ctx.beginPath();
    ctx.ellipse(40, -130, 30, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(28, -148, 24, 18);
    ctx.fillStyle = '#1d1428';
    ctx.beginPath();
    ctx.arc(46, -120, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawObstacles(state) {
    for (const o of state.obstacles) {
      if (o.kind === 'knife' && o.state === 'telegraph') {
        // Telegraph: shadow + glint on the exact spot, 0.6 s before the fall.
        const pulse = 0.5 + 0.5 * Math.sin(state.time * 18);
        ctx.fillStyle = `rgba(255,60,40,${(0.25 + pulse * 0.3).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(o.targetX + 15, GROUND_Y + 8, 34, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(255,220,80,${(0.6 + pulse * 0.4).toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(o.targetX - 6, GROUND_Y - 26);
        ctx.lineTo(o.targetX + 36, GROUND_Y - 26);
        ctx.stroke();
        ctx.fillStyle = `rgba(255,80,60,${(0.7 + pulse * 0.3).toFixed(2)})`;
        ctx.font = 'bold 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', o.targetX + 15, GROUND_Y - 40);
        continue;
      }
      if (o.kind === 'fence') {
        ctx.fillStyle = '#7a4a24';
        ctx.fillRect(o.x, o.y + 8, 8, o.height - 8);
        ctx.fillRect(o.x + o.width - 8, o.y + 8, 8, o.height - 8);
        ctx.fillRect(o.x - 4, o.y + 16, o.width + 8, 10);
        ctx.fillRect(o.x - 4, o.y + 48, o.width + 8, 10);
        ctx.fillStyle = '#9c6b3f';
        ctx.fillRect(o.x - 4, o.y, o.width + 8, 10);
      } else if (o.kind === 'hay') {
        ctx.fillStyle = '#d9a441';
        ctx.beginPath();
        ctx.arc(o.x + o.width / 2, GROUND_Y, o.width / 2, Math.PI, 0);
        ctx.fill();
        ctx.strokeStyle = '#b57f22';
        ctx.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.arc(o.x + o.width / 2, GROUND_Y, o.width / 2 - 8 - i * 8, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        }
      } else if (o.kind === 'puddle') {
        ctx.fillStyle = '#4d8fd1';
        ctx.beginPath();
        ctx.ellipse(o.x + o.width / 2, GROUND_Y - 6, o.width / 2, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.ellipse(o.x + o.width / 2 - 18, GROUND_Y - 10, 22, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (o.kind === 'oven') {
        ctx.fillStyle = '#3a3a3a';
        ctx.fillRect(o.x, o.y, o.width, o.height);
        ctx.fillStyle = '#ff7a2d';
        const flame = Math.sin(state.time * 12 + o.x) * 6;
        ctx.beginPath();
        ctx.moveTo(o.x + 12, o.y + 26);
        ctx.quadraticCurveTo(o.x + 24, o.y - 22 - flame, o.x + 34, o.y + 26);
        ctx.quadraticCurveTo(o.x + 44, o.y - 8 - flame, o.x + 56, o.y + 26);
        ctx.quadraticCurveTo(o.x + 68, o.y - 14 - flame, o.x + 72, o.y + 26);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffd94d';
        ctx.beginPath();
        ctx.arc(o.x + o.width / 2, o.y + 14, 8 + flame * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#222';
        ctx.fillRect(o.x + 10, o.y + 52, o.width - 20, 46);
      } else if (o.kind === 'pumpkin') {
        const roll = state.time * 6;
        ctx.fillStyle = '#e86a17';
        ctx.beginPath();
        ctx.arc(o.x + o.width / 2, o.y + o.height / 2, o.width / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#b54d0d';
        ctx.lineWidth = 4;
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.ellipse(o.x + o.width / 2, o.y + o.height / 2, 16 + Math.abs(i) * 12, o.height / 2 - 4, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#5d8a2a';
        ctx.save();
        ctx.translate(o.x + o.width / 2, o.y + 4);
        ctx.rotate(roll * 0.1);
        ctx.fillRect(-3, -14, 6, 16);
        ctx.restore();
      } else if (o.kind === 'knife') {
        ctx.fillStyle = '#d9d9d9';
        ctx.beginPath();
        ctx.moveTo(o.x + 4, o.y);
        ctx.lineTo(o.x + 26, o.y);
        ctx.lineTo(o.x + 15, o.y + o.height - 18);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#5d3a1a';
        ctx.fillRect(o.x + 9, o.y + o.height - 20, 12, 20);
      } else if (o.kind === 'dog') {
        const leg = Math.sin(state.time * 16) * 8;
        ctx.fillStyle = '#7a5230';
        ctx.beginPath();
        ctx.ellipse(o.x + 48, o.y + 26, 48, 24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(o.x + 84, o.y + 8, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(o.x + 96, o.y + 2);
        ctx.lineTo(o.x + 108, o.y + 6);
        ctx.lineTo(o.x + 96, o.y + 12);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ff5a4d';
        ctx.fillRect(o.x + 96, o.y + 10, 14, 6);
        ctx.strokeStyle = '#7a5230';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(o.x + 16, o.y + 44);
        ctx.lineTo(o.x + 10 + leg, GROUND_Y);
        ctx.moveTo(o.x + 80, o.y + 44);
        ctx.lineTo(o.x + 86 - leg, GROUND_Y);
        ctx.stroke();
      } else if (o.kind === 'line') {
        ctx.strokeStyle = '#3a2c1c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(o.x - 8, o.y + 6);
        ctx.lineTo(o.x + o.width + 8, o.y + 6);
        ctx.stroke();
        ctx.fillStyle = '#ff5a4d';
        ctx.fillRect(o.x + 14, o.y + 6, 26, 34);
        ctx.fillStyle = '#7ec8f7';
        ctx.fillRect(o.x + 56, o.y + 6, 26, 30);
        ctx.fillStyle = '#ffd94d';
        ctx.fillRect(o.x + 94, o.y + 6, 26, 36);
      }
    }
  }

  function drawPickups(state) {
    for (const pk of state.pickups) {
      if (pk.taken) continue;
      const bobY = Math.sin(pk.bob) * 5;
      const y = pk.y + bobY;
      if (pk.kind === 'corn') {
        ctx.fillStyle = '#ffd94d';
        ctx.beginPath();
        ctx.ellipse(pk.x, y, 12, 20, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#5d8a2a';
        ctx.beginPath();
        ctx.moveTo(pk.x - 8, y + 16);
        ctx.lineTo(pk.x + 8, y + 16);
        ctx.lineTo(pk.x, y + 34);
        ctx.closePath();
        ctx.fill();
      } else if (pk.kind === 'pie') {
        ctx.fillStyle = '#c96f4a';
        ctx.beginPath();
        ctx.arc(pk.x, y, 22, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f3e2c2';
        ctx.fillRect(pk.x - 22, y - 4, 44, 6);
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(pk.x, y - 8, 8, 0, Math.PI * 2);
        ctx.fill();
      } else if (pk.kind === 'gravy') {
        ctx.fillStyle = '#8a5a2b';
        ctx.beginPath();
        ctx.arc(pk.x, y, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd94d';
        ctx.beginPath();
        ctx.arc(pk.x, y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8a5a2b';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('G', pk.x, y + 6);
      } else if (pk.kind === 'feather') {
        ctx.fillStyle = '#ffd94d';
        ctx.save();
        ctx.translate(pk.x, y);
        ctx.rotate(-0.5);
        ctx.beginPath();
        ctx.ellipse(0, 0, 8, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pk.x, y, 28, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pk.kind === 'heart') {
        ctx.fillStyle = '#ff6b81';
        ctx.beginPath();
        ctx.moveTo(pk.x, y + 14);
        ctx.bezierCurveTo(pk.x - 22, y - 6, pk.x - 10, y - 22, pk.x, y - 8);
        ctx.bezierCurveTo(pk.x + 10, y - 22, pk.x + 22, y - 6, pk.x, y + 14);
        ctx.fill();
      }
    }
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    for (const pop of state.popups) {
      ctx.globalAlpha = Math.max(0, Math.min(1, pop.life));
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }

  function heart(x, y, filled) {
    ctx.fillStyle = filled ? '#ff6b81' : 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(x, y + 10);
    ctx.bezierCurveTo(x - 16, y - 4, x - 8, y - 16, x, y - 6);
    ctx.bezierCurveTo(x + 8, y - 16, x + 16, y - 4, x, y + 10);
    ctx.fill();
  }

  function drawHud(state, screen) {
    if (screen !== SCREEN_PLAY && screen !== SCREEN_PAUSED) return;
    ctx.fillStyle = 'rgba(20,12,6,0.45)';
    ctx.fillRect(0, 0, VIEW.width, 64);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`SCORE ${Math.floor(state.score)}`, 20, 40);
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`${Math.floor(state.distance)} m`, 300, 38);
    // Progress bar to 1000 m.
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(420, 24, 260, 14);
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(420, 24, 260 * Math.min(1, state.distance / 1000), 14);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(STAGES[state.stage].name, 700, 38);
    for (let i = 0; i < 3; i++) heart(800 + i * 32, 30, i < state.hearts);
    // Farmer bar.
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(920, 24, 150, 14);
    ctx.fillStyle = state.farmer > 70 ? '#ff5a4d' : '#ff9a3d';
    ctx.fillRect(920, 24, 150 * (state.farmer / 100), 14);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('FARMER', 920, 56);
    if (state.multiplier > 1) {
      ctx.fillStyle = '#ffd94d';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(`COMBO x${state.multiplier}`, 1090, 40);
    }
    if (state.shield) {
      ctx.fillStyle = '#ffd94d';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('SHIELD', 1090, 60);
    }
    if (state.time < state.slowmoUntil) {
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(`SLOW-MO ${Math.ceil(state.slowmoUntil - state.time)}s`, 20, 92);
    }
    // Stage-clear banner.
    if (state.time - state.stageClearAt < 2) {
      ctx.fillStyle = '#8dff7a';
      ctx.font = 'bold 44px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('STAGE CLEAR!', VIEW.width / 2, 160);
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(`${STAGES[state.stage].name}  ·  +1 heart`, VIEW.width / 2, 196);
    }
    if (state.distance >= 950 && !state.over) {
      ctx.fillStyle = '#ffd94d';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HOME STRETCH — almost free!', VIEW.width / 2, 130);
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(20,12,6,0.78)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(20,12,6,0.25)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 84px sans-serif';
    ctx.fillText('GOBBLE DASH 2', VIEW.width / 2, 150);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('The Great Turkey Escape', VIEW.width / 2, 196);
    panel(390, 240, 500, 240);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('SPACE / CLICK — jump (press again mid-air: double jump)', VIEW.width / 2, 290);
    ctx.fillText('DOWN / S — slide under puddles and washing lines', VIEW.width / 2, 326);
    ctx.fillText('P — pause      M — mute', VIEW.width / 2, 362);
    ctx.fillText('Grab corn, pie and hearts. Dodge fences, ovens,', VIEW.width / 2, 398);
    ctx.fillText('knives, pumpkins, dogs — and outrun the farmer!', VIEW.width / 2, 434);
    if (best > 0) {
      ctx.fillStyle = '#ffd94d';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(`BEST SCORE: ${best}`, VIEW.width / 2, 520);
    }
    const pulse = 0.7 + 0.3 * Math.sin(state.time * 4);
    ctx.fillStyle = `rgba(255,255,255,${pulse.toFixed(2)})`;
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('PRESS SPACE TO RUN', VIEW.width / 2, 580);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(20,12,6,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('PAUSED', VIEW.width / 2, 360);
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('Press P to keep running', VIEW.width / 2, 420);
  }

  function drawOver(state, best, isNewBest) {
    ctx.fillStyle = 'rgba(20,12,6,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    if (state.escaped) {
      ctx.fillStyle = '#8dff7a';
      ctx.font = 'bold 76px sans-serif';
      ctx.fillText('ESCAPED!', VIEW.width / 2, 190);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText('The turkey is free — Happy Thanksgiving!', VIEW.width / 2, 238);
      ctx.fillStyle = '#ffd94d';
      ctx.font = 'bold 56px sans-serif';
      ctx.fillText(`GRADE ${gradeFor(state.score, state.time)}`, VIEW.width / 2, 320);
    } else {
      ctx.fillStyle = '#ff5a4d';
      ctx.font = 'bold 76px sans-serif';
      ctx.fillText('CAUGHT!', VIEW.width / 2, 190);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText('The farmer got his Thanksgiving dinner…', VIEW.width / 2, 238);
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`Score: ${Math.floor(state.score)}`, VIEW.width / 2, 390);
    ctx.fillText(`Distance: ${Math.floor(state.distance)} m  ·  Stage: ${STAGES[state.stage].name}`, VIEW.width / 2, 430);
    ctx.fillText(`Time: ${state.time.toFixed(1)}s  ·  Best: ${Math.floor(best)}`, VIEW.width / 2, 470);
    if (isNewBest) {
      ctx.fillStyle = '#ffd94d';
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText('★ NEW BEST! ★', VIEW.width / 2, 520);
    }
    const pulse = 0.7 + 0.3 * Math.sin(state.time * 4);
    ctx.fillStyle = `rgba(255,255,255,${pulse.toFixed(2)})`;
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('PRESS SPACE TO RUN AGAIN', VIEW.width / 2, 590);
  }

  function drawHint(state) {
    if (state.time > 20 || state.over) return;
    ctx.fillStyle = 'rgba(20,12,6,0.55)';
    ctx.fillRect(330, 700, 620, 44);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SPACE jump (2x)  ·  ↓ slide  ·  P pause', VIEW.width / 2, 729);
  }

  return {
    draw(state, screen, best, isNewBest) {
      ctx.save();
      if (state.shake > 0) {
        const jx = Math.sin(state.time * 127.1) * state.shake * 9;
        const jy = Math.cos(state.time * 149.7) * state.shake * 9;
        ctx.translate(jx, jy);
      }
      sky(state);
      scenery(state);
      drawPickups(state);
      drawObstacles(state);
      drawFarmer(state);
      drawTurkey(state);
      drawParticles(state);
      if (state.time < state.slowmoUntil && !state.over) {
        ctx.fillStyle = 'rgba(255,217,77,0.10)';
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      }
      if (state.flash > 0) {
        ctx.fillStyle = `rgba(255,60,40,${(state.flash * 0.8).toFixed(2)})`;
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      }
      ctx.restore();
      drawHud(state, screen);
      drawHint(state);
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      if (screen === SCREEN_PAUSED) drawPaused();
      if (screen === SCREEN_OVER) drawOver(state, best, isNewBest);
    },
  };
}
