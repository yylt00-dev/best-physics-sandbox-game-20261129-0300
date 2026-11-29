// physics.js — a small deterministic 2D rigid-body engine, written for this game.
// Shapes: circles and oriented boxes. Collision: circle-circle, circle-box and
// box-box via the separating axis theorem. Resolution: sequential impulses with
// restitution + friction and Baumgarte positional correction. Fixed timestep,
// no Math.random anywhere — the same seed and inputs always give the same world.

import { WORLD } from './config.js';

let nextId = 1;

export function resetBodyIds() {
  nextId = 1;
}

// A body: { id, shape:'circle'|'box', x, y, vx, vy, angle, av, r, w, h,
//   invMass, invInertia, material, static, sleeping, sleepTimer, dead, kind, label }
export function makeCircle(x, y, r, material, opts = {}) {
  const density = material.density;
  const mass = density * Math.PI * r * r * 0.01;
  return {
    id: nextId++,
    shape: 'circle',
    x, y, vx: 0, vy: 0, angle: opts.angle ?? 0, av: 0,
    r, w: r * 2, h: r * 2,
    invMass: opts.static ? 0 : 1 / mass,
    invInertia: opts.static ? 0 : 1 / (0.5 * mass * r * r),
    material, static: !!opts.static,
    sleeping: false, sleepTimer: 0,
    dead: false, kind: opts.kind ?? 'part', label: opts.label ?? '',
  };
}

export function makeBox(x, y, w, h, material, opts = {}) {
  const density = material.density;
  const mass = density * w * h * 0.01;
  return {
    id: nextId++,
    shape: 'box',
    x, y, vx: 0, vy: 0, angle: opts.angle ?? 0, av: 0,
    r: Math.hypot(w, h) / 2, w, h,
    invMass: opts.static ? 0 : 1 / mass,
    invInertia: opts.static ? 0 : 1 / (mass * (w * w + h * h) / 12),
    material, static: !!opts.static,
    sleeping: false, sleepTimer: 0,
    dead: false, kind: opts.kind ?? 'part', label: opts.label ?? '',
  };
}

function boxCorners(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const hw = b.w / 2;
  const hh = b.h / 2;
  const pts = [
    [-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh],
  ];
  return pts.map(([px, py]) => ({ x: b.x + px * c - py * s, y: b.y + px * s + py * c }));
}

function boxAxes(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  return [{ x: c, y: s }, { x: -s, y: c }];
}

