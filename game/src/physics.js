// A small 2D rigid-body engine written for this game: circles and rotating rectangles,
// gravity, SAT collision, impulse resolution with restitution and friction, and a mouse
// spring for grabbing. No libraries, no network, deterministic for a fixed step.

import { FIELD, GRAVITY } from './config.js';

let nextId = 1;

/**
 * A body. kind is 'circle' (r) or 'box' (w, h). Static bodies have invMass 0 and never
 * move. `material` names the look ('ball', 'crate', 'plank', 'wheel', 'ground').
 */
export function makeBody(kind, x, y, opts = {}) {
  const density = opts.density ?? 1;
  const body = {
    id: nextId++,
    kind,
    x, y,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    angle: opts.angle ?? 0,
    av: opts.av ?? 0,
    restitution: opts.restitution ?? 0.2,
    friction: opts.friction ?? 0.5,
    material: opts.material ?? 'ball',
    color: opts.color ?? '#ef5350',
    isStatic: !!opts.isStatic,
    r: 0, w: 0, h: 0,
    mass: 0, invMass: 0,
    inertia: 0, invInertia: 0,
    contacts: 0,
  };
  if (kind === 'circle') {
    body.r = opts.r ?? 20;
    body.mass = density * Math.PI * body.r * body.r;
    body.inertia = 0.5 * body.mass * body.r * body.r;
  } else {
    body.w = opts.w ?? 40;
    body.h = opts.h ?? 40;
    body.mass = density * body.w * body.h;
    body.inertia = (body.mass * (body.w * body.w + body.h * body.h)) / 12;
  }
  if (body.isStatic) {
    body.invMass = 0;
    body.invInertia = 0;
  } else {
    body.invMass = 1 / body.mass;
    body.invInertia = 1 / body.inertia;
  }
  return body;
}

/** The four corners of a box body, in world space. */
export function boxCorners(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const hw = body.w / 2;
  const hh = body.h / 2;
  return [
    { x: body.x + (-hw * c - -hh * s), y: body.y + (-hw * s + -hh * c) },
    { x: body.x + (hw * c - -hh * s), y: body.y + (hw * s + -hh * c) },
    { x: body.x + (hw * c - hh * s), y: body.y + (hw * s + hh * c) },
    { x: body.x + (-hw * c - hh * s), y: body.y + (-hw * s + hh * c) },
  ];
}

/** Is the point inside the body (circle test or box local-space test)? */
export function pointInBody(body, px, py) {
  if (body.kind === 'circle') {
    const dx = px - body.x;
    const dy = py - body.y;
    return dx * dx + dy * dy <= body.r * body.r;
  }
  const c = Math.cos(-body.angle);
  const s = Math.sin(-body.angle);
  const dx = px - body.x;
  const dy = py - body.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  return Math.abs(lx) <= body.w / 2 && Math.abs(ly) <= body.h / 2;
}

/** Rough radius used for broad-phase culling and star checks. */
export function bodyRadius(body) {
  if (body.kind === 'circle') return body.r;
  return Math.hypot(body.w, body.h) / 2;
}

// ---- collision detection: each returns null, or { nx, ny, depth, points } ----
// `points` holds up to two contact points: a stack needs two, one at a corner alone
// would spin every crate over. `nx, ny` point from A toward B.

function circleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const sum = a.r + b.r;
  if (distSq >= sum * sum || distSq === 0) return null;
  const dist = Math.sqrt(distSq);
  return {
    nx: dx / dist, ny: dy / dist, depth: sum - dist,
    points: [{ x: a.x + (dx / dist) * a.r, y: a.y + (dy / dist) * a.r }],
  };
}

function circleBox(circle, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const hw = box.w / 2;
  const hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  const inside = cx === lx && cy === ly;
  let nx;
  let ny;
  let depth;
  let px;
  let py;
  if (inside) {
    // Circle centre inside the box: push out along the least-penetration axis.
    const pushLeft = lx + hw;
    const pushRight = hw - lx;
    const pushUp = ly + hh;
    const pushDown = hh - ly;
    const min = Math.min(pushLeft, pushRight, pushUp, pushDown);
    let localX = 0;
    let localY = 0;
    if (min === pushLeft) localX = -1;
    else if (min === pushRight) localX = 1;
    else if (min === pushUp) localY = -1;
    else localY = 1;
    const wc = Math.cos(box.angle);
    const ws = Math.sin(box.angle);
    nx = localX * wc - localY * ws;
    ny = localX * ws + localY * wc;
    depth = min + circle.r;
    px = circle.x;
    py = circle.y;
  } else {
    const ox = lx - cx;
    const oy = ly - cy;
    const distSq = ox * ox + oy * oy;
    if (distSq >= circle.r * circle.r) return null;
    const dist = Math.sqrt(distSq);
    const wc = Math.cos(box.angle);
    const ws = Math.sin(box.angle);
    nx = (ox * wc - oy * ws) / dist;
    ny = (ox * ws + oy * wc) / dist;
    depth = circle.r - dist;
    px = box.x + (cx * wc - cy * ws);
    py = box.y + (cx * ws + cy * wc);
  }
  return { nx, ny, depth, points: [{ x: px, y: py }] };
}

