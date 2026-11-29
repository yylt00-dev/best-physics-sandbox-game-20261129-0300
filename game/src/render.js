// render.js — draws the yard on one canvas: sky, ground, bodies, effects,
// the build toolbar and the HUD. All art is drawn in code; no image files.

import { WORLD, PALETTE, TOOLS } from './config.js';

export function drawWorld(ctx, state) {
  const { bodies, extras, level } = state;
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  // Stars.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (const s of state.stars) {
    ctx.fillRect(s.x, s.y, s.size, s.size);
  }
  // Moon.
  ctx.fillStyle = '#f4ead2';
  ctx.beginPath();
  ctx.arc(1120, 90, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(244,234,210,0.25)';
  ctx.beginPath();
  ctx.arc(1120, 90, 46, 0, Math.PI * 2);
  ctx.fill();
  // Faint grid so the player can judge distances.
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  for (let x = 0; x <= WORLD.width; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, WORLD.groundY);
    ctx.stroke();
  }
  for (let y = 0; y < WORLD.groundY; y += 80) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WORLD.width, y);
    ctx.stroke();
  }
  // Tower goal line.
  if (extras.lineY != null) {
    ctx.strokeStyle = '#ffcf3f';
    ctx.setLineDash([12, 8]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, extras.lineY);
    ctx.lineTo(WORLD.width, extras.lineY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffcf3f';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('★ GOAL LINE — build up to here ★', 24, extras.lineY - 10);
  }
  // Green landing pads (bridge level).
  for (const pad of extras.pads) {
    ctx.fillStyle = '#3fae5a';
    ctx.fillRect(pad.x - pad.w / 2, pad.y - pad.h / 2, pad.w, pad.h);
    ctx.fillStyle = '#bff5c9';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LAND HERE', pad.x, pad.y - 10);
    ctx.textAlign = 'left';
  }
  // Ground.
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, WORLD.groundY, WORLD.width, WORLD.height - WORLD.groundY);
  ctx.fillStyle = PALETTE.groundTop;
  ctx.fillRect(0, WORLD.groundY, WORLD.width, 8);
  // Bodies.
  for (const b of bodies) {
    if (b.dead) continue;
    drawBody(ctx, b);
  }
  // Effects (blasts, poofs, pins).
  for (const e of state.effects) {
    const p = e.t / e.life;
    if (e.kind === 'blast') {
      ctx.strokeStyle = `rgba(255,${Math.floor(180 - 120 * p)},60,${1 - p})`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 20 + p * 170, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,220,120,${0.7 * (1 - p)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 12 + p * 60, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'poof') {
      ctx.fillStyle = `rgba(255,255,255,${0.6 * (1 - p)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 8 + p * 34, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'pin') {
      ctx.strokeStyle = `rgba(125,220,125,${1 - p})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 6 + p * 26, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Grab line from cursor to grabbed body.
  if (state.input.grabbed) {
    const g = state.input.grabbed;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(state.input.mouse.worldX, state.input.mouse.worldY);
    ctx.lineTo(g.x, g.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Win banner.
  if (state.score.won) {
    ctx.fillStyle = 'rgba(10,16,28,0.72)';
    ctx.fillRect(0, 250, WORLD.width, 120);
    ctx.fillStyle = '#ffcf3f';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ LEVEL CLEAR! ★', WORLD.width / 2, 305);
    ctx.fillStyle = '#f2e9d8';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(state.score.winText, WORLD.width / 2, 340);
    ctx.textAlign = 'left';
  }
}

function drawBody(ctx, b) {
  const m = b.material;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  if (b.kind === 'ground' || b.kind === 'wall' || b.kind === 'perch' || b.kind === 'ramp' || b.kind === 'pivot') {
    ctx.fillStyle = b.kind === 'ramp' ? '#5a6b7a' : '#4a4238';
    ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(-b.w / 2, -b.h / 2, b.w, 5);
    ctx.restore();
    return;
  }
  if (b.shape === 'circle') {
    ctx.fillStyle = m.color;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = m.edge;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Spoke so rotation reads clearly.
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(b.r * 0.8, 0);
    ctx.stroke();
    // Highlight.
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(-b.r * 0.35, -b.r * 0.4, b.r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = m.color;
    ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
    ctx.strokeStyle = m.edge;
    ctx.lineWidth = 3;
    ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
    // Wood grain / rivets so materials read at a glance.
    if (b.kind === 'target') {
      ctx.fillStyle = '#7a5200';
      ctx.font = `bold ${Math.min(22, b.w * 0.5)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, 1);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    } else if (b.w > 100) {
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-b.w / 2 + 8, 0);
      ctx.lineTo(b.w / 2 - 8, 0);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.arc(-b.w / 4, -b.h / 4, 3, 0, Math.PI * 2);
      ctx.arc(b.w / 4, -b.h / 4, 3, 0, Math.PI * 2);
      ctx.arc(-b.w / 4, b.h / 4, 3, 0, Math.PI * 2);
      ctx.arc(b.w / 4, b.h / 4, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(-b.w / 2, -b.h / 2, b.w, 5);
  }
  if (b.kind === 'anchor') {
    ctx.fillStyle = '#e8e8e8';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawHud(ctx, state) {
  const { level, score } = state;
  // Top bar.
  ctx.fillStyle = 'rgba(10,16,28,0.78)';
  ctx.fillRect(0, 0, WORLD.width, 54);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('🧱 RUBBLE YARD', 16, 34);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudDim;
  const levelName = level ? level.name : 'Free Play';
  ctx.fillText(`— ${levelName}`, 210, 33);
  ctx.fillStyle = PALETTE.hud;
  ctx.textAlign = 'right';
  ctx.fillText(`Score ${score.points}`, WORLD.width - 16, 26);
  const partsText = level
    ? `Parts ${Math.max(0, level.parts - score.placed)} / ${level.parts}`
    : `Parts ∞`;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(partsText, WORLD.width - 16, 46);
  if (level && level.id === 'tower') {
    ctx.fillText(`Best height ${Math.round(score.bestHeight)} px`, WORLD.width - 220, 46);
  }
  if (level && level.id === 'demolition') {
    ctx.fillText(`Targets down ${score.knocked} / ${state.extras.targets}`, WORLD.width - 220, 46);
  }
  ctx.textAlign = 'left';
  // Goal line under the bar.
  ctx.fillStyle = '#c9d4e6';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(level ? `Goal: ${level.goal}` : 'Goal: build anything. Break everything. Have fun.', 16, 74);
  // Toast message.
  if (state.toast && state.toastT > 0) {
    ctx.fillStyle = 'rgba(10,16,28,0.85)';
    const w = ctx.measureText(state.toast).width + 32;
    ctx.fillRect((WORLD.width - w) / 2, 92, w, 34);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.toast, WORLD.width / 2, 114);
    ctx.textAlign = 'left';
  }
  // Recent events (bottom-left, stacking upward).
  ctx.font = '14px system-ui, sans-serif';
  let y = WORLD.height - 100;
  for (const ev of state.score.events.slice(-3)) {
    ctx.fillStyle = 'rgba(10,16,28,0.7)';
    const w = ctx.measureText(ev).width + 20;
    ctx.fillRect(12, y - 16, w, 22);
    ctx.fillStyle = '#bff5c9';
    ctx.fillText(ev, 22, y);
    y -= 26;
  }
  // Keys help (bottom-right, just above the toolbar).
  ctx.fillStyle = 'rgba(10,16,28,0.7)';
  ctx.fillRect(WORLD.width - 400, WORLD.height - 96, 388, 22);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('1-8 tools · R restart · Space pause · G gravity · M mute', WORLD.width - 392, WORLD.height - 80);
}

export function drawToolbar(ctx, state) {
  const barH = 64;
  const y = WORLD.height - barH;
  ctx.fillStyle = 'rgba(10,16,28,0.85)';
  ctx.fillRect(0, y, WORLD.width, barH);
  const slotW = 118;
  const startX = 16;
  TOOLS.forEach((tool, i) => {
    const x = startX + i * slotW;
    const active = state.input.tool === tool.id;
    ctx.fillStyle = active ? PALETTE.accent : 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, y + 8, slotW - 8, 48);
    if (active) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y + 8, slotW - 8, 48);
    }
    ctx.fillStyle = active ? '#1d2b4a' : PALETTE.hud;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`${tool.key} ${tool.name}`, x + 10, y + 28);
    ctx.fillStyle = active ? '#1d2b4a' : PALETTE.hudDim;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(tool.hint, x + 10, y + 46);
  });
  // Level switcher on the right of the toolbar.
  const lx = startX + TOOLS.length * slotW + 8;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(lx, y + 8, 150, 48);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('Level: [ / ]', lx + 10, y + 28);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('Free play: 0', lx + 10, y + 46);
  state.toolbarRects = TOOLS.map((tool, i) => ({
    tool: tool.id,
    x: startX + i * slotW,
    y: y + 8,
    w: slotW - 8,
    h: 48,
  }));
  state.levelRect = { x: lx, y: y + 8, w: 150, h: 48 };
}
