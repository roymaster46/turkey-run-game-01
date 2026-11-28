// Gobble Dash 5 — the renderer. Everything is vector art on one canvas:
// stages, the turkey, obstacles, knives, pickups, particles, HUD and screens.
// The viewport adapts: on a landscape screen the whole 1280x800 world shows
// (the desktop render); on a portrait screen a camera follows the turkey so
// the game fills the viewport instead of a thin strip, and the HUD, title and
// banners are drawn in screen space so they stay legible. The simulation is
// never consulted for layout — only the world's numbers are drawn.
(function () {
  var GD3 = window.GD3 || (window.GD3 = {});
  var CFG = GD3.CFG;

  function computeView(cssW, cssH, playerX) {
    var worldAspect = CFG.view.w / CFG.view.h;
    var aspect = cssW / cssH;
    if (aspect >= worldAspect) {
      var s = Math.min(cssW / CFG.view.w, cssH / CFG.view.h);
      return {
        scale: s, camX: 0, camY: 0,
        offX: (cssW - CFG.view.w * s) / 2, offY: (cssH - CFG.view.h * s) / 2,
        vw: CFG.view.w, vh: CFG.view.h, portrait: false, cssW: cssW, cssH: cssH
      };
    }
    var sc = cssH / CFG.view.h;
    var visW = cssW / sc;
    var camX = playerX - 40;
    if (camX < 0) camX = 0;
    if (camX > CFG.view.w - visW) camX = CFG.view.w - visW;
    return {
      scale: sc, camX: camX, camY: 0, offX: 0, offY: 0,
      vw: visW, vh: CFG.view.h, portrait: true, cssW: cssW, cssH: cssH
    };
  }

  function stageColors(w) {
    return CFG.stages[w.stageIndex];
  }

  function drawSky(ctx, w, view) {
    var st = stageColors(w);
    var g = ctx.createLinearGradient(0, 0, 0, CFG.view.h);
    g.addColorStop(0, st.skyTop);
    g.addColorStop(1, st.skyBot);
    ctx.fillStyle = g;
    ctx.fillRect(view.camX - 40, 0, view.vw + 80, CFG.view.h);
    // Sun and clouds (day stages only) — fixed to the camera, so they stay
    // in the sky while the world scrolls beneath them. On portrait the HUD
    // owns the top band, so the sun and clouds sit lower, in the empty sky.
    if (w.stageIndex < 3) {
      var sunY = view.portrait ? 210 : 110;
      var sunX = view.portrait ? view.camX + view.vw - 70 : view.camX + view.vw - 130;
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath(); ctx.arc(sunX, sunY, view.portrait ? 34 : 42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      var clouds = view.portrait
        ? [[50, 170, 46], [210, 250, 56], [60, 300, 40]]
        : [[120, 90, 70], [520, 60, 90], [980, 120, 60]];
      for (var c = 0; c < clouds.length; c++) {
        var cx = view.camX + clouds[c][0], cy = clouds[c][1], cr = clouds[c][2];
        ctx.beginPath();
        ctx.ellipse(cx, cy, cr, cr * 0.36, 0, 0, Math.PI * 2);
        ctx.ellipse(cx - cr * 0.5, cy + 8, cr * 0.6, cr * 0.28, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + cr * 0.5, cy + 8, cr * 0.6, cr * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawNightSky(ctx, w, view) {
    if (w.stageIndex !== 3) return;
    var rng = GD3.makeRng(12345);
    ctx.fillStyle = '#ffffff';
    for (var i = 0; i < 70; i++) {
      var sx = rng.range(0, CFG.view.w), sy = rng.range(0, 320), r = rng.range(0.6, 2.0);
      ctx.globalAlpha = 0.4 + rng.next() * 0.6;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f5eeda';
    ctx.beginPath(); ctx.arc(1080, 110, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8ddba';
    ctx.beginPath(); ctx.arc(1064, 98, 10, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(1096, 124, 7, 0, Math.PI * 2); ctx.fill();
    for (var f = 0; f < 24; f++) {
      var fx = (f * 173 + w.distance * 7) % CFG.view.w;
      var fy = 380 + ((f * 61) % 220);
      ctx.fillStyle = '#ffe66d';
      ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(w.elapsed * 2 + f));
      ctx.beginPath(); ctx.arc(fx, fy, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawHills(ctx, w, view) {
    var st = stageColors(w);
    var base = CFG.view.groundY;
    ctx.fillStyle = st.hill;
    ctx.beginPath();
    ctx.moveTo(view.camX - 40, base);
    for (var x = view.camX - 40; x <= view.camX + view.vw + 80; x += 20) {
      var wx = x - w.distance * 0.3 * CFG.view.pxPerM * 0.02;
      var y = base - 60 - 46 * Math.sin(wx * 0.006) - 22 * Math.sin(wx * 0.013 + 2);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(view.camX + view.vw + 80, base);
    ctx.closePath(); ctx.fill();
    // A fence line along the ground, in the midground: posts with two rails,
    // muted so it reads as scenery behind the gameplay, never as an obstacle.
    ctx.fillStyle = st.hill;
    ctx.globalAlpha = 0.55;
    var postGap = 120;
    var firstPost = view.camX - (view.camX % postGap);
    for (var i = 0; i < view.vw / postGap + 2; i++) {
      var px = firstPost + i * postGap;
      ctx.fillRect(px, base - 42, 8, 42);
    }
    ctx.fillRect(view.camX - 40, base - 34, view.vw + 80, 5);
    ctx.fillRect(view.camX - 40, base - 16, view.vw + 80, 5);
    ctx.globalAlpha = 1;
    // Ground.
    ctx.fillStyle = st.ground;
    ctx.fillRect(view.camX - 40, base, view.vw + 80, CFG.view.h - base);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(view.camX - 40, base, view.vw + 80, 6);
    // Scrolling ground dashes.
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    var off = (w.distance * CFG.view.pxPerM) % 90;
    for (var d = -90; d < view.vw + 90; d += 90) {
      ctx.fillRect(view.camX + d - off, base + 34, 44, 5);
    }
  }

  function drawTurkey(ctx, w) {
    var pl = w.player;
    var cx = pl.x + pl.w / 2, feet = pl.y + pl.h;
    var stretch = 1, squash = 1;
    if (!pl.grounded) {
      if (pl.vy < 0) { stretch = 1.08; squash = 0.94; }
      else { stretch = 0.96; squash = 1.05; }
    }
    if (pl.sliding) { stretch = 0.62; squash = 1.25; }
    ctx.save();
    ctx.translate(cx, feet);
    ctx.scale(squash, stretch);
    ctx.translate(-cx, -feet);
    var runPh = pl.grounded && !pl.sliding ? w.elapsed * 14 : 0;
    var legSwing = Math.sin(runPh) * 10;
    // Tail feathers.
    var tailCols = ['#a34d1f', '#c96a1e', '#8a5a2b', '#d98a2b', '#a34d1f'];
    for (var i = 0; i < 5; i++) {
      var a = -0.9 + i * 0.45;
      ctx.save();
      ctx.translate(cx - 22, pl.y + 22);
      ctx.rotate(a);
      ctx.fillStyle = tailCols[i];
      ctx.beginPath(); ctx.ellipse(-16, 0, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // Legs.
    ctx.strokeStyle = '#e8862a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 8, pl.y + pl.h - 6); ctx.lineTo(cx - 8 + legSwing, feet);
    ctx.moveTo(cx + 8, pl.y + pl.h - 6); ctx.lineTo(cx + 8 - legSwing, feet);
    ctx.stroke();
    // Body.
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath(); ctx.ellipse(cx, pl.y + pl.h * 0.55, 26, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a06a35';
    ctx.beginPath(); ctx.ellipse(cx + 4, pl.y + pl.h * 0.55, 18, 15, 0, 0, Math.PI * 2); ctx.fill();
    // Wing.
    ctx.fillStyle = '#6e4520';
    ctx.beginPath(); ctx.ellipse(cx - 4, pl.y + pl.h * 0.5, 14, 9, -0.4, 0, Math.PI * 2); ctx.fill();
    // Head.
    ctx.fillStyle = '#a06a35';
    ctx.beginPath(); ctx.arc(cx + 20, pl.y + 12, 13, 0, Math.PI * 2); ctx.fill();
    // Beak + wattle.
    ctx.fillStyle = '#f08c1e';
    ctx.beginPath(); ctx.moveTo(cx + 30, pl.y + 10); ctx.lineTo(cx + 42, pl.y + 15); ctx.lineTo(cx + 30, pl.y + 19); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d23b2e';
    ctx.beginPath(); ctx.ellipse(cx + 28, pl.y + 22, 4, 7, 0.3, 0, Math.PI * 2); ctx.fill();
    // Eye.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx + 23, pl.y + 8, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath(); ctx.arc(cx + 25, pl.y + 8, 2.2, 0, Math.PI * 2); ctx.fill();
    // Shield shimmer.
    if (w.shield) {
      ctx.strokeStyle = 'rgba(127,212,255,0.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, pl.y + pl.h / 2, 40, 0, Math.PI * 2); ctx.stroke();
    }
    // Invulnerability blink.
    if (w.invulnT > 0 && Math.floor(w.elapsed * 12) % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.ellipse(cx, pl.y + pl.h * 0.55, 26, 22, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawObstacle(ctx, w, ob) {
    var gy = CFG.view.groundY;
    if (ob.type === 'fence') {
      ctx.fillStyle = '#7a4a21';
      ctx.fillRect(ob.x + 4, ob.y, 8, ob.h);
      ctx.fillRect(ob.x + ob.w - 12, ob.y, 8, ob.h);
      ctx.fillStyle = '#96602c';
      ctx.fillRect(ob.x, ob.y + 8, ob.w, 7);
      ctx.fillRect(ob.x, ob.y + 28, ob.w, 7);
    } else if (ob.type === 'hay') {
      ctx.fillStyle = '#e0a92e';
      ctx.beginPath(); ctx.ellipse(ob.x + ob.w / 2, ob.y + ob.h / 2, ob.w / 2, ob.h / 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#b9821a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(ob.x + ob.w / 2, ob.y + ob.h / 2, ob.w / 2 - 8, ob.h / 2 - 6, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ob.x + 12, ob.y + 10); ctx.lineTo(ob.x + ob.w - 12, ob.y + ob.h - 10); ctx.stroke();
    } else if (ob.type === 'puddle') {
      ctx.fillStyle = '#4a90d9';
      ctx.beginPath(); ctx.ellipse(ob.x + ob.w / 2, ob.y + ob.h / 2, ob.w / 2, ob.h / 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.ellipse(ob.x + ob.w / 2 - 12, ob.y + ob.h / 2 - 2, 18, 3, 0, 0, Math.PI * 2); ctx.fill();
    } else if (ob.type === 'oven') {
      ctx.fillStyle = '#5c5c66';
      ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
      ctx.fillStyle = '#2e2e33';
      ctx.fillRect(ob.x + 10, ob.y + 22, ob.w - 20, ob.h - 32);
      ctx.fillStyle = '#ff9a3c';
      ctx.fillRect(ob.x + 16, ob.y + 30, ob.w - 32, 8);
      ctx.fillStyle = '#c8c8d0';
      ctx.beginPath(); ctx.arc(ob.x + 18, ob.y + 12, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ob.x + 34, ob.y + 12, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,154,60,0.7)'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ob.x + 12, ob.y - 4); ctx.quadraticCurveTo(ob.x + 20, ob.y - 16, ob.x + 28, ob.y - 4);
      ctx.moveTo(ob.x + 44, ob.y - 4); ctx.quadraticCurveTo(ob.x + 52, ob.y - 16, ob.x + 60, ob.y - 4);
      ctx.stroke();
    } else if (ob.type === 'pumpkin') {
      var rot = (w.elapsed * 3 + ob.x * 0.02) % (Math.PI * 2);
      ctx.save();
      ctx.translate(ob.x + ob.w / 2, ob.y + ob.h / 2);
      ctx.rotate(rot);
      ctx.fillStyle = '#e8721c';
      ctx.beginPath(); ctx.ellipse(0, 0, ob.w / 2, ob.h / 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#b85a12'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, ob.w / 4, ob.h / 2 - 2, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#3e7a2e';
      ctx.fillRect(-3, -ob.h / 2 - 6, 6, 10);
      ctx.restore();
    } else if (ob.type === 'dog') {
      var leg = Math.sin(w.elapsed * 18) * 6;
      ctx.fillStyle = '#7a4a21';
      ctx.beginPath(); ctx.ellipse(ob.x + ob.w / 2, ob.y + 22, 32, 18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ob.x + ob.w - 8, ob.y + 10, 13, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(ob.x + 6, ob.y + 6, 8, 14, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ob.x + 12, ob.y + 34); ctx.lineTo(ob.x + 12 + leg, ob.y + ob.h);
      ctx.moveTo(ob.x + 52, ob.y + 34); ctx.lineTo(ob.x + 52 - leg, ob.y + ob.h);
      ctx.stroke();
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(ob.x + 4, ob.y + 16); ctx.quadraticCurveTo(ob.x - 12, ob.y + 4, ob.x - 4, ob.y - 6); ctx.stroke();
    } else if (ob.type === 'clothesline') {
      ctx.strokeStyle = '#5a3d1e'; ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(ob.x + 4, CFG.view.groundY); ctx.lineTo(ob.x + 4, ob.y);
      ctx.moveTo(ob.x + ob.w - 4, CFG.view.groundY); ctx.lineTo(ob.x + ob.w - 4, ob.y);
      ctx.stroke();
      ctx.strokeStyle = '#3d2c14'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ob.x, ob.y + 4); ctx.lineTo(ob.x + ob.w, ob.y + 4); ctx.stroke();
      var cols = ['#ffffff', '#3fae5a', '#d23b2e'];
      for (var i = 0; i < 3; i++) {
        ctx.fillStyle = cols[i];
        ctx.fillRect(ob.x + 14 + i * 28, ob.y + 4, 20, 26);
      }
    } else if (ob.type === 'knife') {
      ctx.save();
      ctx.translate(ob.x + ob.w / 2, ob.y + ob.h);
      ctx.rotate(0.35);
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-6, -44); ctx.lineTo(0, -58); ctx.lineTo(6, -44); ctx.lineTo(6, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5a3d1e';
      ctx.fillRect(-7, -14, 14, 14);
      ctx.restore();
    }
  }

  function drawKnifeThreat(ctx, w, view) {
    var k = CFG.knife;
    for (var i = 0; i < w.knives.length; i++) {
      var kn = w.knives[i];
      var lx = kn.targetX;
      var onScreen = lx >= view.camX - 20 && lx <= view.camX + view.vw + 20;
      var sx = onScreen ? lx : (lx < view.camX ? view.camX + 26 : view.camX + view.vw - 26);
      // Ground shadow at the landing zone (clamped to the visible window).
      ctx.fillStyle = 'rgba(210,40,30,0.45)';
      ctx.beginPath(); ctx.ellipse(sx, CFG.view.groundY + 4, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
      // Big warning mark.
      ctx.fillStyle = '#d2281e';
      ctx.font = 'bold 44px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillText('!', sx, CFG.view.groundY - 84);
      if (!onScreen) {
        ctx.font = 'bold 30px sans-serif';
        ctx.fillText(lx < view.camX ? '◀' : '▶', sx, CFG.view.groundY - 44);
      }
      // The blade itself, descending.
      var by = kn.state === 'telegraph' ? kn.y : kn.y;
      ctx.save();
      ctx.translate(sx, by + 32);
      ctx.globalAlpha = kn.state === 'telegraph' ? 0.45 : 1;
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-6, -30); ctx.lineTo(0, -42); ctx.lineTo(6, -30); ctx.lineTo(6, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5a3d1e';
      ctx.fillRect(-7, -10, 14, 10);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  function drawPickup(ctx, w, pk) {
    if (pk.kind === 'corn') {
      ctx.fillStyle = '#f2c230';
      ctx.beginPath(); ctx.ellipse(pk.x + 14, pk.y + 14, 9, 13, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3e7a2e';
      ctx.fillRect(pk.x + 10, pk.y + 24, 8, 6);
    } else if (pk.kind === 'pie') {
      ctx.fillStyle = '#b06a2e';
      ctx.beginPath(); ctx.arc(pk.x + 14, pk.y + 14, 13, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a4d1c'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(pk.x + 4, pk.y + 8); ctx.lineTo(pk.x + 24, pk.y + 20); ctx.moveTo(pk.x + 24, pk.y + 8); ctx.lineTo(pk.x + 4, pk.y + 20); ctx.stroke();
    } else if (pk.kind === 'gravy') {
      ctx.fillStyle = '#3f7fd9';
      ctx.beginPath(); ctx.arc(pk.x + 14, pk.y + 14, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('S', pk.x + 14, pk.y + 15);
    } else if (pk.kind === 'feather') {
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath(); ctx.ellipse(pk.x + 14, pk.y + 14, 6, 14, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,210,62,0.35)';
      ctx.beginPath(); ctx.arc(pk.x + 14, pk.y + 14, 20, 0, Math.PI * 2); ctx.fill();
    } else if (pk.kind === 'heart') {
      ctx.fillStyle = '#e63946';
      ctx.beginPath();
      ctx.moveTo(pk.x + 14, pk.y + 24);
      ctx.bezierCurveTo(pk.x + 2, pk.y + 12, pk.x + 6, pk.y + 2, pk.x + 14, pk.y + 10);
      ctx.bezierCurveTo(pk.x + 22, pk.y + 2, pk.x + 26, pk.y + 12, pk.x + 14, pk.y + 24);
      ctx.fill();
    }
  }

  function drawParticles(ctx, w) {
    for (var i = 0; i < w.particles.length; i++) {
      var pt = w.particles[i];
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawFarmer(ctx, w, view) {
    // The farmer closes in from behind as his bar fills: 320 px behind at 0%
    // down to 80 px at 100%. He is decorative — the hearts run out first.
    if (w.farmer <= 0) return;
    var fx = w.player.x - 320 + (w.farmer / 100) * 240;
    if (fx < view.camX - 80) return;
    var fy = CFG.view.groundY;
    ctx.fillStyle = '#3b5a8a';
    ctx.fillRect(fx, fy - 78, 34, 52);
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath(); ctx.arc(fx + 17, fy - 88, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(fx + 2, fy - 104, 30, 8);
    ctx.fillRect(fx + 10, fy - 114, 14, 12);
    ctx.strokeStyle = '#2e2e33'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fx + 8, fy - 26); ctx.lineTo(fx + 4, fy);
    ctx.moveTo(fx + 26, fy - 26); ctx.lineTo(fx + 30, fy);
    ctx.stroke();
  }

  function drawHudWorld(ctx, w, view) {
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 4;
    ctx.font = 'bold 28px sans-serif';
    ctx.strokeText('SCORE ' + Math.floor(w.score), 24, 40);
    ctx.fillText('SCORE ' + Math.floor(w.score), 24, 40);
    ctx.font = '20px sans-serif';
    ctx.strokeText(Math.floor(w.distance) + ' m · ' + GD3.stageName(w.distance), 24, 68);
    ctx.fillText(Math.floor(w.distance) + ' m · ' + GD3.stageName(w.distance), 24, 68);
    if (w.combo > 1) {
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 22px sans-serif';
      ctx.strokeText('COMBO ×' + w.combo, 24, 96);
      ctx.fillText('COMBO ×' + w.combo, 24, 96);
    }
    for (var h = 0; h < CFG.hearts; h++) {
      var hx = 30 + h * 34, hy = 112;
      ctx.fillStyle = h < w.hearts ? '#e63946' : 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.moveTo(hx, hy + 10);
      ctx.bezierCurveTo(hx - 10, hy, hx - 6, hy - 8, hx, hy - 2);
      ctx.bezierCurveTo(hx + 6, hy - 8, hx + 10, hy, hx, hy + 10);
      ctx.fill();
    }
    if (w.shield) {
      ctx.fillStyle = '#7fd4ff';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('SHIELD', 24, 140);
    }
    if (w.slowmoT > 0) {
      ctx.fillStyle = '#7fd4ff';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('SLOW-MO', 110, 140);
    }
    // Farmer bar, top right.
    var bw = 220, bx = CFG.view.w - bw - 24, by = 24;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(bx, by, bw, 20);
    ctx.fillStyle = '#d23b2e';
    ctx.fillRect(bx, by, bw * (w.farmer / 100), 20);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, 20);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('FARMER', bx + bw / 2, by + 15);
    // Progress bar, bottom, with HOME marker.
    var pbY = CFG.view.h - 26, pbX = 24, pbW = CFG.view.w - 48;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(pbX, pbY, pbW, 10);
    ctx.fillStyle = '#8dff6e';
    ctx.fillRect(pbX, pbY, pbW * (w.distance / CFG.view.finishM), 10);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'right';
    ctx.fillText('HOME', pbX + pbW, pbY - 4);
    ctx.textAlign = 'left';
    // Stage banner.
    if (w.bannerT > 0) {
      ctx.globalAlpha = Math.min(1, w.bannerT);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 44px sans-serif'; ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 6;
      ctx.strokeText(w.bannerText, CFG.view.w / 2, 200);
      ctx.fillText(w.bannerText, CFG.view.w / 2, 200);
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';
    }
  }

  function drawHudScreen(ctx, w, view, touch) {
    // Portrait: HUD in screen space, always on screen and legible.
    var W = view.cssW, H = view.cssH;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 4;
    ctx.font = 'bold 24px sans-serif';
    ctx.strokeText('SCORE ' + Math.floor(w.score), 16, 34);
    ctx.fillText('SCORE ' + Math.floor(w.score), 16, 34);
    ctx.font = '18px sans-serif';
    ctx.strokeText(Math.floor(w.distance) + ' m · ' + GD3.stageName(w.distance), 16, 60);
    ctx.fillText(Math.floor(w.distance) + ' m · ' + GD3.stageName(w.distance), 16, 60);
    if (w.combo > 1) {
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 20px sans-serif';
      ctx.strokeText('COMBO ×' + w.combo, 16, 86);
      ctx.fillText('COMBO ×' + w.combo, 16, 86);
    }
    for (var h = 0; h < CFG.hearts; h++) {
      var hx = 22 + h * 30, hy = 100;
      ctx.fillStyle = h < w.hearts ? '#e63946' : 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.moveTo(hx, hy + 9);
      ctx.bezierCurveTo(hx - 9, hy, hx - 5, hy - 7, hx, hy - 2);
      ctx.bezierCurveTo(hx + 5, hy - 7, hx + 9, hy, hx, hy + 9);
      ctx.fill();
    }
    // Farmer bar under the pause button (top right).
    var bw = Math.min(180, W * 0.42), bx = W - bw - 16, by = 72;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(bx, by, bw, 16);
    ctx.fillStyle = '#d23b2e';
    ctx.fillRect(bx, by, bw * (w.farmer / 100), 16);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, 16);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('FARMER', bx + bw / 2, by + 13);
    ctx.textAlign = 'left';
    // Progress bar at the very bottom.
    var pbY = H - 18, pbX = 16, pbW = W - 32;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(pbX, pbY, pbW, 8);
    ctx.fillStyle = '#8dff6e';
    ctx.fillRect(pbX, pbY, pbW * (w.distance / CFG.view.finishM), 8);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'right';
    ctx.fillText('HOME', pbX + pbW, pbY - 4);
    ctx.textAlign = 'left';
    if (w.bannerT > 0) {
      ctx.globalAlpha = Math.min(1, w.bannerT);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 30px sans-serif'; ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 5;
      ctx.strokeText(w.bannerText, W / 2, H * 0.3);
      ctx.fillText(w.bannerText, W / 2, H * 0.3);
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';
    }
  }

  function drawTitle(ctx, w, view, ui) {
    var cx = view.portrait ? view.cssW / 2 : CFG.view.w / 2;
    var top = view.portrait ? view.cssH * 0.16 : 150;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fff6dd';
    ctx.strokeStyle = 'rgba(90,40,0,0.55)'; ctx.lineWidth = 8;
    var titleSize = view.portrait ? 44 : 84;
    ctx.font = 'bold ' + titleSize + 'px sans-serif';
    ctx.strokeText('GOBBLE DASH 5', cx, top);
    ctx.fillText('GOBBLE DASH 5', cx, top);
    ctx.fillStyle = '#ffe9b8';
    ctx.font = (view.portrait ? 18 : 26) + 'px sans-serif';
    ctx.fillText('The Great Turkey Escape', cx, top + (view.portrait ? 30 : 44));
    // HOW TO PLAY box — sized to the visible window on portrait.
    var bw = view.portrait ? Math.min(340, view.cssW - 32) : 560;
    var bx = cx - bw / 2;
    var by = top + (view.portrait ? 52 : 84);
    var bh = view.portrait ? 150 : 168;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold ' + (view.portrait ? 17 : 22) + 'px sans-serif';
    ctx.fillText('HOW TO PLAY', cx, by + 32);
    ctx.fillStyle = '#ffffff';
    ctx.font = (view.portrait ? 15 : 19) + 'px sans-serif';
    var lines = view.portrait
      ? ['Tap the game to JUMP — tap again', 'mid-air for a DOUBLE JUMP.', 'Hold SLIDE to duck the clothesline.', 'Dodge the oven, the dog, the knife.', 'Grab corn and pie. Outrun the farmer!']
      : ['SPACE / click to JUMP — again mid-air for a DOUBLE JUMP.', 'Hold DOWN to SLIDE under the clothesline.', 'Dodge the oven, the dog and the falling knife.', 'Grab corn and pie for combos. Outrun the farmer!'];
    for (var i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], cx, by + 60 + i * (view.portrait ? 20 : 24));
    }
    // Blinking run prompt.
    if (Math.floor(w.elapsed * 2) % 2 === 0) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold ' + (view.portrait ? 20 : 28) + 'px sans-serif';
      ctx.fillText(ui.touch ? 'TAP TO RUN' : 'PRESS SPACE TO RUN', cx, by + bh + 44);
    }
    if (ui.best > 0) {
      ctx.fillStyle = '#ffe9b8';
      ctx.font = (view.portrait ? 15 : 19) + 'px sans-serif';
      ctx.fillText('BEST SCORE ' + ui.best, cx, by + bh + 76);
    }
    ctx.textAlign = 'left';
  }

  function drawOver(ctx, w, view, ui) {
    var cx = view.portrait ? view.cssW / 2 : CFG.view.w / 2;
    var cy = view.portrait ? view.cssH * 0.3 : 300;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, view.cssW, view.cssH);
    ctx.textAlign = 'center';
    if (w.escaped) {
      ctx.fillStyle = '#8dff6e';
      ctx.font = 'bold ' + (view.portrait ? 44 : 72) + 'px sans-serif';
      ctx.fillText('ESCAPED!', cx, cy);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold ' + (view.portrait ? 26 : 36) + 'px sans-serif';
      ctx.fillText('GRADE ' + (w.grade || 'B'), cx, cy + 52);
    } else {
      ctx.fillStyle = '#ff5a4e';
      ctx.font = 'bold ' + (view.portrait ? 44 : 72) + 'px sans-serif';
      ctx.fillText('CAUGHT!', cx, cy);
      ctx.fillStyle = '#ffffff';
      ctx.font = (view.portrait ? 18 : 24) + 'px sans-serif';
      var cause = w.death === 'farmer' ? 'The farmer caught you!' : 'Done in by the ' + (w.death || 'farm') + '!';
      ctx.fillText(cause, cx, cy + 48);
    }
    ctx.fillStyle = '#ffe9b8';
    ctx.font = (view.portrait ? 17 : 22) + 'px sans-serif';
    ctx.fillText('Score ' + Math.floor(w.score) + ' · ' + Math.floor(w.distance) + ' m · ' + GD3.stageName(w.distance), cx, cy + 92);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold ' + (view.portrait ? 18 : 24) + 'px sans-serif';
    if (Math.floor(w.elapsed * 2) % 2 === 0) {
      ctx.fillText(ui.touch ? 'TAP TO RUN AGAIN' : 'PRESS ENTER TO RUN AGAIN', cx, cy + 136);
    }
    ctx.textAlign = 'left';
  }

  function drawPaused(ctx, view, ui) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, view.cssW, view.cssH);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold ' + (view.portrait ? 40 : 64) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', view.cssW / 2, view.cssH * 0.4);
    ctx.font = (view.portrait ? 16 : 22) + 'px sans-serif';
    ctx.fillText(ui.touch ? 'Tap ❚❚ to resume' : 'Press P to resume · Enter to restart', view.cssW / 2, view.cssH * 0.4 + 40);
    ctx.textAlign = 'left';
  }

  function drawHints(ctx, w, view, ui) {
    if (w.elapsed > 20 || w.over) return;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = (view.portrait ? 13 : 16) + 'px sans-serif';
    ctx.textAlign = 'center';
    var msg = ui.touch ? 'TAP jump · SLIDE button · ❚❚ pause' : 'SPACE jump · ↓ slide · P pause · M mute';
    ctx.fillText(msg, view.cssW / 2, view.cssH - (view.portrait ? 34 : 44));
    ctx.textAlign = 'left';
  }

  function renderFrame(ctx, w, ui, view) {
    // Camera shake is visual only (never touches the simulation).
    var shX = 0, shY = 0;
    if (w.trauma > 0) {
      shX = (Math.random() * 2 - 1) * w.trauma * 10;
      shY = (Math.random() * 2 - 1) * w.trauma * 8;
    }
    ctx.save();
    ctx.translate(view.offX + shX, view.offY + shY);
    ctx.scale(view.scale, view.scale);
    ctx.translate(-view.camX, -view.camY);
    drawSky(ctx, w, view);
    drawNightSky(ctx, w, view);
    drawHills(ctx, w, view);
    drawFarmer(ctx, w, view);
    var i;
    for (i = 0; i < w.pickups.length; i++) drawPickup(ctx, w, w.pickups[i]);
    for (i = 0; i < w.obstacles.length; i++) drawObstacle(ctx, w, w.obstacles[i]);
    drawKnifeThreat(ctx, w, view);
    drawTurkey(ctx, w);
    drawParticles(ctx, w);
    // The HUD belongs to active play (and the pause overlay): the title and
    // the over screen carry their own text, so they stay clean.
    if (!view.portrait && (ui.screen === 'play' || ui.screen === 'paused')) drawHudWorld(ctx, w, view);
    ctx.restore();
    // Screen-space layers (portrait HUD; all screens' overlays).
    if (view.portrait && (ui.screen === 'play' || ui.screen === 'paused')) drawHudScreen(ctx, w, view, ui);
    if (ui.screen === 'title') {
      // Dim the world a touch behind the title on portrait so text reads.
      if (view.portrait) {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(0, 0, view.cssW, view.cssH);
      }
      drawTitle(ctx, w, view, ui);
    } else if (ui.screen === 'paused') {
      drawPaused(ctx, view, ui);
    } else if (ui.screen === 'over') {
      drawOver(ctx, w, view, ui);
    } else if (ui.screen === 'play') {
      drawHints(ctx, w, view, ui);
    }
  }

  GD3.computeView = computeView;
  GD3.renderFrame = renderFrame;
})();