function project(points, axis) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of points) {
    const d = p.x * axis.x + p.y * axis.y;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

// Returns null, or { nx, ny, depth, px, py } — the contact normal (pointing
// from A to B), penetration depth and a contact point.
function collide(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return collideCircleCircle(a, b);
  if (a.shape === 'circle' && b.shape === 'box') {
    const hit = collideCircleBox(a, b);
    if (hit) { hit.nx = -hit.nx; hit.ny = -hit.ny; }
    return hit;
  }
  if (a.shape === 'box' && b.shape === 'circle') return collideCircleBox(b, a);
  return collideBoxBox(a, b);
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const rSum = a.r + b.r;
  if (distSq >= rSum * rSum || distSq === 0) return null;
  const dist = Math.sqrt(distSq);
  return {
    nx: dx / dist, ny: dy / dist, depth: rSum - dist,
    px: a.x + (dx / dist) * a.r, py: a.y + (dy / dist) * a.r,
  };
}

// Circle `c`, box `bx`. Normal points from the circle toward the box.
function collideCircleBox(c, bx) {
  const cos = Math.cos(-bx.angle);
  const sin = Math.sin(-bx.angle);
  const dx = c.x - bx.x;
  const dy = c.y - bx.y;
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  const hw = bx.w / 2;
  const hh = bx.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  const ddx = lx - cx;
  const ddy = ly - cy;
  const distSq = ddx * ddx + ddy * ddy;
  if (distSq > c.r * c.r) return null;
  let nx;
  let ny;
  let depth;
  let px;
  let py;
  if (distSq > 0.000001) {
    const dist = Math.sqrt(distSq);
    nx = ddx / dist;
    ny = ddy / dist;
    depth = c.r - dist;
    px = bx.x + (cx + nx * 0) * Math.cos(bx.angle) - (cy) * Math.sin(bx.angle);
    py = bx.y + (cx) * Math.sin(bx.angle) + (cy) * Math.cos(bx.angle);
    // contact point in world space: closest point on the box, rotated back
    const wcX = bx.x + cx * Math.cos(bx.angle) - cy * Math.sin(bx.angle);
    const wcY = bx.y + cx * Math.sin(bx.angle) + cy * Math.cos(bx.angle);
    px = wcX;
    py = wcY;
  } else {
    // Circle centre is inside the box: push out along the smallest axis.
    const penX = hw - Math.abs(lx);
    const penY = hh - Math.abs(ly);
    if (penX < penY) {
      nx = lx >= 0 ? 1 : -1;
      ny = 0;
      depth = penX + c.r;
    } else {
      nx = 0;
      ny = ly >= 0 ? 1 : -1;
      depth = penY + c.r;
    }
    px = c.x;
    py = c.y;
  }
  // Rotate the normal from box-local space into world space.
  const wnx = nx * Math.cos(bx.angle) - ny * Math.sin(bx.angle);
  const wny = nx * Math.sin(bx.angle) + ny * Math.cos(bx.angle);
  return { nx: wnx, ny: wny, depth, px, py };
}

function collideBoxBox(a, b) {
  const cornersA = boxCorners(a);
  const cornersB = boxCorners(b);
  const axes = [...boxAxes(a), ...boxAxes(b)];
  let minOverlap = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = project(cornersA, axis);
    const pb = project(cornersB, axis);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      bestAxis = axis;
    }
  }
  // Face the normal from A toward B.
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Contact point: average of the deepest points of each box along the normal.
  let px = 0;
  let py = 0;
  let count = 0;
  const support = (corners, dir) => {
    let best = -Infinity;
    let pt = corners[0];
    for (const p of corners) {
      const d = p.x * dir.x + p.y * dir.y;
      if (d > best) { best = d; pt = p; }
    }
    return pt;
  };
  const pa = support(cornersA, { x: nx, y: ny });
  const pb = support(cornersB, { x: -nx, y: -ny });
  px = (pa.x + pb.x) / 2;
  py = (pa.y + pb.y) / 2;
  count = 2;
  void count;
  return { nx, ny, depth: minOverlap, px, py };
}

function applyImpulse(body, ix, iy, px, py) {
  if (body.invMass === 0) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.av += body.invInertia * (rx * iy - ry * ix);
}

function resolveContact(a, b, contact) {
  const { nx, ny, depth, px, py } = contact;
  const rxA = px - a.x;
  const ryA = py - a.y;
  const rxB = px - b.x;
  const ryB = py - b.y;
  // Relative velocity at the contact point.
  const rvx = (b.vx - b.av * ryB) - (a.vx - a.av * ryA);
  const rvy = (b.vy + b.av * rxB) - (a.vy + a.av * rxA);
  const vn = rvx * nx + rvy * ny;
  const restitution = Math.min(a.material.restitution, b.material.restitution);
  const friction = Math.sqrt(a.material.friction * b.material.friction);
  // Normal impulse.
  const rnA = rxA * ny - ryA * nx;
  const rnB = rxB * ny - ryB * nx;
  const massSum = a.invMass + b.invMass + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
  if (massSum === 0) return;
  let jn = 0;
  if (vn < 0) jn = -(vn * (1 + restitution)) / massSum;
  if (jn !== 0) {
    applyImpulse(a, -jn * nx, -jn * ny, px, py);
    applyImpulse(b, jn * nx, jn * ny, px, py);
  }
  // Friction impulse (recompute relative velocity after the normal impulse).
  const rvx2 = (b.vx - b.av * ryB) - (a.vx - a.av * ryA);
  const rvy2 = (b.vy + b.av * rxB) - (a.vy + a.av * rxA);
  const tx = -ny;
  const ty = nx;
  const vt = rvx2 * tx + rvy2 * ty;
  const rtA = rxA * ty - ryA * tx;
  const rtB = rxB * ty - ryB * tx;
  const massSumT = a.invMass + b.invMass + a.invInertia * rtA * rtA + b.invInertia * rtB * rtB;
  if (massSumT > 0) {
    let jt = -vt / massSumT;
    const maxFriction = Math.abs(jn) * friction;
    jt = Math.max(-maxFriction, Math.min(maxFriction, jt));
    applyImpulse(a, -jt * tx, -jt * ty, px, py);
    applyImpulse(b, jt * tx, jt * ty, px, py);
  }
  // Positional correction (Baumgarte): push the bodies apart a little.
  const percent = 0.4;
  const slop = 0.5;
  const correction = (Math.max(depth - slop, 0) / (a.invMass + b.invMass)) * percent;
  if (a.invMass + b.invMass > 0) {
    a.x -= nx * correction * a.invMass;
    a.y -= ny * correction * a.invMass;
    b.x += nx * correction * b.invMass;
    b.y += ny * correction * b.invMass;
  }
}

