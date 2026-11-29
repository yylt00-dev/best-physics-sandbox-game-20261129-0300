// Everything the player sees: sky, hills, ground, bodies, stars, particles, the grab
// line, the spawn preview, and the title / cleared overlays. All drawing is plain canvas.

import { FIELD, PALETTE, FONT } from './config.js';
import { boxCorners } from './physics.js';

export const SCREEN_PLAY = 'play';
export const SCREEN_TITLE = 'title';
export const SCREEN_CLEARED = 'cleared';

function drawStar(ctx, x, y, r, color, edge) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(angle) * rad;
    const py = y + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = edge;
  ctx.stroke();
}

function drawBody(ctx, body) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  if (body.kind === 'circle') {
    const r = body.r;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = body.color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.stroke();
    if (body.material === 'wheel' || body.material === 'wrecker') {
      // Hub and spokes, so spin is visible.
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = body.material === 'wheel' ? PALETTE.wheelHub : '#8d6e63';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = '#22242a';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.45);
      ctx.lineTo(0, r * 0.45);
      ctx.moveTo(-r * 0.45, 0);
      ctx.lineTo(r * 0.45, 0);
      ctx.stroke();
    } else {
      // Shine and a stripe, so rolling reads at a glance.
      ctx.beginPath();
      ctx.arc(-r * 0.3, -r * 0.35, r * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, 0);
      ctx.lineTo(r * 0.8, 0);
      ctx.stroke();
    }
  } else {
    const hw = body.w / 2;
    const hh = body.h / 2;
    ctx.fillStyle = body.color;
    ctx.fillRect(-hw, -hh, body.w, body.h);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.strokeRect(-hw, -hh, body.w, body.h);
    if (body.material === 'crate') {
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-hw, -hh);
      ctx.lineTo(hw, hh);
      ctx.moveTo(hw, -hh);
      ctx.lineTo(-hw, hh);
      ctx.stroke();
    } else if (body.material === 'plank') {
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-hw + 6, 0);
      ctx.lineTo(hw - 6, 0);
      ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath();
      ctx.arc(-hw + 10, 0, 2.5, 0, Math.PI * 2);
      ctx.arc(hw - 10, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawGround(ctx) {
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.fillStyle = PALETTE.groundTop;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);
  ctx.strokeStyle = PALETTE.groundLine;
  ctx.lineWidth = 2;
  for (let x = 24; x < FIELD.width; x += 72) {
    ctx.beginPath();
    ctx.moveTo(x, FIELD.groundY + 14);
    ctx.lineTo(x + 18, FIELD.groundY + 44);
    ctx.stroke();
  }
}

function drawBackdrop(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Sun.
  ctx.beginPath();
  ctx.arc(1120, 110, 52, 0, Math.PI * 2);
  ctx.fillStyle = '#fff176';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1120, 110, 40, 0, Math.PI * 2);
  ctx.fillStyle = '#ffee58';
  ctx.fill();
  // Clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [cx, cy, s] of [[220, 110, 1], [520, 70, 0.7], [820, 150, 0.85]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 26 * s, 0, Math.PI * 2);
    ctx.arc(cx + 28 * s, cy - 8 * s, 20 * s, 0, Math.PI * 2);
    ctx.arc(cx + 56 * s, cy, 24 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hills.
  ctx.fillStyle = PALETTE.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, FIELD.groundY);
  ctx.quadraticCurveTo(320, 520, 640, FIELD.groundY);
  ctx.quadraticCurveTo(960, 540, 1280, FIELD.groundY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, FIELD.groundY);
  ctx.quadraticCurveTo(240, 600, 520, FIELD.groundY);
  ctx.quadraticCurveTo(900, 580, 1280, FIELD.groundY);
  ctx.closePath();
  ctx.fill();
}

