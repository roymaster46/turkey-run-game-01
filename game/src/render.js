// Render: everything is drawn vector on one canvas (no images, no network).
// Parallax per stage, squash-and-stretch turkey, trauma-based shake
// (game-feel skill: shake moves the CAMERA only, never the simulation),
// HUD driven by the world state, title / pause / caught / escaped screens.

GD3.render = function (ctx, world, screen, ui) {
  const W = GD3.W;
  const H = GD3.H;
  const stage = GD3.CFG.stages[world.stageIndex];
  const night = world.stageIndex === 3;

  ctx.save();
  // Screen shake: camera offset only, decays in world.js.
  if (world.shake > 0) {
    const s = world.shake * world.shake * 10;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }

  // --- sky ---
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, stage.sky[0]);
  sky.addColorStop(1, stage.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, W + 40, H + 40);

  const scroll = world.distance * GD3.PX_PER_METER;
  if (night) {
    GD3.drawMoon(ctx, 1080, 110);
    GD3.drawStars(ctx, scroll, world.rng);
    GD3.drawFireflies(ctx, scroll, world.tick);
  } else {
    GD3.drawSun(ctx, 1080, 110, world.stageIndex);
    GD3.drawClouds(ctx, scroll);
  }

  // --- parallax hills (0.3x) and trees/barn silhouettes (0.6x) ---
  GD3.drawHills(ctx, scroll, stage, night);
  GD3.drawMidground(ctx, scroll, world.stageIndex, night);

  // --- ground ---
  ctx.fillStyle = stage.ground;
  ctx.fillRect(-20, GD3.GROUND_Y, W + 40, H - GD3.GROUND_Y);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(-20, GD3.GROUND_Y, W + 40, 6);
  // Ground texture: scrolling dashes.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  const dashOff = scroll % 90;
  for (let x = -dashOff; x < W; x += 90) ctx.fillRect(x, GD3.GROUND_Y + 46, 44, 5);
  if (night) {
    ctx.fillStyle = 'rgba(255,255,200,0.05)';
    for (let x = -dashOff; x < W; x += 150) ctx.fillRect(x + 40, GD3.GROUND_Y + 90, 60, 4);
  }

  // --- pickups ---
  for (const pk of world.pickups) GD3.drawPickup(ctx, pk, world.tick);

  // --- falling knives (telegraph: shadow + glint + "!") ---
  for (const k of world.knives) GD3.drawKnifeFall(ctx, k);

  // --- obstacles ---
  for (const ob of world.obstacles) GD3.drawObstacle(ctx, ob, world.tick);

  // --- farmer (behind the turkey; proximity drives his x) ---
  GD3.drawFarmer(ctx, world);

  // --- turkey ---
  GD3.drawTurkey(ctx, world);

  // --- particles (dust, bursts, confetti) ---
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life * 1.6);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;

  // --- slow-mo tint ---
  if (world.slowT > 0) {
    ctx.fillStyle = 'rgba(120,180,255,0.14)';
    ctx.fillRect(-20, -20, W + 40, H + 40);
  }
  ctx.restore();

  // --- HUD + screens (unshaken) ---
  GD3.drawHUD(ctx, world, screen, ui);
  if (screen === 'title') GD3.drawTitle(ctx, world, ui);
  else if (screen === 'paused') GD3.drawPaused(ctx);
  else if (screen === 'over') GD3.drawOver(ctx, world, ui);
};

// --- sky pieces -----------------------------------------------------------
GD3.drawSun = function (ctx, x, y, stage) {
  ctx.fillStyle = stage === 2 ? '#ffdf6b' : '#fff3a0';
  ctx.beginPath();
  ctx.arc(x, y, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,240,160,0.35)';
  ctx.beginPath();
  ctx.arc(x, y, 66, 0, Math.PI * 2);
  ctx.fill();
};

GD3.drawMoon = function (ctx, x, y) {
  ctx.fillStyle = '#f4f1de';
  ctx.beginPath();
  ctx.arc(x, y, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(244,241,222,0.25)';
  ctx.beginPath();
  ctx.arc(x, y, 54, 0, Math.PI * 2);
  ctx.fill();
};

GD3.drawStars = function (ctx, scroll, rng) {
  // Deterministic star field from a fixed seed (not the run rng).
  const srng = GD3.makeRng(4242);
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 70; i++) {
    const x = srng() * GD3.W;
    const y = srng() * 320;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin((scroll * 0.002 + i) * 1.7));
    ctx.globalAlpha = tw;
    ctx.fillRect(x, y, 2.4, 2.4);
  }
  ctx.globalAlpha = 1;
};

