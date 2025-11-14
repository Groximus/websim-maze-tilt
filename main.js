import { Engine, Render, Runner, Bodies, Composite, Body, Events } from "matter-js";
import { generateMaze } from "./maze.js";

const canvas = document.getElementById("game");
const statusEl = document.getElementById("status");
const engine = Engine.create();
engine.gravity.scale = 0.002; // gentle gravity
const render = Render.create({
  canvas,
  engine,
  options: {
    wireframes: false,
    background: "#151515",
    width: window.innerWidth,
    height: window.innerHeight,
    pixelRatio: window.devicePixelRatio
  }
});
Render.run(render);
const runner = Runner.create();
Runner.run(runner, engine);

// layout
const W = render.options.width;
const H = render.options.height;
const margin = Math.min(W, H) * 0.06;
const boardSize = Math.min(W, H) - margin * 2;
const originX = (W - boardSize) / 2;
const originY = (H - boardSize) / 2;

// tilt state with inertia
let tiltX = 0, tiltY = 0;
let velX = 0, velY = 0;
const damping = 0.92;
const sensitivity = 0.0022;

// input
let dragging = false;
let lastP = null;
const onPointerDown = (e) => {
  dragging = true;
  lastP = pointFromEvent(e);
};
const onPointerMove = (e) => {
  if (!dragging) return;
  const p = pointFromEvent(e);
  const dx = p.x - lastP.x;
  const dy = p.y - lastP.y;
  // map drag to tilt (centered around board center)
  velX += dy * sensitivity;
  velY += dx * sensitivity;
  lastP = p;
};
const onPointerUp = () => { dragging = false; }
canvas.addEventListener("pointerdown", onPointerDown, { passive: true });
canvas.addEventListener("pointermove", onPointerMove, { passive: true });
canvas.addEventListener("pointerup", onPointerUp, { passive: true });
canvas.addEventListener("pointercancel", onPointerUp, { passive: true });
function pointFromEvent(e) {
  return { x: e.clientX, y: e.clientY }
}

let ball, exitSensor;
let walls = [];
startNewMaze();

Events.on(runner, "tick", () => {
  // inertia update
  velX *= damping;
  velY *= damping;
  tiltX += velX;
  tiltY += velY;

  // clamp tilt range
  const maxTilt = 0.45; // ~26 degrees
  tiltX = Math.max(-maxTilt, Math.min(maxTilt, tiltX));
  tiltY = Math.max(-maxTilt, Math.min(maxTilt, tiltY));

  // gravity vector from tilt
  engine.gravity.x = Math.sin(tiltY) * 1.0;
  engine.gravity.y = Math.sin(tiltX) * 1.0;

  // subtle friction to keep motion smooth
  if (ball) {
    ball.frictionAir = 0.02;
  }
});

Events.on(engine, "collisionStart", (ev) => {
  for (const pair of ev.pairs) {
    const { bodyA, bodyB } = pair;
    if (bodyA === exitSensor || bodyB === exitSensor) {
      win();
      break;
    }
  }
});

function startNewMaze() {
  // clear world
  Composite.clear(engine.world, false);
  walls = [];
  exitSensor = null;
  ball = null;

  const rows = 12;
  const cols = 12;
  const { grid, start, exit } = generateMaze(rows, cols);
  const cell = boardSize / Math.max(rows, cols);

  // board boundary walls
  const thickness = Math.max(6, Math.floor(boardSize * 0.012));
  const left = Bodies.rectangle(originX, originY + boardSize / 2, thickness, boardSize + thickness * 2, { isStatic: true, render: wallStyle() });
  const right = Bodies.rectangle(originX + boardSize, originY + boardSize / 2, thickness, boardSize + thickness * 2, { isStatic: true, render: wallStyle() });
  const top = Bodies.rectangle(originX + boardSize / 2, originY, boardSize + thickness * 2, thickness, { isStatic: true, render: wallStyle() });
  const bottom = Bodies.rectangle(originX + boardSize / 2, originY + boardSize, boardSize + thickness * 2, thickness, { isStatic: true, render: wallStyle() });
  Composite.add(engine.world, [left, right, top, bottom]);

  // maze interior walls
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cellX = originX + c * cell;
      const cellY = originY + r * cell;
      const w = grid[r][c].walls;
      if (w.top) walls.push(Bodies.rectangle(cellX + cell / 2, cellY, cell, thickness, { isStatic: true, render: wallStyle() }));
      if (w.left) walls.push(Bodies.rectangle(cellX, cellY + cell / 2, thickness, cell, { isStatic: true, render: wallStyle() }));
      if (w.right) walls.push(Bodies.rectangle(cellX + cell, cellY + cell / 2, thickness, cell, { isStatic: true, render: wallStyle() }));
      if (w.bottom) walls.push(Bodies.rectangle(cellX + cell / 2, cellY + cell, cell, thickness, { isStatic: true, render: wallStyle() }));
    }
  }
  Composite.add(engine.world, walls);

  // entrance and exit openings already carved; add exit sensor tile
  const exitX = originX + exit.col * cell + cell / 2;
  const exitY = originY + exit.row * cell + cell - thickness * 2;
  exitSensor = Bodies.rectangle(exitX, exitY, cell * 0.7, cell * 0.7, {
    isStatic: true,
    isSensor: true,
    render: {
      fillStyle: "rgba(60, 200, 120, 0.25)",
      strokeStyle: "rgba(60, 200, 120, 0.9)",
      lineWidth: 2
    }
  });
  Composite.add(engine.world, exitSensor);

  // ball at entrance
  const startX = originX + start.col * cell + cell / 2;
  const startY = originY + start.row * cell + thickness * 2;
  ball = Bodies.circle(startX, startY, Math.max(8, cell * 0.28), {
    restitution: 0.15,
    friction: 0.05,
    frictionStatic: 0.2,
    density: 0.002,
    render: {
      fillStyle: "#e7b447",
      strokeStyle: "#caa251",
      lineWidth: 2
    }
  });
  Composite.add(engine.world, ball);

  // reset tilt and message
  tiltX = 0; tiltY = 0; velX = 0; velY = 0;
  setStatus("Tilt the maze by dragging");
}

function wallStyle() {
  return {
    fillStyle: "#222",
    strokeStyle: "#3a3a3a",
    lineWidth: 1
  };
}

function setStatus(t) {
  statusEl.textContent = t || "";
}

function win() {
  setStatus("Exit reached! New maze...");
  // small effect: nudge ball
  Body.setVelocity(ball, { x: 0, y: 0 });
  setTimeout(() => {
    startNewMaze();
  }, 800);
}

// resize handling (keep one-screen, no scroll)
window.addEventListener("resize", () => {
  render.canvas.width = window.innerWidth;
  render.canvas.height = window.innerHeight;
  render.options.width = window.innerWidth;
  render.options.height = window.innerHeight;
});