// Pointer and keyboard input: which tool is active, where the pointer is in yard
// coordinates, and what a click does for each tool. The canvas element owns the
// listeners; main.js owns the toolbar buttons that call the same actions.

import { TOOLS } from './config.js';
import { addBall, addCrate, addPlank, addWheel, bodyAt, detonate, removeBody } from './world.js';

export function createInput(canvas, world, hooks) {
  const input = {
    tool: 'grab',
    pointer: null,
    hoverBody: null,
    previewAngle: 0,
    dragging: false,
  };

  function toYard(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function spawnAt(tool, x, y) {
    if (tool === 'ball') addBall(world, x, y);
    else if (tool === 'crate') addCrate(world, x, y);
    else if (tool === 'plank') addPlank(world, x, y, { angle: input.previewAngle });
    else if (tool === 'wheel') addWheel(world, x, y);
    else if (tool === 'bomb') detonate(world, x, y);
  }

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    const point = toYard(event);
    input.pointer = point;
    input.dragging = true;
    if (input.tool === 'grab') {
      const body = bodyAt(world, point.x, point.y);
      if (body) world.grab = { body, x: point.x, y: point.y };
    } else if (input.tool === 'eraser') {
      const body = bodyAt(world, point.x, point.y);
      if (body) removeBody(world, body);
    } else {
      spawnAt(input.tool, point.x, point.y);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const point = toYard(event);
    input.pointer = point;
    if (world.grab) {
      world.grab.x = point.x;
      world.grab.y = point.y;
    }
    input.hoverBody = input.tool === 'eraser' ? bodyAt(world, point.x, point.y) : null;
    if (input.tool === 'plank' && !input.dragging) {
      input.previewAngle = (Math.sin(point.x * 0.01) * 0.35);
    }
  });

  canvas.addEventListener('pointerup', () => {
    input.dragging = false;
    world.grab = null;
  });

  canvas.addEventListener('pointerleave', () => {
    input.pointer = null;
    input.hoverBody = null;
    if (!input.dragging) world.grab = null;
  });

  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'SELECT')) return;
    const tool = TOOLS.find((t) => t.key === event.key);
    if (tool) {
      hooks.selectTool(tool.id);
      return;
    }
    if (event.code === 'Space') {
      event.preventDefault();
      hooks.togglePause();
    } else if (event.key === 'r' || event.key === 'R') {
      hooks.reset();
    } else if (event.key === 'c' || event.key === 'C') {
      hooks.clear();
    }
  });

  return input;
}
