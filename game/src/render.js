// All drawing: autumn parallax scenery, the comic turkey and farmer, every
// obstacle and pickup, HUD, title and end screens. Pure canvas vector art —
// no images, no fonts loaded over the network.
import { ESCAPE_DISTANCE, FIELD, FONT, PALETTE, STAGES, TURKEY } from './config.js';
import { KIND_CORN, KIND_FENCE, KIND_GRAVY, KIND_HAY, KIND_KNIFE, KIND_OVEN, KIND_PIE, KIND_PUDDLE } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const scale = Math.min(canvas.clientWidth / FIELD.width, canvas.clientHeight / FIELD.height) || 1;
    return scale;
  }

  function drawSky(state, t) {
    const stage = STAGES[state.stage];
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    g.addColorStop(0, stage.skyTop);
    g.addColorStop(1, stage.sky);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Sun
    ctx.fillStyle = '#fff3b0';
    ellipse(ctx, 1080, 110, 52, 52);
    ctx.fillStyle = 'rgba(255,243,176,0.35)';
    ellipse(ctx, 1080, 110, 74, 74);
    // Clouds drift with time
    ctx.fillStyle = 'rgba(255,250,235,0.9)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 340 + t * 18) % (FIELD.width + 260)) - 130;
      const cy = 70 + i * 42;
      ellipse(ctx, cx, cy, 62, 20); ellipse(ctx, cx + 44, cy + 6, 48, 16); ellipse(ctx, cx - 46, cy + 8, 40, 14);
    }
    // Rolling hills (two parallax layers)
    ctx.fillStyle = stage.hill;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 40) ctx.lineTo(x, FIELD.groundY - 90 - Math.sin((x + t * 40) * 0.004) * 34);
    ctx.lineTo(FIELD.width, FIELD.groundY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 40) ctx.lineTo(x, FIELD.groundY - 46 - Math.sin((x + t * 90) * 0.006 + 2) * 22);
    ctx.lineTo(FIELD.width, FIELD.groundY);
    ctx.closePath(); ctx.fill();
    // Ground
    ctx.fillStyle = stage.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 6);
    // Scenery by stage: farmhouse, barn, kitchen window glow
    if (state.stage === 0) drawFarmhouse(980 - (t * 60 % 1600), 470);
    if (state.stage === 1) drawBarn(980 - (t * 60 % 1600), 440);
    if (state.stage === 2) drawKitchenGlow();
    // Fence posts scrolling past
    ctx.fillStyle = PALETTE.fence;
    for (let i = 0; i < 9; i += 1) {
      const fx = ((i * 170 - t * state.speed) % (FIELD.width + 170) + FIELD.width + 170) % (FIELD.width + 170) - 85;
      ctx.fillRect(fx, FIELD.groundY - 52, 10, 52);
    }
    ctx.fillRect(0, FIELD.groundY - 44, FIELD.width, 6);
  }

  function drawFarmhouse(x, y) {
    ctx.fillStyle = '#f4ead8'; ctx.fillRect(x, y, 170, 120);
    ctx.fillStyle = '#a63d2f';
    ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.lineTo(x + 85, y - 62); ctx.lineTo(x + 184, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3d5a80'; ctx.fillRect(x + 26, y + 40, 34, 34); ctx.fillRect(x + 110, y + 40, 34, 34);
    ctx.fillStyle = '#5a2d0c'; ctx.fillRect(x + 72, y + 66, 30, 54);
  }

  function drawBarn(x, y) {
    ctx.fillStyle = '#a63d2f'; ctx.fillRect(x, y, 200, 150);
    ctx.fillStyle = '#7a2a1e';
    ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.lineTo(x + 100, y - 70); ctx.lineTo(x + 210, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4ead8';
    ctx.beginPath(); ctx.moveTo(x + 70, y + 150); ctx.lineTo(x + 70, y + 70); ctx.lineTo(x + 130, y + 70); ctx.lineTo(x + 130, y + 150); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#a63d2f'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x + 70, y + 70); ctx.lineTo(x + 130, y + 150); ctx.moveTo(x + 130, y + 70); ctx.lineTo(x + 70, y + 150); ctx.stroke();
  }

  function drawKitchenGlow() {
    // Warm oven glow only — shelves and pumpkins would sit behind the HUD.
    ctx.fillStyle = 'rgba(255,190,90,0.16)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);
    ctx.fillStyle = 'rgba(255,123,0,0.20)';
    ellipse(ctx, 640, FIELD.groundY - 120, 260, 60);
  }

  function drawTurkey(turkey, t, running) {
    if (turkey.hiding > 0) { drawHaystack(turkey.x - 6, FIELD.groundY, 110, 66); return; } // hidden in the hay
    const blink = turkey.invulnerable > 0 && Math.floor(t * 14) % 2 === 0;
    if (blink) ctx.globalAlpha = 0.35;
    const squash = 1 + (turkey.squash || 0);
    const bob = turkey.grounded && running ? Math.sin(t * 16) * 3 : 0;
    const x = turkey.x;
    const y = turkey.y + bob;
    const slide = turkey.sliding > 0;
    ctx.save();
    ctx.translate(x + TURKEY.width / 2, y + TURKEY.height);
    ctx.scale(1 / Math.sqrt(squash), squash);
    ctx.translate(-(x + TURKEY.width / 2), -(y + TURKEY.height));
    // Tail fan
    for (let i = 0; i < 5; i += 1) {
      ctx.fillStyle = PALETTE.tail[i % PALETTE.tail.length];
      ctx.save();
      ctx.translate(x + 16, y + 44);
      ctx.rotate(-0.9 + i * 0.45);
      ellipse(ctx, 0, -34, 12, 34);
      ctx.restore();
    }
    // Body
    ctx.fillStyle = PALETTE.turkeyBody;
    ellipse(ctx, x + 44, y + 48, 34, 28);
    ctx.fillStyle = PALETTE.turkeyDark;
    ellipse(ctx, x + 44, y + 58, 26, 16);
    // Wing
    ctx.fillStyle = '#5a3418';
    ellipse(ctx, x + 40, y + 46, 18, 12);
    // Head + beak + wattle
    ctx.fillStyle = '#d9a05b';
    ellipse(ctx, x + 72, y + 18, 15, 15);
    ctx.fillStyle = PALETTE.beak;
    ctx.beginPath(); ctx.moveTo(x + 84, y + 14); ctx.lineTo(x + 100, y + 19); ctx.lineTo(x + 84, y + 24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.wattle;
    ellipse(ctx, x + 80, y + 30, 5, 9);
    ctx.fillStyle = '#1a1a1a';
    ellipse(ctx, x + 76, y + 14, 3, 3);
    // Legs (running scissor) or tucked when sliding
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    if (slide) {
      ctx.beginPath(); ctx.moveTo(x + 34, y + 72); ctx.lineTo(x + 62, y + 76); ctx.moveTo(x + 50, y + 72); ctx.lineTo(x + 76, y + 76); ctx.stroke();
    } else {
      const leg = turkey.grounded && running ? Math.sin(t * 16) * 12 : 0;
      ctx.beginPath();
      ctx.moveTo(x + 34, y + 70); ctx.lineTo(x + 34 + leg, y + 78);
      ctx.moveTo(x + 52, y + 70); ctx.lineTo(x + 52 - leg, y + 78);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    // Shield ring
    if (turkey.shield) {
      ctx.strokeStyle = 'rgba(123,47,190,0.8)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(x + 44, y + 40, 56, 0, Math.PI * 2); ctx.stroke();
    }
  }

  function drawFarmer(state, t) {
    // The farmer chases from the left; proximity (0-100) sets how close he is.
    const px = -30 + (state.farmer / 100) * 210;
    const y = FIELD.groundY;
    const run = Math.sin(t * 18) * 6;
    ctx.fillStyle = PALETTE.farmer;
    ctx.fillRect(px + 18, y - 108, 46, 62); // overalls body
    ctx.fillStyle = '#e07b39';
    ctx.fillRect(px + 18, y - 108, 46, 18); // shirt
    ctx.fillStyle = PALETTE.farmerSkin;
    ellipse(ctx, px + 41, y - 122, 17, 17); // head
    ctx.fillStyle = '#f2c94c';
    ctx.beginPath(); ctx.moveTo(px + 18, y - 132); ctx.lineTo(px + 64, y - 132); ctx.lineTo(px + 58, y - 140); ctx.lineTo(px + 24, y - 140); ctx.closePath(); ctx.fill(); // straw hat
    ctx.fillRect(px + 30, y - 152, 22, 14);
    // Arms pumping, legs running
    ctx.strokeStyle = PALETTE.farmerSkin; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px + 24, y - 96); ctx.lineTo(px + 8, y - 78 + run); ctx.moveTo(px + 58, y - 96); ctx.lineTo(px + 74, y - 78 - run); ctx.stroke();
    ctx.strokeStyle = PALETTE.farmer; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(px + 28, y - 48); ctx.lineTo(px + 20 + run, y); ctx.moveTo(px + 54, y - 48); ctx.lineTo(px + 62 - run, y); ctx.stroke();
    // Speech bubble
    ctx.fillStyle = '#fff7e8';
    roundRect(ctx, px + 66, y - 196, 108, 40, 10); ctx.fill();
    ctx.fillStyle = '#2b1a0e'; ctx.font = 'bold 17px ' + FONT; ctx.textAlign = 'center';
    ctx.fillText('COME BACK!', px + 120, y - 170);
  }

  function drawHaystack(x, groundY, w, h) {
    ctx.fillStyle = PALETTE.hay;
    ctx.beginPath(); ctx.moveTo(x, groundY); ctx.quadraticCurveTo(x + w / 2, groundY - h * 1.5, x + w, groundY); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#b98a2e'; ctx.lineWidth = 3;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath(); ctx.moveTo(x + 10 + i * 18, groundY - 6); ctx.lineTo(x + 22 + i * 16, groundY - h * 0.8); ctx.stroke();
    }
  }

  function drawEntity(e, t) {
    const bobY = (e.kind === KIND_CORN || e.kind === KIND_PIE || e.kind === KIND_GRAVY) ? Math.sin(e.bob) * 5 : 0;
    const y = e.y + bobY;
    if (e.kind === KIND_FENCE) {
      ctx.fillStyle = PALETTE.fence;
      ctx.fillRect(e.x, e.y, 8, e.height); ctx.fillRect(e.x + e.width - 8, e.y, 8, e.height);
      ctx.fillRect(e.x - 4, e.y + 12, e.width + 8, 9); ctx.fillRect(e.x - 4, e.y + 34, e.width + 8, 9);
    } else if (e.kind === KIND_HAY) {
      drawHaystack(e.x, FIELD.groundY, e.width, e.height);
    } else if (e.kind === KIND_OVEN) {
      ctx.fillStyle = PALETTE.oven;
      roundRect(ctx, e.x, e.y, e.width, e.height, 8); ctx.fill();
      ctx.fillStyle = '#1d1d22';
      roundRect(ctx, e.x + 10, e.y + 14, e.width - 20, 40, 6); ctx.fill();
      // Fire glow in the oven window
      ctx.fillStyle = PALETTE.fire;
      ellipse(ctx, e.x + e.width / 2, e.y + 34, 24, 12);
      ctx.fillStyle = '#ffd166';
      ellipse(ctx, e.x + e.width / 2, e.y + 34, 13, 7);
      ctx.fillStyle = '#8a8a94';
      for (let i = 0; i < 3; i += 1) { ctx.beginPath(); ctx.arc(e.x + 22 + i * 24, e.y + 72, 4, 0, Math.PI * 2); ctx.fill(); }
      // Heat shimmer
      ctx.fillStyle = 'rgba(255,123,0,0.25)';
      ellipse(ctx, e.x + e.width / 2, e.y - 8, 30, 10);
    } else if (e.kind === KIND_KNIFE) {
      ctx.save();
      ctx.translate(e.x + e.width / 2, y + e.height / 2);
      ctx.rotate(Math.sin(e.bob) * 0.12);
      ctx.fillStyle = PALETTE.knifeBlade;
      ctx.beginPath(); ctx.moveTo(-6, -42); ctx.lineTo(10, -42); ctx.lineTo(2, 18); ctx.lineTo(-10, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = PALETTE.knifeHandle;
      roundRect(ctx, -8, 16, 16, 24, 5); ctx.fill();
      ctx.restore();
    } else if (e.kind === KIND_PUDDLE) {
      ctx.fillStyle = PALETTE.puddle;
      ellipse(ctx, e.x + e.width / 2, FIELD.groundY - 4, e.width / 2, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ellipse(ctx, e.x + e.width / 2 - 18, FIELD.groundY - 6, 16, 3);
    } else if (e.kind === KIND_CORN) {
      ctx.fillStyle = PALETTE.corn;
      ellipse(ctx, e.x + 17, y + 17, 15, 11);
      ctx.strokeStyle = '#c98a1b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(e.x + 8, y + 10); ctx.lineTo(e.x + 26, y + 10); ctx.moveTo(e.x + 8, y + 17); ctx.lineTo(e.x + 26, y + 17); ctx.moveTo(e.x + 8, y + 24); ctx.lineTo(e.x + 26, y + 24); ctx.stroke();
      ctx.fillStyle = '#7cb342';
      ctx.beginPath(); ctx.moveTo(e.x + 2, y + 20); ctx.lineTo(e.x - 8, y + 30); ctx.lineTo(e.x + 4, y + 30); ctx.closePath(); ctx.fill();
    } else if (e.kind === KIND_PIE) {
      ctx.fillStyle = PALETTE.pie;
      ctx.beginPath(); ctx.moveTo(e.x, y + 22); ctx.lineTo(e.x + 40, y + 22); ctx.lineTo(e.x + 34, y + 6); ctx.lineTo(e.x + 6, y + 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f2a65e';
      ellipse(ctx, e.x + 20, y + 12, 14, 5);
      ctx.fillStyle = '#fff7e8';
      ellipse(ctx, e.x + 20, y + 6, 7, 4);
    } else if (e.kind === KIND_GRAVY) {
      ctx.fillStyle = PALETTE.gravy;
      ctx.beginPath(); ctx.moveTo(e.x + 6, y + 4); ctx.quadraticCurveTo(e.x + 17, y - 8, e.x + 28, y + 4); ctx.lineTo(e.x + 30, y + 30); ctx.quadraticCurveTo(e.x + 17, y + 40, e.x + 4, y + 30); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff7e8'; ctx.font = 'bold 13px ' + FONT; ctx.textAlign = 'center';
      ctx.fillText('GRAVY', e.x + 17, y + 26);
    }
  }

  function drawHud(state, best) {
    ctx.textAlign = 'left';
    // Top bar
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 16, 14, 560, 86, 14); ctx.fill();
    ctx.fillStyle = PALETTE.text; ctx.font = 'bold 30px ' + FONT;
    ctx.fillText('SCORE ' + Math.floor(state.score), 34, 50);
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(Math.floor(state.distance) + ' m  •  BEST ' + Math.floor(best), 34, 82);
    // Lives hearts
    for (let i = 0; i < 3; i += 1) {
      const hx = 620 + i * 44;
      ctx.fillStyle = i < state.lives ? PALETTE.wattle : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.moveTo(hx, 52);
      ctx.bezierCurveTo(hx - 16, 34, hx - 30, 52, hx, 66);
      ctx.bezierCurveTo(hx + 30, 52, hx + 16, 34, hx, 52);
      ctx.fill();
    }
    if (state.turkey.shield) {
      ctx.fillStyle = '#c77dff'; ctx.font = 'bold 18px ' + FONT;
      ctx.fillText('🛡 GRAVY SHIELD', 620, 92);
    }
    // Stage + farmer proximity (right)
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 900, 14, 364, 86, 14); ctx.fill();
    ctx.fillStyle = PALETTE.text; ctx.font = 'bold 22px ' + FONT; ctx.textAlign = 'center';
    ctx.fillText(STAGES[state.stage].name + '  →  FOREST ' + ESCAPE_DISTANCE + 'm', 1082, 44);
    ctx.fillStyle = '#5a3418';
    roundRect(ctx, 922, 60, 320, 18, 9); ctx.fill();
    const fw = 320 * (state.farmer / 100);
    ctx.fillStyle = state.farmer > 70 ? PALETTE.danger : PALETTE.accent;
    roundRect(ctx, 922, 60, Math.max(10, fw), 18, 9); ctx.fill();
    ctx.fillStyle = PALETTE.text; ctx.font = 'bold 14px ' + FONT;
    ctx.fillText('FARMER ' + Math.floor(state.farmer) + '%', 1082, 92);
    // Distance progress bar (bottom)
    ctx.fillStyle = 'rgba(43,26,14,0.7)';
    roundRect(ctx, 240, 692, 800, 14, 7); ctx.fill();
    ctx.fillStyle = '#2a9d8f';
    roundRect(ctx, 240, 692, Math.max(8, 800 * (state.distance / ESCAPE_DISTANCE)), 14, 7); ctx.fill();
    ctx.fillStyle = PALETTE.text; ctx.font = 'bold 14px ' + FONT; ctx.textAlign = 'center';
    ctx.fillText('🌲 FOREST OF FREEDOM', 1082, 686);
  }

  function drawTitle(state, best, t) {
    drawSky(state, t);
    drawTurkey(state.turkey, t, true);
    drawFarmer({ farmer: 22 }, t);
    ctx.fillStyle = 'rgba(43,26,14,0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb703';
    ctx.font = 'bold 96px ' + FONT;
    ctx.strokeStyle = '#5a2d0c'; ctx.lineWidth = 10;
    ctx.strokeText('GOBBLE DASH', FIELD.width / 2, 190);
    ctx.fillText('GOBBLE DASH', FIELD.width / 2, 190);
    ctx.fillStyle = PALETTE.text; ctx.font = 'bold 34px ' + FONT;
    ctx.fillText('The Great Turkey Escape', FIELD.width / 2, 248);
    ctx.font = '20px ' + FONT; ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Outrun the farmer. Dodge the oven and the carving knife. Reach the forest — 1000 m to freedom!', FIELD.width / 2, 292);
    // Controls panel
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 340, 330, 600, 150, 16); ctx.fill();
    ctx.fillStyle = PALETTE.text; ctx.font = 'bold 22px ' + FONT;
    ctx.fillText('SPACE / ↑  Jump      ↓  Slide      H  Hide', FIELD.width / 2, 372);
    ctx.fillText('P  Pause      M  Mute      Click  Jump', FIELD.width / 2, 410);
    ctx.fillStyle = PALETTE.accent; ctx.font = 'bold 20px ' + FONT;
    ctx.fillText('🌽 Corn +100    🥧 Pumpkin pie +250    🫗 Gravy = shield', FIELD.width / 2, 448);
    const pulse = 0.6 + Math.sin(t * 4) * 0.4;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#fff7e8'; ctx.font = 'bold 34px ' + FONT;
    ctx.fillText('PRESS SPACE TO RUN', FIELD.width / 2, 556);
    ctx.globalAlpha = 1;
    if (best > 0) {
      ctx.fillStyle = PALETTE.accent; ctx.font = 'bold 22px ' + FONT;
      ctx.fillText('BEST SCORE ' + Math.floor(best), FIELD.width / 2, 606);
    }
    ctx.fillStyle = PALETTE.muted; ctx.font = '16px ' + FONT;
    ctx.fillText('An original game — art, sounds and code drawn by hand. No downloads, no ads.', FIELD.width / 2, 668);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(43,26,14,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text; ctx.font = 'bold 64px ' + FONT;
    ctx.fillText('PAUSED', FIELD.width / 2, 340);
    ctx.font = '24px ' + FONT; ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press P or SPACE to keep running', FIELD.width / 2, 392);
  }

  function drawOver(state, best) {
    const escaped = state.outcome === 'escaped';
    ctx.fillStyle = escaped ? 'rgba(20,60,30,0.55)' : 'rgba(60,10,10,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    if (escaped) {
      // Confetti on top of the dimming overlay so it stays bright.
      for (const c of state.confetti) {
        ctx.fillStyle = c.color;
        ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot); ctx.fillRect(-c.size / 2, -c.size / 2, c.size, c.size * 0.6); ctx.restore();
      }
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = escaped ? '#a7f3d0' : '#ffb703';
    ctx.font = 'bold 84px ' + FONT;
    ctx.fillText(escaped ? 'ESCAPED!' : 'CAUGHT!', FIELD.width / 2, 220);
    ctx.fillStyle = PALETTE.text; ctx.font = 'bold 30px ' + FONT;
    ctx.fillText(escaped ? 'You made it to the Forest of Freedom!' : 'The farmer got you... Thanksgiving is cancelled for him.', FIELD.width / 2, 282);
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 390, 320, 500, 170, 16); ctx.fill();
    ctx.fillStyle = PALETTE.text; ctx.font = 'bold 28px ' + FONT;
    ctx.fillText('SCORE  ' + Math.floor(state.score), FIELD.width / 2, 368);
    ctx.fillText('DISTANCE  ' + Math.floor(state.distance) + ' m', FIELD.width / 2, 412);
    ctx.fillStyle = PALETTE.accent; ctx.font = 'bold 24px ' + FONT;
    ctx.fillText('BEST  ' + Math.floor(best), FIELD.width / 2, 456);
    const pulse = 0.6 + Math.sin(performance.now() / 300) * 0.4;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#fff7e8'; ctx.font = 'bold 30px ' + FONT;
    ctx.fillText('PRESS SPACE TO RUN AGAIN', FIELD.width / 2, 560);
    ctx.globalAlpha = 1;
  }

  function draw(state, screen, best, t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (screen === SCREEN_TITLE) { drawTitle(state, best, t); return; }
    drawSky(state, t);
    for (const d of state.dust) {
      ctx.fillStyle = `rgba(210,180,140,${Math.max(0, d.life)})`;
      ellipse(ctx, d.x, d.y, d.r, d.r * 0.6);
    }
    for (const e of state.entities) if (e.active) drawEntity(e, t);
    drawTurkey(state.turkey, t, screen === SCREEN_PLAY);
    drawFarmer(state, t);
    drawHud(state, best);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawOver(state, best);
    // "GOBBLE!" bubble when the turkey jumps
    if (screen === SCREEN_PLAY && !state.turkey.grounded) {
      ctx.fillStyle = '#fff7e8';
      roundRect(ctx, state.turkey.x + 70, state.turkey.y - 44, 110, 34, 10); ctx.fill();
      ctx.fillStyle = '#2b1a0e'; ctx.font = 'bold 18px ' + FONT; ctx.textAlign = 'center';
      ctx.fillText('GOBBLE!', state.turkey.x + 125, state.turkey.y - 21);
    }
  }

  return { draw, fit };
}