function pointInBox(box, px, py) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = px - box.x;
  const dy = py - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  return Math.abs(lx) <= box.w / 2 + 0.5 && Math.abs(ly) <= box.h / 2 + 0.5;
}

function projectOnto(points, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of points) {
    const d = p.x * ax + p.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function boxBox(a, b) {
  const cornersA = boxCorners(a);
  const cornersB = boxCorners(b);
  const axes = [
    { x: Math.cos(a.angle), y: Math.sin(a.angle) },
    { x: -Math.sin(a.angle), y: Math.cos(a.angle) },
    { x: Math.cos(b.angle), y: Math.sin(b.angle) },
    { x: -Math.sin(b.angle), y: Math.cos(b.angle) },
  ];
  let bestDepth = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = projectOnto(cornersA, axis.x, axis.y);
    const pb = projectOnto(cornersB, axis.x, axis.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < bestDepth) {
      bestDepth = overlap;
      bestAxis = axis;
    }
  }
  // Normal must point from A toward B.
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Contact points: the vertices of each box inside the other, deepest first, at
  // most two — two points under a flat face keep a stack from spinning over.
  // Edge-to-edge crossings hold no vertex inside; fall back to the midpoint.
  const minB = Math.min(...cornersB.map((p) => p.x * nx + p.y * ny));
  const maxA = Math.max(...cornersA.map((p) => p.x * nx + p.y * ny));
  const candidates = [];
  for (const p of cornersA) {
    if (pointInBox(b, p.x, p.y)) {
      candidates.push({ x: p.x, y: p.y, depth: p.x * nx + p.y * ny - minB });
    }
  }
  for (const p of cornersB) {
    if (pointInBox(a, p.x, p.y)) {
      candidates.push({ x: p.x, y: p.y, depth: maxA - (p.x * nx + p.y * ny) });
    }
  }
  candidates.sort((p, q) => q.depth - p.depth);
  const points = candidates.slice(0, 2).map((p) => ({ x: p.x, y: p.y }));
  if (points.length === 0) points.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  return { nx, ny, depth: bestDepth, points };
}

export function collide(a, b) {
  if (a.kind === 'circle' && b.kind === 'circle') return circleCircle(a, b);
  if (a.kind === 'circle' && b.kind === 'box') {
    const hit = circleBox(a, b);
    if (!hit) return null;
    return { nx: -hit.nx, ny: -hit.ny, depth: hit.depth, points: hit.points };
  }
  if (a.kind === 'box' && b.kind === 'circle') return circleBox(b, a);
  return boxBox(a, b);
}

// ---- resolution ----

function applyImpulse(body, jx, jy, px, py) {
  if (body.invMass === 0) return;
  body.vx += jx * body.invMass;
  body.vy += jy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.av += (rx * jy - ry * jx) * body.invInertia;
}

function resolveContact(a, b, hit, correctPositions) {
  let hardest = 0;
  for (const point of hit.points) {
    const speed = resolvePoint(a, b, hit, point);
    if (speed > hardest) hardest = speed;
  }
  // Positional correction exactly once per substep (the first solver pass): the
  // contacts are collected once per substep, so re-applying the same stale depth
  // on later passes would push bodies apart many times over and explode stacks.
  if (!correctPositions) return hardest;
  const percent = 0.8;
  const slop = 0.5;
  const correction = (Math.max(hit.depth - slop, 0) / (a.invMass + b.invMass)) * percent;
  if (correction > 0) {
    const shiftA = Math.min(correction * a.invMass, 10);
    const shiftB = Math.min(correction * b.invMass, 10);
    a.x -= hit.nx * shiftA;
    a.y -= hit.ny * shiftA;
    b.x += hit.nx * shiftB;
    b.y += hit.ny * shiftB;
  }
  return hardest;
}