// One fixed step of the world: gravity, integrate, collide, solve.
export function stepWorld(bodies, dt, onImpact) {
  const g = WORLD.gravity;
  for (const b of bodies) {
    if (b.static || b.dead) continue;
    if (b.sleeping) continue;
    b.vy += g * dt;
    // Mild air drag so things settle instead of sliding forever.
    b.vx *= 0.999;
    b.vy *= 0.9995;
    b.av *= 0.995;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.av * dt;
  }
  // Broad phase: cheap bounding-circle check, then narrow phase + solver passes.
  for (let iter = 0; iter < WORLD.solverIterations; iter++) {
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      if (a.dead) continue;
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        if (b.dead) continue;
        if (a.static && b.static) continue;
        if (a.sleeping && b.sleeping) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const rSum = a.r + b.r;
        if (dx * dx + dy * dy >= rSum * rSum) continue;
        const contact = collide(a, b);
        if (!contact) continue;
        if (iter === 0 && onImpact) {
          const impact = Math.abs(
            ((b.vx - a.vx) * contact.nx + (b.vy - a.vy) * contact.ny),
          );
          if (impact > 220) onImpact(contact.px, contact.py, impact, a, b);
        }
        resolveContact(a, b, contact);
        a.sleeping = false;
        a.sleepTimer = 0;
        b.sleeping = false;
        b.sleepTimer = 0;
      }
    }
  }
  // Sleep slow bodies so tall stacks stay calm.
  for (const b of bodies) {
    if (b.static || b.dead || b.sleeping) continue;
    const speed = Math.hypot(b.vx, b.vy) + Math.abs(b.av) * 20;
    if (speed < WORLD.sleepSpeed && b.y > 0) {
      b.sleepTimer++;
      if (b.sleepTimer > WORLD.sleepFrames) {
        b.sleeping = true;
        b.vx = 0;
        b.vy = 0;
        b.av = 0;
      }
    } else {
      b.sleepTimer = 0;
    }
  }
  // Remove bodies that fell out of the world.
  for (const b of bodies) {
    if (!b.static && b.y - b.r > WORLD.height + 200) b.dead = true;
  }
}

// A short-range explosion: radial impulse, stronger near the centre.
export function explode(bodies, x, y, radius, power) {
  for (const b of bodies) {
    if (b.static || b.dead) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist > radius + b.r) continue;
    const falloff = 1 - Math.min(dist / radius, 1);
    const push = power * (0.4 + 0.6 * falloff);
    const nx = dist > 1 ? dx / dist : 0;
    const ny = dist > 1 ? dy / dist : -1;
    b.vx += nx * push * b.invMass * 60;
    b.vy += ny * push * b.invMass * 60 - 60 * falloff;
    // Spin from the offset so the result stays deterministic.
    b.av += dx * 0.002 * falloff;
    b.sleeping = false;
    b.sleepTimer = 0;
  }
}

// Fingerprint of the live bodies, for the determinism self-test.
export function worldFingerprint(bodies) {
  const parts = [];
  for (const b of bodies) {
    if (b.dead) continue;
    parts.push(
      `${b.id}:${b.shape}:${b.x.toFixed(2)},${b.y.toFixed(2)},${b.angle.toFixed(3)},${b.vx.toFixed(2)},${b.vy.toFixed(2)}`,
    );
  }
  return parts.join('|');
}