function drawPreview(ctx, tool, x, y, rngAngle) {
  if (!x && x !== 0) return;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.translate(x, y);
  if (tool === 'ball') {
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#ef5350';
    ctx.fill();
  } else if (tool === 'crate') {
    ctx.fillStyle = '#c98a4b';
    ctx.fillRect(-23, -23, 46, 46);
  } else if (tool === 'plank') {
    ctx.rotate(rngAngle);
    ctx.fillStyle = '#d9a05b';
    ctx.fillRect(-60, -8, 120, 16);
  } else if (tool === 'wheel') {
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#3a3f4a';
    ctx.fill();
  } else if (tool === 'bomb') {
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.strokeStyle = '#ff7043';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 6]);
    ctx.stroke();
  }
  ctx.restore();
}

function drawOverlay(ctx, screen, score, starsCollected) {
  ctx.save();
  ctx.textAlign = 'center';
  if (screen === SCREEN_TITLE) {
    ctx.fillStyle = 'rgba(20, 32, 44, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 92px ${FONT}`;
    ctx.fillText('TUMBLE YARD', FIELD.width / 2, 300);
    ctx.font = `600 30px ${FONT}`;
    ctx.fillStyle = '#ffe082';
    ctx.fillText('Build it up. Knock it down. Pop all 5 stars!', FIELD.width / 2, 360);
    ctx.font = `500 22px ${FONT}`;
    ctx.fillStyle = '#e3f2fd';
    ctx.fillText('Pick a tool above, click to spawn, drag bodies with Grab — Space pauses, R resets', FIELD.width / 2, 410);
  } else if (screen === SCREEN_CLEARED) {
    ctx.fillStyle = 'rgba(20, 32, 44, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = '#ffd54f';
    ctx.font = `800 72px ${FONT}`;
    ctx.fillText('YARD CLEARED!', FIELD.width / 2, 300);
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 30px ${FONT}`;
    ctx.fillText(`All 5 stars popped — score ${score}. Press R to build a new yard.`, FIELD.width / 2, 360);
  }
  ctx.restore();
}

/**
 * Draw one frame. `view` carries the pointer position and the active tool for the
 * spawn preview, and `screen` selects the overlay (play / title / cleared).
 */
export function render(ctx, world, view) {
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  drawBackdrop(ctx);
  drawGround(ctx);
  // Stars, with a gentle pulse so they read as goals.
  const pulse = 1 + Math.sin(world.time * 3) * 0.08;
  for (const star of world.stars) {
    if (!star.alive) continue;
    ctx.save();
    ctx.shadowColor = '#ff8f00';
    ctx.shadowBlur = 18;
    drawStar(ctx, star.x, star.y, star.r * pulse, PALETTE.star, PALETTE.starEdge);
    ctx.restore();
  }
  for (const body of world.bodies) {
    if (body.material === 'ground') continue;
    drawBody(ctx, body);
  }
  // Particles.
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  // Grab line from the pointer to the held body.
  if (world.grab) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(world.grab.x, world.grab.y);
    ctx.lineTo(world.grab.body.x, world.grab.body.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(world.grab.x, world.grab.y, 8, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Spawn preview at the pointer.
  if (view.pointer && ['ball', 'crate', 'plank', 'wheel', 'bomb'].includes(view.tool)) {
    drawPreview(ctx, view.tool, view.pointer.x, view.pointer.y, view.previewAngle ?? 0);
  }
  // Eraser hover: outline the body that would go.
  if (view.tool === 'eraser' && view.hoverBody) {
    const corners = view.hoverBody.kind === 'box'
      ? boxCorners(view.hoverBody)
      : null;
    ctx.strokeStyle = '#ff5252';
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (corners) {
      ctx.moveTo(corners[0].x, corners[0].y);
      for (let i = 1; i < 4; i += 1) ctx.lineTo(corners[i].x, corners[i].y);
      ctx.closePath();
    } else {
      ctx.arc(view.hoverBody.x, view.hoverBody.y, view.hoverBody.r + 3, 0, Math.PI * 2);
    }
    ctx.stroke();
  }
  if (view.screen !== SCREEN_PLAY) drawOverlay(ctx, view.screen, world.score, world.starsCollected);
}