function resolvePoint(a, b, hit, point) {
  const rxA = point.x - a.x;
  const ryA = point.y - a.y;
  const rxB = point.x - b.x;
  const ryB = point.y - b.y;
  const rvx = (b.vx - b.av * ryB) - (a.vx - a.av * ryA);
  const rvy = (b.vy + b.av * rxB) - (a.vy + a.av * rxA);
  const vn = rvx * hit.nx + rvy * hit.ny;
  if (vn >= 0) return 0;
  const rnA = rxA * hit.ny - ryA * hit.nx;
  const rnB = rxB * hit.ny - ryB * hit.nx;
  const kn = a.invMass + b.invMass + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
  if (kn === 0) return 0;
  const restitution = vn < -60 ? Math.max(a.restitution, b.restitution) : 0;
  const jn = (-(1 + restitution) * vn) / kn;
  const jx = jn * hit.nx;
  const jy = jn * hit.ny;
  applyImpulse(a, -jx, -jy, point.x, point.y);
  applyImpulse(b, jx, jy, point.x, point.y);
  // Friction, clamped by the normal impulse.
  const tx = -hit.ny;
  const ty = hit.nx;
  const rvx2 = (b.vx - b.av * ryB) - (a.vx - a.av * ryA);
  const rvy2 = (b.vy + b.av * rxB) - (a.vy + a.av * rxA);
  const vt = rvx2 * tx + rvy2 * ty;
  const rtA = rxA * ty - ryA * tx;
  const rtB = rxB * ty - ryB * tx;
  const kt = a.invMass + b.invMass + a.invInertia * rtA * rtA + b.invInertia * rtB * rtB;
  if (kt > 0) {
    const mu = Math.sqrt(a.friction * b.friction);
    let jt = -vt / kt;
    jt = Math.max(-mu * jn, Math.min(mu * jn, jt));
    applyImpulse(a, -jt * tx, -jt * ty, point.x, point.y);
    applyImpulse(b, jt * tx, jt * ty, point.x, point.y);
  }
  return Math.abs(vn);
}

/**
 * Advance `bodies` by dt seconds under gravity scaled by `gravityScale`. `onImpact`
 * is called with (speed, x, y) for hard hits, so the game can play a thud.
 */
export function stepPhysics(bodies, dt, gravityScale, onImpact) {
  // Four substeps and twenty solver passes: a tall stack only settles when the
  // sequential impulses get enough passes to converge (fewer passes let a loaded
  // tower shear itself apart within seconds).
  const substeps = 4;
  const h = dt / substeps;
  for (let s = 0; s < substeps; s += 1) {
    for (const body of bodies) {
      if (body.isStatic) continue;
      body.vy += GRAVITY * gravityScale * h;
      body.vx *= 0.999;
      body.vy *= 0.999;
      body.av *= 0.995;
      body.x += body.vx * h;
      body.y += body.vy * h;
      body.angle += body.av * h;
      body.contacts = 0;
    }
    // Collect contacts (naive broad phase: the yard caps bodies at a few hundred).
    const contacts = [];
    for (let i = 0; i < bodies.length; i += 1) {
      const a = bodies[i];
      for (let j = i + 1; j < bodies.length; j += 1) {
        const b = bodies[j];
        if (a.invMass === 0 && b.invMass === 0) continue;
        const rr = bodyRadius(a) + bodyRadius(b);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (dx * dx + dy * dy > rr * rr) continue;
        const hit = collide(a, b);
        if (hit) contacts.push([a, b, hit]);
      }
    }
    for (let iter = 0; iter < 20; iter += 1) {
      for (const [a, b, hit] of contacts) {
        const speed = resolveContact(a, b, hit, iter === 0);
        if (iter === 0 && speed > 260 && onImpact) onImpact(speed, hit.points[0].x, hit.points[0].y);
        a.contacts += 1;
        b.contacts += 1;
      }
    }
    // Settle: a slow body resting on something stops jittering.
    for (const body of bodies) {
      if (body.isStatic || body.contacts === 0) continue;
      const speedSq = body.vx * body.vx + body.vy * body.vy;
      if (speedSq < 16) {
        body.vx *= 0.6;
        body.vy *= 0.6;
        body.av *= 0.6;
      }
    }
  }
  // Bodies that fell far below the yard are gone for good.
  return bodies.filter((body) => body.isStatic || body.y < FIELD.height + 400);
}

/** A radial blast: pushes every dynamic body away from (x, y). Returns bodies hit. */
export function explode(bodies, x, y, radius, power) {
  const hit = [];
  for (const body of bodies) {
    if (body.isStatic) continue;
    const dx = body.x - x;
    const dy = body.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist > radius) continue;
    const falloff = 1 - dist / radius;
    const nx = dist === 0 ? 0 : dx / dist;
    const ny = dist === 0 ? -1 : dy / dist;
    const impulse = power * falloff;
    body.vx += nx * impulse * body.invMass * 60;
    body.vy += (ny * impulse - impulse * 0.45) * body.invMass * 60;
    body.av += (((body.id * 2654435761) % 1000) / 1000 - 0.5) * 6 * falloff;
    hit.push(body);
  }
  return hit;
}
