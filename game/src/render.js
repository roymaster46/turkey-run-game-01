// Gobble Dash 4 — all drawing. One 1280×800 canvas, vector art only,
// no images, no network. Render never touches the simulation except to
// read it; camera shake is visual only.
window.GD3 = window.GD3 || {};
(function (GD3) {
  'use strict';

  var CFG = GD3.CFG;
  var GROUND_Y = GD3.GROUND_Y;
  var W = 1280;
  var H = 800;

  function rr(ctx, x, y, w, h, r) {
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
  }

  // Deterministic star positions (index-hash, no rng).
  function starPos(i) {
    var a = (i * 2654435761) % 1000 / 1000;
    var b = (i * 40503) % 1000 / 1000;
    return { x: a * W, y: b * 300 + 10, r: 0.6 + ((i * 97) % 10) / 10 * 1.1 };
  }

  function drawSky(ctx, w) {
    var st = GD3.STAGES[w.stageIndex];
    var g = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    g.addColorStop(0, st.skyTop);
    g.addColorStop(1, st.skyBot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, GROUND_Y);
    if (st.night) {
      for (var i = 0; i < 90; i++) {
        var s = starPos(i);
        ctx.globalAlpha = 0.35 + ((i * 37) % 10) / 16;
        ctx.fillStyle = '#fff';
        ellipse(ctx, s.x, s.y, s.r, s.r);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Moon, clear of the top-right HUD.
      ctx.fillStyle = '#f5eeda';
      ellipse(ctx, 1150, 185, 46, 46);
      ctx.fill();
      ctx.fillStyle = '#e3d9b8';
      ellipse(ctx, 1134, 172, 9, 9);
      ctx.fill();
      ellipse(ctx, 1166, 198, 11, 11);
      ctx.fill();
      // Fireflies (deterministic drift from time).
      for (var f = 0; f < 14; f++) {
        var fx = ((f * 173) % 1200) + 40 + Math.sin(w.elapsed * 0.7 + f * 2.1) * 26;
        var fy = 420 + ((f * 89) % 180) + Math.cos(w.elapsed * 0.9 + f) * 18;
        ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(w.elapsed * 1.6 + f * 3));
        ctx.fillStyle = '#ffe66d';
        ellipse(ctx, fx, fy, 3, 3);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else {
      // Sun, clear of the top-right HUD.
      ctx.fillStyle = '#fff3b0';
      ellipse(ctx, 1120, 170, 46, 46);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (var c = 0; c < 3; c++) {
        var cx = ((c * 430 + 180 - w.distance * 8) % 1400 + 1400) % 1400 - 60;
        var cy = 70 + c * 55;
        ellipse(ctx, cx, cy, 52, 18);
        ctx.fill();
        ellipse(ctx, cx + 34, cy + 6, 38, 14);
        ctx.fill();
      }
    }
  }

  function drawHills(ctx, w) {
    var st = GD3.STAGES[w.stageIndex];
    var distPx = w.distance * CFG.pxPerMeter;
    // Far hills (0.3× parallax).
    ctx.fillStyle = st.hill;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (var x = 0; x <= W; x += 16) {
      var wx = x + distPx * 0.3;
      var y = GROUND_Y - 60 - Math.sin(wx * 0.004) * 42 - Math.sin(wx * 0.011 + 2) * 18;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    // Midground fence line (0.6× parallax): continuous rails across the
    // whole width with posts every 220 px, planted on the ground line.
    var off = (distPx * 0.6) % 220;
    if (st.night) {
      ctx.fillStyle = '#16241a';
      for (var px = -off; px < W + 220; px += 220) {
        // Pine silhouette.
        ctx.beginPath();
        ctx.moveTo(px, GROUND_Y);
        ctx.lineTo(px + 26, GROUND_Y - 120);
        ctx.lineTo(px + 52, GROUND_Y);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.20)';
      ctx.fillRect(0, GROUND_Y - 58, W, 6);
      ctx.fillRect(0, GROUND_Y - 38, W, 6);
      for (var fx = -off; fx < W + 220; fx += 220) {
        ctx.fillRect(fx, GROUND_Y - 64, 8, 64);
      }
    }
  }

  function drawGround(ctx, w) {
    var st = GD3.STAGES[w.stageIndex];
    ctx.fillStyle = st.ground;
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, GROUND_Y, W, 6);
    // Scrolling ground dashes.
    var off = (w.distance * CFG.pxPerMeter) % 90;
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    for (var x = -off; x < W; x += 90) {
      ctx.fillRect(x, GROUND_Y + 58, 46, 5);
    }
  }

  function drawPickup(ctx, pk) {
    var bobY = pk.y + Math.sin(pk.bob) * 4;
    ctx.save();
    if (pk.kind === 'corn') {
      ctx.fillStyle = '#f7c948';
      ellipse(ctx, pk.x, bobY, 13, 17);
      ctx.fill();
      ctx.strokeStyle = '#d9a520';
      ctx.lineWidth = 2;
      for (var i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(pk.x + i * 6, bobY - 12);
        ctx.lineTo(pk.x + i * 6, bobY + 12);
        ctx.stroke();
      }
      ctx.fillStyle = '#7fae4c';
      ctx.beginPath();
      ctx.moveTo(pk.x - 12, bobY + 8);
      ctx.lineTo(pk.x - 22, bobY + 20);
      ctx.lineTo(pk.x - 4, bobY + 16);
      ctx.closePath();
      ctx.fill();
    } else if (pk.kind === 'pie') {
      ctx.fillStyle = '#c98f4e';
      ellipse(ctx, pk.x, bobY + 4, 17, 9);
      ctx.fill();
      ctx.fillStyle = '#e74c3c';
      ellipse(ctx, pk.x, bobY, 14, 7);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ellipse(ctx, pk.x - 4, bobY - 2, 3, 2);
      ctx.fill();
    } else if (pk.kind === 'gravy') {
      ctx.fillStyle = '#5b7fa6';
      rr(ctx, pk.x - 12, bobY - 10, 24, 20, 5);
      ctx.fill();
      ctx.fillStyle = '#8b5a2b';
      ellipse(ctx, pk.x, bobY - 8, 9, 4);
      ctx.fill();
    } else if (pk.kind === 'feather') {
      ctx.fillStyle = '#f1c40f';
      ctx.beginPath();
      ctx.moveTo(pk.x, bobY - 18);
      ctx.quadraticCurveTo(pk.x + 14, bobY, pk.x, bobY + 16);
      ctx.quadraticCurveTo(pk.x - 14, bobY, pk.x, bobY - 18);
      ctx.fill();
      ctx.strokeStyle = '#d4a017';
      ctx.beginPath();
      ctx.moveTo(pk.x, bobY - 14);
      ctx.lineTo(pk.x, bobY + 14);
      ctx.stroke();
    } else if (pk.kind === 'heart') {
      ctx.fillStyle = '#e74c3c';
      ellipse(ctx, pk.x - 7, bobY - 4, 8, 8);
      ctx.fill();
      ellipse(ctx, pk.x + 7, bobY - 4, 8, 8);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(pk.x - 14, bobY - 2);
      ctx.lineTo(pk.x, bobY + 14);
      ctx.lineTo(pk.x + 14, bobY - 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawObstacle(ctx, ob, w) {
    var x = ob.x, y = ob.y;
    if (ob.type === 'fence') {
      ctx.fillStyle = '#8b5a2b';
      ctx.fillRect(x + 4, y, 8, ob.h);
      ctx.fillRect(x + ob.w - 12, y, 8, ob.h);
      ctx.fillStyle = '#a96f35';
      ctx.fillRect(x, y + 8, ob.w, 8);
      ctx.fillRect(x, y + 28, ob.w, 8);
    } else if (ob.type === 'hay') {
      ctx.fillStyle = '#e8b93e';
      ellipse(ctx, x + ob.w / 2, y + ob.h - 10, ob.w / 2, 18);
      ctx.fill();
      ctx.fillStyle = '#f2cd5e';
      ellipse(ctx, x + ob.w / 2, y + ob.h - 16, ob.w / 2 - 6, 16);
      ctx.fill();
      ctx.strokeStyle = '#c9962a';
      ctx.lineWidth = 2;
      for (var i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(x + ob.w / 2 + i * 12, y + 6);
        ctx.lineTo(x + ob.w / 2 + i * 12, y + ob.h - 14);
        ctx.stroke();
      }
    } else if (ob.type === 'puddle') {
      ctx.fillStyle = '#5aa9e6';
      ellipse(ctx, x + ob.w / 2, y + ob.h / 2, ob.w / 2, ob.h / 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ellipse(ctx, x + ob.w / 2 - 14, y + ob.h / 2 - 2, 16, 3);
      ctx.fill();
    } else if (ob.type === 'oven') {
      ctx.fillStyle = '#3d3d3d';
      rr(ctx, x, y, ob.w, ob.h, 6);
      ctx.fill();
      ctx.fillStyle = '#ff9d2e';
      rr(ctx, x + 12, y + 34, ob.w - 24, 26, 4);
      ctx.fill();
      ctx.fillStyle = '#2b2b2b';
      ctx.fillRect(x + 12, y + 12, ob.w - 24, 10);
      ctx.fillStyle = '#c0c0c0';
      ctx.fillRect(x + 8, y + 68, ob.w - 16, 5);
      ctx.fillStyle = '#555';
      ctx.fillRect(x + ob.w - 18, y - 14, 10, 16);
    } else if (ob.type === 'pumpkin') {
      ctx.fillStyle = '#e67e22';
      ellipse(ctx, x + ob.w / 2, y + ob.h / 2, ob.w / 2, ob.h / 2 - 2);
      ctx.fill();
      ctx.strokeStyle = '#c85f0e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + ob.w / 2 - 12, y + 4);
      ctx.quadraticCurveTo(x + ob.w / 2 - 16, y + ob.h / 2, x + ob.w / 2 - 12, y + ob.h - 4);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + ob.w / 2 + 12, y + 4);
      ctx.quadraticCurveTo(x + ob.w / 2 + 16, y + ob.h / 2, x + ob.w / 2 + 12, y + ob.h - 4);
      ctx.stroke();
      ctx.fillStyle = '#2e7d32';
      ctx.fillRect(x + ob.w / 2 - 3, y - 8, 6, 12);
      // Rolling face.
      ctx.fillStyle = '#222';
      ellipse(ctx, x + 18, y + 22, 4, 5);
      ctx.fill();
      ellipse(ctx, x + 38, y + 22, 4, 5);
      ctx.fill();
    } else if (ob.type === 'dog') {
      var run = Math.sin(w.elapsed * 18 + ob.x * 0.05) * 6;
      ctx.fillStyle = '#7a4a21';
      ellipse(ctx, x + 34, y + 26, 26, 16);
      ctx.fill();
      ellipse(ctx, x + 56, y + 14, 13, 12);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + 48, y + 4);
      ctx.lineTo(x + 52, y - 8);
      ctx.lineTo(x + 58, y + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5d3717';
      ctx.fillRect(x + 12, y + 34, 6, 12 + run * 0.3);
      ctx.fillRect(x + 52, y + 34, 6, 12 - run * 0.3);
      ctx.strokeStyle = '#7a4a21';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 20);
      ctx.quadraticCurveTo(x - 4, y + 8 + run, x + 2, y + 2);
      ctx.stroke();
      ctx.fillStyle = '#222';
      ellipse(ctx, x + 60, y + 12, 2.5, 2.5);
      ctx.fill();
    } else if (ob.type === 'clothesline') {
      ctx.strokeStyle = '#6b4a2f';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x + 4, y + ob.h);
      ctx.lineTo(x + 4, y);
      ctx.moveTo(x + ob.w - 4, y + ob.h);
      ctx.lineTo(x + ob.w - 4, y);
      ctx.stroke();
      ctx.strokeStyle = '#d8cdb8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y + 4);
      ctx.lineTo(x + ob.w, y + 4);
      ctx.stroke();
      var cols = ['#ffffff', '#2e9e5b', '#e74c3c'];
      for (var i = 0; i < 3; i++) {
        ctx.fillStyle = cols[i];
        var cx = x + 14 + i * 30;
        ctx.fillRect(cx, y + 6, 22, 26);
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(cx, y + 6, 22, 4);
      }
    } else if (ob.type === 'knife') {
      // Landed knife, stuck in the ground, tilted.
      ctx.save();
      ctx.translate(x + 13, y + 10);
      ctx.rotate(0.35);
      ctx.fillStyle = '#cfd6dd';
      ctx.beginPath();
      ctx.moveTo(-6, -34);
      ctx.lineTo(6, -34);
      ctx.lineTo(2, 8);
      ctx.lineTo(-2, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5d3717';
      ctx.fillRect(-7, 6, 14, 14);
      ctx.restore();
    }
  }

  function drawKnifeTelegraph(ctx, k, w) {
    var x = k.targetX;
    // Ground shadow: strong and wide (v4).
    ctx.fillStyle = 'rgba(220,30,30,0.45)';
    ellipse(ctx, x + 13, GROUND_Y + 4, 34, 7);
    ctx.fill();
    // Falling blade silhouette during the telegraph (v4): faint but visible.
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#7d8894';
    ctx.beginPath();
    ctx.moveTo(x + 6, k.y);
    ctx.lineTo(x + 20, k.y);
    ctx.lineTo(x + 16, k.y + 64);
    ctx.lineTo(x + 10, k.y + 64);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    // Big bold warning (v4: 44 px).
    ctx.fillStyle = '#e62020';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', x + 13, GROUND_Y - 96);
    // Small glint mark at the landing spot.
    ctx.strokeStyle = 'rgba(230,32,32,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 8, GROUND_Y - 22);
    ctx.lineTo(x + 34, GROUND_Y - 22);
    ctx.stroke();
  }

  function drawFallingKnife(ctx, k) {
    ctx.fillStyle = '#cfd6dd';
    ctx.beginPath();
    ctx.moveTo(k.x + 7, k.y);
    ctx.lineTo(k.x + 19, k.y);
    ctx.lineTo(k.x + 15, k.y + 64);
    ctx.lineTo(k.x + 11, k.y + 64);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5d3717';
    ctx.fillRect(k.x + 6, k.y + 60, 14, 12);
  }

  function drawTurkey(ctx, w) {
    var p = w.player;
    if (w.invulnT > 0 && Math.floor(w.elapsed * 12) % 2 === 0) return; // blink
    var runPhase = w.distance * CFG.pxPerMeter;
    var squash = 1;
    var stretch = 1;
    if (!p.grounded) {
      stretch = 1 + Math.min(0.12, Math.abs(p.vy) / 9000);
      squash = 1 - (stretch - 1) * 0.6;
    } else if (p.squashT > 0) {
      squash = 1.16;
      stretch = 0.86;
    }
    ctx.save();
    ctx.translate(p.x + p.w / 2, p.y + p.h);
    ctx.scale(squash, stretch);
    ctx.translate(-(p.x + p.w / 2), -(p.y + p.h));
    var bx = p.x + p.w / 2;
    var by = p.y + p.h;
    if (p.sliding) {
      // Low slide pose: body flat, legs forward.
      ctx.fillStyle = '#8a5a2b';
      ellipse(ctx, bx, by - 14, 32, 13);
      ctx.fill();
      ctx.fillStyle = '#a96f35';
      ellipse(ctx, bx + 24, by - 18, 13, 10);
      ctx.fill();
      ctx.fillStyle = '#f39c12';
      ctx.beginPath();
      ctx.moveTo(bx + 34, by - 20);
      ctx.lineTo(bx + 46, by - 16);
      ctx.lineTo(bx + 34, by - 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e74c3c';
      ellipse(ctx, bx + 30, by - 10, 4, 6);
      ctx.fill();
      ctx.fillStyle = '#222';
      ellipse(ctx, bx + 28, by - 22, 2.5, 2.5);
      ctx.fill();
      ctx.strokeStyle = '#f39c12';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bx - 20, by - 8);
      ctx.lineTo(bx - 34, by - 2);
      ctx.stroke();
    } else {
      var legSwing = p.grounded ? Math.sin(runPhase * 0.55) * 9 : 4;
      // Tail feathers.
      ctx.fillStyle = '#a96f35';
      for (var f = -1; f <= 1; f++) {
        ctx.save();
        ctx.translate(bx - 22, by - 34);
        ctx.rotate(f * 0.5 - 0.5);
        ellipse(ctx, -12, 0, 16, 7);
        ctx.fill();
        ctx.restore();
      }
      // Legs.
      ctx.strokeStyle = '#f39c12';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bx - 6, by - 12);
      ctx.lineTo(bx - 6 + legSwing, by);
      ctx.moveTo(bx + 8, by - 12);
      ctx.lineTo(bx + 8 - legSwing, by);
      ctx.stroke();
      // Body.
      ctx.fillStyle = '#8a5a2b';
      ellipse(ctx, bx, by - 26, 26, 22);
      ctx.fill();
      // Wing.
      ctx.fillStyle = '#6e4520';
      ellipse(ctx, bx - 2, by - 26, 14, 10);
      ctx.fill();
      // Head + beak + wattle.
      ctx.fillStyle = '#a96f35';
      ellipse(ctx, bx + 22, by - 50, 12, 11);
      ctx.fill();
      ctx.fillStyle = '#f39c12';
      ctx.beginPath();
      ctx.moveTo(bx + 32, by - 52);
      ctx.lineTo(bx + 44, by - 48);
      ctx.lineTo(bx + 32, by - 44);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e74c3c';
      ellipse(ctx, bx + 30, by - 40, 4, 6);
      ctx.fill();
      ctx.fillStyle = '#222';
      ellipse(ctx, bx + 26, by - 53, 2.5, 2.5);
      ctx.fill();
      // Little red head tuft.
      ctx.strokeStyle = '#e74c3c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx + 20, by - 60);
      ctx.lineTo(bx + 22, by - 66);
      ctx.stroke();
    }
    ctx.restore();
    // Shield ring.
    if (w.shield) {
      ctx.strokeStyle = 'rgba(91,127,166,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(bx, by - 28, 42, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawFarmer(ctx, w) {
    var fx = w.player.x - (320 - 240 * (w.farmer / 100));
    if (fx < -90) return;
    var run = Math.sin(w.elapsed * 14) * 7;
    ctx.save();
    ctx.translate(fx, GROUND_Y);
    // Legs.
    ctx.strokeStyle = '#2c4a7c';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(-6 + run, 0);
    ctx.moveTo(0, -34);
    ctx.lineTo(6 - run, 0);
    ctx.stroke();
    // Overalls + shirt.
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(-14, -72, 28, 26);
    ctx.fillStyle = '#2c4a7c';
    ctx.fillRect(-13, -48, 26, 16);
    // Head + straw hat.
    ctx.fillStyle = '#f0c08a';
    ellipse(ctx, 0, -82, 11, 11);
    ctx.fill();
    ctx.fillStyle = '#f7c948';
    ellipse(ctx, 0, -90, 18, 5);
    ctx.fill();
    ctx.fillRect(-10, -102, 20, 12);
    // Pitchfork.
    ctx.strokeStyle = '#8a6d3b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(16, -70);
    ctx.lineTo(26, -110);
    ctx.stroke();
    ctx.restore();
    if (w.farmer > 55) {
      ctx.fillStyle = '#e62020';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', fx, GROUND_Y - 118);
    }
  }

  function drawParticles(ctx, w) {
    for (var i = 0; i < w.particles.length; i++) {
      var pt = w.particles[i];
      var a = 1 - pt.t / pt.life;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = pt.color;
      if (pt.kind === 'confetti') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillRect(-pt.size / 2, -pt.size / 4, pt.size, pt.size / 2);
        ctx.restore();
      } else {
        ellipse(ctx, pt.x, pt.y, pt.size * a, pt.size * a);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawHUD(ctx, w) {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, 16, 14, 250, 64, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('SCORE ' + Math.floor(w.score), 28, 42);
    ctx.font = '18px sans-serif';
    ctx.fillText(Math.floor(w.distance) + ' m · ' + GD3.STAGES[w.stageIndex].name, 28, 66);
    // Hearts.
    ctx.textAlign = 'right';
    ctx.font = '28px sans-serif';
    var hearts = '';
    for (var i = 0; i < CFG.heartsMax; i++) hearts += i < w.hearts ? '♥' : '♡';
    ctx.fillStyle = '#e74c3c';
    ctx.fillText(hearts, W - 24, 46);
    // Farmer bar (top right, under hearts).
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, W - 224, 58, 200, 18, 9);
    ctx.fill();
    ctx.fillStyle = w.farmer > 55 ? '#e62020' : '#f39c12';
    var fw = Math.max(0, Math.min(1, w.farmer / 100)) * 196;
    if (fw > 0) {
      rr(ctx, W - 222, 60, fw, 14, 7);
      ctx.fill();
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('FARMER', W - 222, 71);
    // Combo / status.
    ctx.textAlign = 'left';
    if (w.comboCount >= 2) {
      ctx.fillStyle = '#f1c40f';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('COMBO ×' + (w.comboCount >= 6 ? 3 : 2), 28, 108);
    }
    var sy = 108;
    if (w.shield) {
      ctx.fillStyle = '#5b7fa6';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('🛡 SHIELD', 28, sy + 28);
      sy += 24;
    }
    if (w.slowT > 0) {
      ctx.fillStyle = '#f1c40f';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('SLOW-MO ' + w.slowT.toFixed(1) + 's', 28, sy + 28);
    }
    // Progress bar with HOME marker.
    var bx = 140, bw = W - 280, by = 762;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    rr(ctx, bx, by, bw, 12, 6);
    ctx.fill();
    ctx.fillStyle = '#2ecc71';
    var prog = Math.min(1, w.distance / CFG.finishM);
    if (prog > 0) {
      rr(ctx, bx, by, bw * prog, 12, 6);
      ctx.fill();
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⌂ HOME', bx + bw + 34, by + 11);
    ctx.fillStyle = '#fff';
    ellipse(ctx, bx + bw * prog, by + 6, 7, 7);
    ctx.fill();
    // Stage banner.
    if (w.bannerT > 0) {
      ctx.globalAlpha = Math.min(1, w.bannerT);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 44px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 6;
      ctx.strokeText(w.bannerText, W / 2, 200);
      ctx.fillText(w.bannerText, W / 2, 200);
      ctx.globalAlpha = 1;
    }
    // Control hints for the first 20 s of a run.
    if (w.elapsed < 20 && !w.over) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      rr(ctx, W / 2 - 330, 700, 660, 30, 15);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SPACE jump (×2 = double jump) · ↓ slide · P pause · M mute', W / 2, 720);
    }
  }

  function drawTitle(ctx, w, best) {
    drawSky(ctx, w);
    drawHills(ctx, w);
    drawGround(ctx, w);
    // Idle turkey on the ground.
    drawTurkey(ctx, w);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#5d3717';
    ctx.font = 'bold 84px sans-serif';
    ctx.strokeStyle = '#fff8e1';
    ctx.lineWidth = 10;
    ctx.strokeText('GOBBLE DASH 4', W / 2, 150);
    ctx.fillText('GOBBLE DASH 4', W / 2, 150);
    ctx.fillStyle = '#7a4a21';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('The Great Turkey Escape', W / 2, 196);
    ctx.fillStyle = '#5d3717';
    ctx.font = '20px sans-serif';
    ctx.fillText('Thanksgiving is coming. Run, turkey, run!', W / 2, 230);
    // HOW TO PLAY box.
    ctx.fillStyle = 'rgba(255,248,225,0.92)';
    rr(ctx, W / 2 - 330, 280, 660, 190, 14);
    ctx.fill();
    ctx.strokeStyle = '#a96f35';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#5d3717';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('HOW TO PLAY', W / 2, 316);
    ctx.font = '19px sans-serif';
    ctx.textAlign = 'left';
    var lines = [
      'SPACE / ↑ / click — jump (again mid-air = double jump)',
      '↓ — slide under the clothesline',
      'Dodge fences, hay, ovens, dogs & carving knives',
      'Grab corn & pie for points — combos multiply them',
      'Gravy shields you · golden feather slows time',
      'Escape 1000 m home before the farmer catches you!',
    ];
    for (var i = 0; i < lines.length; i++) {
      ctx.fillText('•  ' + lines[i], W / 2 - 300, 348 + i * 22);
    }
    ctx.textAlign = 'center';
    if (Math.floor(w.elapsed * 2) % 2 === 0) {
      ctx.fillStyle = '#e62020';
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText('PRESS SPACE TO RUN', W / 2, 530);
    }
    if (best > 0) {
      ctx.fillStyle = '#5d3717';
      ctx.font = '18px sans-serif';
      ctx.fillText('Best score: ' + best, W / 2, 566);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    rr(ctx, W / 2 - 150, 580, 300, 30, 15);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '15px sans-serif';
    ctx.fillText('P pause · M mute · Enter restart', W / 2, 600);
  }

  function drawOver(ctx, w) {
    ctx.fillStyle = 'rgba(20,12,8,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    if (w.escaped) {
      ctx.fillStyle = '#f1c40f';
      ctx.font = 'bold 72px sans-serif';
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 8;
      ctx.strokeText('ESCAPED!', W / 2, 250);
      ctx.fillText('ESCAPED!', W / 2, 250);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 44px sans-serif';
      ctx.fillText('GRADE ' + (w.grade || '—'), W / 2, 320);
    } else {
      ctx.fillStyle = '#ff6b5e';
      ctx.font = 'bold 72px sans-serif';
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 8;
      ctx.strokeText('CAUGHT!', W / 2, 250);
      ctx.fillText('CAUGHT!', W / 2, 250);
      var reason = w.death && w.death.cause === 'farmer'
        ? 'The farmer caught you!'
        : 'Flattened by the ' + (w.death ? w.death.cause : 'farm') + '!';
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText(reason, W / 2, 310);
    }
    ctx.fillStyle = '#fff';
    ctx.font = '24px sans-serif';
    ctx.fillText('Score ' + Math.floor(w.score) + '   ·   ' + Math.floor(w.distance) + ' m   ·   ' + w.elapsed.toFixed(1) + ' s', W / 2, 380);
    ctx.fillText('Stage: ' + GD3.STAGES[w.stageIndex].name + '   ·   Hits taken: ' + w.hitsTaken, W / 2, 416);
    if (Math.floor(w.elapsed * 2) % 2 === 0) {
      ctx.fillStyle = '#ffe66d';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('Press ENTER or SPACE to run again', W / 2, 480);
    }
  }

  function render(ctx, view) {
    var w = view.world;
    var screen = view.screen;
    ctx.save();
    if (w.shake > 0) {
      var s = w.shake * 7;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    if (screen === 'title') {
      drawTitle(ctx, w, view.best || 0);
    } else {
      drawSky(ctx, w);
      drawHills(ctx, w);
      drawGround(ctx, w);
      for (var i = 0; i < w.pickups.length; i++) drawPickup(ctx, w.pickups[i]);
      for (var j = 0; j < w.obstacles.length; j++) drawObstacle(ctx, w.obstacles[j], w);
      for (var k = 0; k < w.knives.length; k++) {
        if (w.knives[k].state === 'telegraph') drawKnifeTelegraph(ctx, w.knives[k], w);
        else drawFallingKnife(ctx, w.knives[k]);
      }
      drawFarmer(ctx, w);
      drawTurkey(ctx, w);
      drawParticles(ctx, w);
      drawHUD(ctx, w);
      if (screen === 'paused') {
        ctx.fillStyle = 'rgba(20,12,8,0.6)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 64px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('PAUSED', W / 2, 340);
        ctx.font = '24px sans-serif';
        ctx.fillText('P or SPACE to resume · ENTER to restart', W / 2, 392);
      } else if (screen === 'over') {
        drawOver(ctx, w);
      }
    }
    ctx.restore();
  }

  GD3.render = render;
  GD3.drawTitle = drawTitle;
})(window.GD3);