GD3.drawFireflies = function (ctx, scroll, tick) {
  for (let i = 0; i < 14; i++) {
    const x = ((i * 173 + scroll * 0.7) % (GD3.W + 80)) - 40;
    const y = 420 + 90 * Math.sin(i * 2.3 + tick * 0.02) + (i % 3) * 30;
    const a = 0.35 + 0.55 * Math.abs(Math.sin(tick * 0.05 + i));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};

GD3.drawClouds = function (ctx, scroll) {
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 5; i++) {
    const x = ((i * 397 - scroll * 0.25) % (GD3.W + 320) + GD3.W + 320) % (GD3.W + 320) - 160;
    const y = 60 + (i % 3) * 55;
    ctx.beginPath();
    ctx.ellipse(x, y, 62, 22, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 40, y + 8, 44, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 42, y + 8, 40, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
};

GD3.drawHills = function (ctx, scroll, stage, night) {
  ctx.fillStyle = stage.hill;
  ctx.beginPath();
  ctx.moveTo(-20, GD3.GROUND_Y);
  for (let x = -20; x <= GD3.W + 20; x += 40) {
    const y = GD3.GROUND_Y - 70 - 46 * Math.sin((x + scroll * 0.3) * 0.006);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(GD3.W + 20, GD3.GROUND_Y);
  ctx.closePath();
  ctx.fill();
  if (night) {
    // Pine silhouettes on the hills.
    ctx.fillStyle = '#14261a';
    for (let i = 0; i < 9; i++) {
      const x = ((i * 211 - scroll * 0.3) % (GD3.W + 200) + GD3.W + 200) % (GD3.W + 200) - 100;
      const base = GD3.GROUND_Y - 60 - 30 * Math.sin((x + scroll * 0.3) * 0.006);
      ctx.beginPath();
      ctx.moveTo(x, base - 92);
      ctx.lineTo(x - 26, base);
      ctx.lineTo(x + 26, base);
      ctx.closePath();
      ctx.fill();
    }
  }
};

GD3.drawMidground = function (ctx, scroll, stageIndex, night) {
  // Fence posts scrolling at 0.6x, plus a barn in Farmyard/Barn stages.
  ctx.strokeStyle = night ? '#0e1a12' : '#7a5230';
  ctx.lineWidth = 5;
  const off = (scroll * 0.6) % 130;
  for (let x = -off; x < GD3.W; x += 130) {
    ctx.beginPath();
    ctx.moveTo(x, GD3.GROUND_Y - 44);
    ctx.lineTo(x, GD3.GROUND_Y);
    ctx.stroke();
  }
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-20, GD3.GROUND_Y - 34);
  ctx.lineTo(GD3.W + 20, GD3.GROUND_Y - 34);
  ctx.stroke();
  if (stageIndex <= 1) {
    const bx = ((900 - scroll * 0.6) % (GD3.W + 700) + GD3.W + 700) % (GD3.W + 700) - 350;
    ctx.fillStyle = night ? '#3a1f16' : '#a33d2a';
    ctx.fillRect(bx, GD3.GROUND_Y - 150, 190, 150);
    ctx.fillStyle = night ? '#2a160f' : '#7e2c1d';
    ctx.beginPath();
    ctx.moveTo(bx - 14, GD3.GROUND_Y - 150);
    ctx.lineTo(bx + 95, GD3.GROUND_Y - 225);
    ctx.lineTo(bx + 204, GD3.GROUND_Y - 150);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f7d774';
    ctx.fillRect(bx + 74, GD3.GROUND_Y - 90, 42, 90);
  }
};

// --- entities ---------------------------------------------------------------
GD3.drawTurkey = function (ctx, world) {
  const p = world.player;
  const blink = p.invulnT > 0 && Math.floor(world.tick / 4) % 2 === 0;
  if (blink) return; // invulnerability blink
  const squashY = 1 + p.squash;
  const squashX = 1 - p.squash * 0.7;
  const cx = p.x + p.w / 2;
  const feetY = GD3.GROUND_Y;
  const legSwing = p.grounded ? Math.sin(p.runPhase * 2.2) * 7 : 4;
  ctx.save();
  ctx.translate(cx, feetY);
  ctx.scale(squashX, squashY);
  if (world.shield) {
    ctx.strokeStyle = 'rgba(255,217,77,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -34, 52, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Legs.
  ctx.strokeStyle = '#e8862e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-8, -14);
  ctx.lineTo(-8 + legSwing, 0);
  ctx.moveTo(8, -14);
  ctx.lineTo(8 - legSwing, 0);
  ctx.stroke();
  // Tail feathers (fan).
  ctx.fillStyle = '#8a5a2b';
  for (let i = -2; i <= 2; i++) {
    ctx.save();
    ctx.rotate(i * 0.32);
    ctx.beginPath();
    ctx.ellipse(-26, -44, 9, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Body.
  ctx.fillStyle = '#a06a35';
  ctx.beginPath();
  ctx.ellipse(0, -30, 30, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c98d4b';
  ctx.beginPath();
  ctx.ellipse(2, -26, 22, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wing.
  const wingFlap = p.grounded ? Math.sin(p.runPhase * 2.2) * 4 : -12;
  ctx.fillStyle = '#7d4f24';
  ctx.beginPath();
  ctx.ellipse(-4, -30 + wingFlap * 0.4, 16, 10, -0.4, 0, Math.PI * 2);
  ctx.fill();
  // Head + beak + wattle + eye.
  ctx.fillStyle = '#e8dcc8';
  ctx.beginPath();
  ctx.arc(24, -56, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8862e';
  ctx.beginPath();
  ctx.moveTo(34, -58);
  ctx.lineTo(48, -54);
  ctx.lineTo(34, -50);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d43d2a';
  ctx.beginPath();
  ctx.ellipse(30, -46, 4, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(27, -59, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

GD3.drawFarmer = function (ctx, world) {
  // Farmer closes in as proximity rises: 320px behind at 0%, 80px at 100%.
  const fx = world.player.x - 320 + world.farmer * 2.4;
  if (fx < -90) return;
  const feetY = GD3.GROUND_Y;
  const bob = Math.sin(world.tick * 0.25) * 3;
  ctx.save();
  ctx.translate(fx, feetY + bob);
  // Pitchfork.
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(34, -96);
  ctx.lineTo(44, -6);
  ctx.stroke();
  ctx.strokeStyle = '#c9c9c9';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(28, -108);
  ctx.lineTo(28, -92);
  ctx.moveTo(34, -110);
  ctx.lineTo(34, -92);
  ctx.moveTo(40, -108);
  ctx.lineTo(40, -92);
  ctx.stroke();
  // Body: overalls + shirt.
  ctx.fillStyle = '#3f6fb5';
  ctx.fillRect(-16, -58, 34, 58);
  ctx.fillStyle = '#c94f38';
  ctx.fillRect(-16, -58, 34, 22);
  // Head + hat.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(2, -72, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a6d3b';
  ctx.fillRect(-14, -92, 32, 8);
  ctx.fillRect(-8, -106, 20, 16);
  // Legs running.
  ctx.strokeStyle = '#2e4a6b';
  ctx.lineWidth = 5;
  const sw = Math.sin(world.tick * 0.3) * 9;
  ctx.beginPath();
  ctx.moveTo(-8, -6);
  ctx.lineTo(-8 + sw, 0);
  ctx.moveTo(8, -6);
  ctx.lineTo(8 - sw, 0);
  ctx.stroke();
  ctx.restore();
};

GD3.drawObstacle = function (ctx, ob, tick) {
  const x = ob.x;
  const y = ob.y;
  if (ob.type === 'fence') {
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(x, y, 8, ob.h);
    ctx.fillRect(x + ob.w - 8, y, 8, ob.h);
    ctx.fillRect(x, y + 8, ob.w, 7);
    ctx.fillRect(x, y + 26, ob.w, 7);
  } else if (ob.type === 'hay') {
    ctx.fillStyle = '#d9a83e';
    ctx.beginPath();
    ctx.ellipse(x + ob.w / 2, y + ob.h - 12, ob.w / 2, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a67c22';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(x + ob.w / 2 + i * 12, y + 6);
      ctx.lineTo(x + ob.w / 2 + i * 12, y + ob.h - 8);
      ctx.stroke();
    }
  } else if (ob.type === 'puddle') {
    ctx.fillStyle = '#5a8fd0';
    ctx.beginPath();
    ctx.ellipse(x + ob.w / 2, y + ob.h - 6, ob.w / 2, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(x + ob.w / 2 - 12, y + ob.h - 7, 18, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (ob.type === 'oven') {
    ctx.fillStyle = '#4a4a52';
    ctx.fillRect(x, y, ob.w, ob.h);
    ctx.fillStyle = '#2c2c32';
    ctx.fillRect(x + 8, y + 10, ob.w - 16, 34);
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.ellipse(x + ob.w / 2, y + 27, 16, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#888';
    ctx.fillRect(x + 8, y + 52, ob.w - 16, 8);
    ctx.fillStyle = '#ff5a4d';
    ctx.beginPath();
    ctx.arc(x + 16, y + 56, 3, 0, Math.PI * 2);
    ctx.arc(x + 30, y + 56, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (ob.type === 'pumpkin') {
    const roll = tick * 0.12;
    ctx.save();
    ctx.translate(x + ob.w / 2, y + ob.h / 2);
    ctx.rotate(roll % (Math.PI * 2));
    ctx.fillStyle = '#e8862e';
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b45f16';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#3f7a2e';
    ctx.fillRect(x + ob.w / 2 - 3, y - 6, 6, 10);
  } else if (ob.type === 'knife') {
    ctx.save();
    ctx.translate(x + ob.w / 2, y + 10);
    ctx.rotate(0.12);
    ctx.fillStyle = '#d7dde6';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(10, 26);
    ctx.lineTo(0, 52);
    ctx.lineTo(-10, 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5a4632';
    ctx.fillRect(-5, 50, 10, 14);
    ctx.restore();
  } else if (ob.type === 'dog') {
    const bob = Math.sin(tick * 0.35) * 3;
    ctx.fillStyle = '#8a6d4b';
    ctx.fillRect(x + 6, y + 14 + bob, 52, 24);
    ctx.fillRect(x + 44, y + 2 + bob, 24, 18);
    ctx.fillStyle = '#6b4f33';
    ctx.beginPath();
    ctx.moveTo(x + 44, y + 4 + bob);
    ctx.lineTo(x + 36, y - 4 + bob);
    ctx.lineTo(x + 52, y + 2 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(x + 62, y + 8 + bob, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5a3d24';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 38);
    ctx.lineTo(x + 4, y + 46);
    ctx.moveTo(x + 52, y + 38);
    ctx.lineTo(x + 60, y + 46);
    ctx.stroke();
    ctx.strokeStyle = '#d43d2a';
    ctx.beginPath();
    ctx.moveTo(x + 60, y + 44 + bob);
    ctx.lineTo(x + 74, y + 44 + bob);
    ctx.stroke();
  } else if (ob.type === 'clothesline') {
    ctx.strokeStyle = '#5a4632';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 4, y + 4);
    ctx.lineTo(x + ob.w + 4, y + 4);
    ctx.stroke();
    ctx.fillStyle = '#e8e4d8';
    ctx.fillRect(x + 8, y + 6, 22, 30);
    ctx.fillStyle = '#7fae4c';
    ctx.fillRect(x + 38, y + 6, 22, 34);
    ctx.fillStyle = '#c94f38';
    ctx.fillRect(x + 68, y + 6, 22, 28);
    ctx.fillStyle = '#8a6d3b';
    ctx.fillRect(x - 4, y, 5, ob.h);
    ctx.fillRect(x + ob.w - 1, y, 5, ob.h);
  }
};

GD3.drawKnifeFall = function (ctx, k) {
  // Telegraph while t > 0: shadow on the ground + glint + "!" above the spot.
  const gx = k.targetX;
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(gx, GD3.GROUND_Y + 4, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  if (k.t > 0) {
    ctx.fillStyle = '#d43d2a';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', gx, GD3.GROUND_Y - 120);
    ctx.fillStyle = '#fff8d0';
    ctx.beginPath();
    ctx.arc(gx, 120 + Math.sin(k.t * 20) * 6, 7, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.save();
    ctx.translate(k.x, k.y);
    ctx.rotate(0.12);
    ctx.fillStyle = '#d7dde6';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(10, 26);
    ctx.lineTo(0, 52);
    ctx.lineTo(-10, 26);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
};

GD3.drawPickup = function (ctx, pk, tick) {
  const bob = Math.sin(tick * 0.08 + pk.x * 0.01) * 4;
  const y = pk.y + bob;
  if (pk.type === 'corn') {
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.ellipse(pk.x, y, 9, 16, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f7a2e';
    ctx.fillRect(pk.x - 2, y - 22, 4, 8);
  } else if (pk.type === 'pie') {
    ctx.fillStyle = '#b45f16';
    ctx.beginPath();
    ctx.arc(pk.x, y, 15, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#e8a33d';
    ctx.fillRect(pk.x - 15, y - 2, 30, 5);
  } else if (pk.type === 'heart') {
    ctx.fillStyle = '#e84a5f';
    ctx.beginPath();
    ctx.arc(pk.x - 6, y - 3, 8, 0, Math.PI * 2);
    ctx.arc(pk.x + 6, y - 3, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(pk.x - 13, y - 1);
    ctx.lineTo(pk.x, y + 12);
    ctx.lineTo(pk.x + 13, y - 1);
    ctx.closePath();
    ctx.fill();
  } else if (pk.type === 'gravy') {
    ctx.fillStyle = '#8a6d3b';
    ctx.fillRect(pk.x - 10, y - 12, 20, 18);
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(pk.x, y - 16, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (pk.type === 'feather') {
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.ellipse(pk.x, y, 7, 16, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c9a227';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pk.x, y - 14);
    ctx.lineTo(pk.x, y + 14);
    ctx.stroke();
  }
};

// --- HUD + screens ----------------------------------------------------------
GD3.drawHUD = function (ctx, world, screen, ui) {
  const p = world.player;
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(16, 14, 300, 96);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('SCORE ' + Math.floor(world.score), 28, 48);
  ctx.font = '20px sans-serif';
  ctx.fillText(Math.floor(world.distance) + ' m  ·  ' + GD3.stageName(world.distance), 28, 78);
  if (world.combo >= 2) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('COMBO x' + (world.combo >= 6 ? 3 : 2), 28, 102);
  }
  // Hearts.
  for (let i = 0; i < GD3.CFG.hearts.max; i++) {
    ctx.fillStyle = i < world.hearts ? '#e84a5f' : 'rgba(255,255,255,0.25)';
    const hx = 340 + i * 34;
    const hy = 34;
    ctx.beginPath();
    ctx.arc(hx - 6, hy - 3, 8, 0, Math.PI * 2);
    ctx.arc(hx + 6, hy - 3, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx - 13, hy - 1);
    ctx.lineTo(hx, hy + 12);
    ctx.lineTo(hx + 13, hy - 1);
    ctx.closePath();
    ctx.fill();
  }
  // Farmer bar (top right).
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(GD3.W - 316, 14, 300, 54);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('FARMER', GD3.W - 304, 36);
  ctx.fillStyle = '#3a2a1a';
  ctx.fillRect(GD3.W - 216, 22, 190, 16);
  ctx.fillStyle = world.farmer > 70 ? '#e84a3f' : '#e8862e';
  ctx.fillRect(GD3.W - 216, 22, 190 * (world.farmer / 100), 16);
  // Progress bar (bottom).
  const prog = Math.min(1, world.distance / GD3.CFG.finishMeters);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(16, GD3.H - 30, GD3.W - 32, 14);
  ctx.fillStyle = '#7fae4c';
  ctx.fillRect(16, GD3.H - 30, (GD3.W - 32) * prog, 14);
  ctx.fillStyle = '#fff';
  ctx.font = '13px sans-serif';
  ctx.fillText('HOME', GD3.W - 64, GD3.H - 34);
  // Stage banner.
  if (ui.banner) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(GD3.W / 2 - 260, 130, 520, 64);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(ui.banner, GD3.W / 2, 174);
    ctx.textAlign = 'left';
  }
  // Slow-mo + shield indicators.
  if (world.slowT > 0) {
    ctx.fillStyle = '#7fb8ff';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('SLOW-MO ' + world.slowT.toFixed(1) + 's', 28, 132);
  }
  if (world.shield) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('SHIELD', 28, 156);
  }
  // Persistent control hints (first ~20s of a run).
  if (screen === 'play' && world.elapsed < 20) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(GD3.W / 2 - 330, GD3.H - 84, 660, 40);
    ctx.fillStyle = '#fff';
    ctx.font = '17px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SPACE / click = jump (x2)    DOWN = slide    P = pause    M = mute', GD3.W / 2, GD3.H - 58);
    ctx.textAlign = 'left';
  }
  void p;
};

GD3.drawTitle = function (ctx, world, ui) {
  ctx.fillStyle = 'rgba(20,16,8,0.55)';
  ctx.fillRect(0, 0, GD3.W, GD3.H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('GOBBLE DASH 3', GD3.W / 2, 210);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('The Great Turkey Escape', GD3.W / 2, 258);
  ctx.font = '20px sans-serif';
  ctx.fillText('Thanksgiving is coming. The farmer is coming faster. Run 1000 m home.', GD3.W / 2, 306);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillRect(GD3.W / 2 - 330, 350, 660, 190);
  ctx.fillStyle = '#222';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('HOW TO PLAY', GD3.W / 2, 382);
  ctx.font = '18px sans-serif';
  ctx.fillText('SPACE / click / UP — jump (press again mid-air for a double jump)', GD3.W / 2, 414);
  ctx.fillText('DOWN / S — slide under the clothesline', GD3.W / 2, 442);
  ctx.fillText('Jump the fences, hay, ovens, pumpkins and dogs. Grab corn & pie.', GD3.W / 2, 470);
  ctx.fillText('Gravy = shield. Golden feather = slow motion. Heart = +1 life.', GD3.W / 2, 498);
  ctx.fillText('P — pause    M — mute', GD3.W / 2, 526);
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(ui.blink ? 'PRESS SPACE TO RUN' : '', GD3.W / 2, 600);
  ctx.fillStyle = '#fff';
  ctx.font = '17px sans-serif';
  const best = ui.best || 0;
  if (best > 0) ctx.fillText('Best score: ' + Math.floor(best), GD3.W / 2, 640);
  ctx.textAlign = 'left';
};

GD3.drawPaused = function (ctx) {
  ctx.fillStyle = 'rgba(20,16,8,0.6)';
  ctx.fillRect(0, 0, GD3.W, GD3.H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText('PAUSED', GD3.W / 2, 380);
  ctx.font = '20px sans-serif';
  ctx.fillText('Press P to resume — SPACE to restart', GD3.W / 2, 424);
  ctx.textAlign = 'left';
};

GD3.drawOver = function (ctx, world, ui) {
  ctx.fillStyle = 'rgba(20,16,8,0.62)';
  ctx.fillRect(0, 0, GD3.W, GD3.H);
  ctx.textAlign = 'center';
  if (world.escaped) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 58px sans-serif';
    ctx.fillText('ESCAPED!', GD3.W / 2, 300);
    ctx.fillStyle = '#fff';
    ctx.font = '30px sans-serif';
    ctx.fillText('The turkey made it home for Thanksgiving — as a guest, not dinner.', GD3.W / 2, 348);
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('GRADE ' + (ui.grade || 'A'), GD3.W / 2, 420);
  } else {
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 58px sans-serif';
    ctx.fillText('CAUGHT!', GD3.W / 2, 300);
    ctx.fillStyle = '#fff';
    ctx.font = '24px sans-serif';
    const d = world.death;
    const why = d ? (d.cause === 'farmer' ? 'The farmer caught up with you.' : 'Out of hearts' + (d.obstacle ? ' — the ' + d.obstacle + ' got you.' : '.')) : 'The farmer caught up with you.';
    ctx.fillText(why, GD3.W / 2, 348);
    if (d) ctx.fillText('Fell at ' + Math.floor(d.distance) + ' m in the ' + d.stage + ' after ' + d.hitsTaken + ' hits.', GD3.W / 2, 384);
  }
  ctx.fillStyle = '#fff';
  ctx.font = '24px sans-serif';
  ctx.fillText('Score ' + Math.floor(world.score) + '   ·   ' + Math.floor(world.distance) + ' m', GD3.W / 2, 470);
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(ui.blink ? 'PRESS SPACE TO RUN AGAIN' : '', GD3.W / 2, 530);
  ctx.textAlign = 'left';
};
