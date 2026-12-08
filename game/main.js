// main.js — game state, input, the frame loop, ball physics, goals and
// the clock. One job: running the match. Boot: reads ?shot= to stage a
// deterministic screenshot scene, otherwise starts a live match.

import { project, PITCH_W, PITCH_H, PITCH_TOP, PITCH_SPAN, GOAL_CY, GOAL_HALF, CROSSBAR_Z } from './pitch.js';
import { makeTeams, resetKickoff, allPlayers } from './teams.js';
import { chooseReceiver, startPass, updatePass } from './passing.js';
import { releaseShot, updateShotBall, CHARGE_TIME } from './shooting.js';
import { drain, regen, moveSpeed, isGassed, SPRINT_DRAIN } from './stamina.js';
import { updateDefenders, updateSupport } from './pressing.js';
import { makeCrowd, startEruption, updateCrowd } from './crowd.js';
import { drawGame } from './render.js';
import { initAudio, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const MATCH_LENGTH = 90 * 60;      // 90:00 in match-seconds
const CLOCK_RATE = 30;             // match-seconds per real second
const GOAL_PAUSE = 3.2;            // seconds of celebration before kickoff

function freshStats() {
  return { passes: 0, bestChain: 0, shots: 0, interceptions: 0, turnovers: 0, avgStamina: 100 };
}

function createState() {
  const state = {
    players: makeTeams(),
    ball: { x: 50, y: 32, z: 0, vx: 0, vy: 0, vz: 0, owner: null },
    ballTrail: [],
    possession: 'vale',
    chain: 0,
    pass: null,
    shot: null,
    charging: null,
    score: { vale: 0, iron: 0 },
    clock: 0,
    phase: 'play', // play | goal | fulltime
    phaseT: 0,
    bannerT: 0,
    netBulge: null,
    crowd: { ...makeCrowd(), level: 62, eruption: false, eruptionT: 0 },
    stats: freshStats(),
    controlled: null,
    frozen: false, // staged screenshot mode: render, never advance
    animTime: 0,
    lastScorer: null,
  };
  resetKickoff(state, 'vale');
  state.controlled = state.ball.owner;
  return state;
}

const state = createState();

// ---- input ---------------------------------------------------------------
const keys = {};
let mouse = { x: 0, y: 0, clicked: false, clickWorld: null };

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  keys[e.key.toLowerCase()] = true;
  initAudio();
  if (e.key.toLowerCase() === 'r' && state.phase === 'fulltime') restartMatch();
  if (e.key.toLowerCase() === 'x' && !state.frozen) tryPass(null);
  if (e.key === ' ' && !state.frozen) {
    if (state.charging == null && state.ball.owner === state.controlled) state.charging = 0;
  }
});
window.addEventListener('keyup', (e) => {
  keys[e.key.toLowerCase()] = false;
  if (e.key === ' ' && state.charging != null) {
    const charge = Math.min(1, state.charging / CHARGE_TIME);
    const aimY = (keys['arrowup'] || keys['w'] ? -1 : 0) + (keys['arrowdown'] || keys['s'] ? 1 : 0);
    if (releaseShot(state, charge, aimY)) {
      sfx.whoosh();
      if (state.shot && state.shot.rising) state.crowd.level = Math.min(100, state.crowd.level + 6);
    }
    state.charging = null;
  }
});
canvas.addEventListener('mousedown', (e) => {
  initAudio();
  const r = canvas.getBoundingClientRect();
  const sx = (e.clientX - r.left) * (canvas.width / r.width);
  const sy = (e.clientY - r.top) * (canvas.height / r.height);
  mouse.clicked = true;
  mouse.clickWorld = screenToWorld(sx, sy);
  if (!state.frozen) tryPass(mouse.clickWorld);
});
canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
  mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
});

// Invert the trapezoid projection to turn a screen click into a pitch point.
function screenToWorld(sx, sy) {
  const t = Math.max(0, Math.min(1, (sy - PITCH_TOP) / PITCH_SPAN));
  const xFar = 130, xNear = 60;
  const spanFar = 1020, spanNear = 1160;
  const x0 = xFar + (xNear - xFar) * t;
  const span = spanFar + (spanNear - spanFar) * t;
  const wx = Math.max(0, Math.min(100, ((sx - x0) / span) * 100));
  const wy = t * 64;
  return { x: wx, y: wy };
}

function tryPass(click) {
  if (state.pass || state.shot || !state.ball.owner) return;
  if (state.ball.owner !== state.controlled && state.ball.owner.team !== 'vale') return;
  const owner = state.ball.owner;
  const aimX = (keys['arrowright'] || keys['d'] ? 1 : 0) - (keys['arrowleft'] || keys['a'] ? 1 : 0);
  const aimY = (keys['arrowdown'] || keys['s'] ? 1 : 0) - (keys['arrowup'] || keys['w'] ? 1 : 0);
  const receiver = chooseReceiver(state, aimX || (owner.team === 'vale' ? 1 : -1), aimY, click);
  if (receiver && startPass(state, receiver)) sfx.kick();
}

function restartMatch() {
  const keepCrowd = state.crowd;
  const fresh = createState();
  fresh.crowd = keepCrowd;
  Object.assign(state, fresh);
  state.controlled = state.ball.owner;
}

// ---- the controlled player ------------------------------------------------
function updateControlled(dt) {
  // Whoever on Vale is nearest the ball is the one you drive.
  const ball = state.ball;
  let best = null;
  let bestD = Infinity;
  for (const p of state.players.vale) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  state.controlled = best;
  const p = best;
  if (!p) return;

  let ix = (keys['arrowright'] || keys['d'] ? 1 : 0) - (keys['arrowleft'] || keys['a'] ? 1 : 0);
  let iy = (keys['arrowdown'] || keys['s'] ? 1 : 0) - (keys['arrowup'] || keys['w'] ? 1 : 0);
  const sprinting = !!(keys['shift']);
  if (ix || iy) {
    const len = Math.hypot(ix, iy);
    ix /= len; iy /= len;
    const sp = moveSpeed(p, sprinting);
    p.vx = ix * sp; p.vy = iy * sp;
    p.x = Math.max(1, Math.min(99, p.x + p.vx * dt));
    p.y = Math.max(1, Math.min(63, p.y + p.vy * dt));
    if (sprinting) drain(p, SPRINT_DRAIN, dt);
    else regen(p, dt);
  } else {
    p.vx = 0; p.vy = 0;
    regen(p, dt);
  }
  // The ball sticks to its carrier.
  if (ball.owner === p) {
    ball.x = p.x + (p.team === 'vale' ? 1.6 : -1.6);
    ball.y = p.y;
    ball.z = 0;
  }
  if (state.charging != null) state.charging += dt;
}

// ---- ball physics ---------------------------------------------------------
function updateBall(dt) {
  const b = state.ball;
  if (b.owner) return;
  if (state.pass) return; // passing.js moves it
  updateShotBall(state, dt);
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  // Friction on the ground; air drag while rising.
  const fr = b.z > 0.2 ? 0.12 : 0.55;
  b.vx *= Math.max(0, 1 - fr * dt);
  b.vy *= Math.max(0, 1 - fr * dt);
  // Trail for the motion blur.
  state.ballTrail.push({ x: b.x, y: b.y, z: b.z });
  if (state.ballTrail.length > 10) state.ballTrail.shift();
  // Elastic touchlines: play stays continuous, no throw-ins.
  if (b.y < 1.5) { b.y = 1.5; b.vy = Math.abs(b.vy) * 0.6; }
  if (b.y > 62.5) { b.y = 62.5; b.vy = -Math.abs(b.vy) * 0.6; }
  // Goal lines outside the mouth bounce back too.
  const inMouth = b.y > GOAL_CY - GOAL_HALF && b.y < GOAL_CY + GOAL_HALF;
  if (b.x < 1 && !inMouth) { b.x = 1; b.vx = Math.abs(b.vx) * 0.6; }
  if (b.x > 99 && !inMouth) { b.x = 99; b.vx = -Math.abs(b.vx) * 0.6; }
  // A loose ball near a player is picked up.
  if (Math.hypot(b.vx, b.vy) < 14 && b.z < 1) {
    for (const p of allPlayers(state)) {
      if (Math.hypot(p.x - b.x, p.y - b.y) < 2.2) {
        if (state.shot) state.shot = null;
        b.owner = p;
        p.hasBall = true;
        state.possession = p.team;
        b.vx = 0; b.vy = 0; b.vz = 0; b.z = 0;
        break;
      }
    }
  }
}

// ---- goals ----------------------------------------------------------------
function checkGoal() {
  const b = state.ball;
  if (b.owner || state.pass || state.phase !== 'play') return;
  const inMouth = b.y > GOAL_CY - GOAL_HALF && b.y < GOAL_CY + GOAL_HALF;
  if (!inMouth || b.z > CROSSBAR_Z) return;
  if (b.x <= 0.5) {
    // Ball crossed the left line: Ironport's goal, Vale scores.
    scoreGoal('vale', 'left');
  } else if (b.x >= 99.5) {
    scoreGoal('iron', 'right');
  }
}

function scoreGoal(teamId, side) {
  state.score[teamId] += 1;
  state.phase = 'goal';
  state.phaseT = 0;
  state.bannerT = 3.2;
  state.netBulge = side;
  state.lastScorer = teamId;
  state.shot = null;
  state.ball.vx = 0; state.ball.vy = 0; state.ball.vz = 0;
  state.ball.x = side === 'left' ? 1.5 : 98.5;
  state.ball.y = GOAL_CY;
  state.ball.z = 1;
  startEruption(state);
  sfx.thud();
  sfx.cheer();
}

// ---- clock ----------------------------------------------------------------
function updateClock(dt) {
  if (state.phase === 'fulltime') return;
  state.clock += CLOCK_RATE * dt;
  if (state.clock >= MATCH_LENGTH) {
    state.clock = MATCH_LENGTH;
    state.phase = 'fulltime';
    state.phaseT = 0;
    // Final average stamina across both teams.
    const all = allPlayers(state);
    state.stats.avgStamina = all.reduce((a, p) => a + p.stamina, 0) / all.length;
  }
}

// ---- frame loop -----------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.frozen) {
    state.animTime += dt;
    if (state.phase === 'goal') {
      state.phaseT += dt;
      state.bannerT -= dt;
      if (state.phaseT > GOAL_PAUSE) {
        state.phase = 'play';
        state.netBulge = null;
        resetKickoff(state, state.lastScorer === 'vale' ? 'iron' : 'vale');
        state.controlled = state.ball.owner;
      }
    } else if (state.phase === 'play') {
      updateControlled(dt);
      updatePass(state, dt);
      updateBall(dt);
      checkGoal();
      updateDefenders(state, dt);
      updateSupport(state, dt);
      updateClock(dt);
    }
    updateCrowd(state, dt);
  }
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}

// ---- staged screenshot scenes --------------------------------------------
// ?shot=cover|buildup|goal|fulltime freezes the match in a composed state
// built from the game's own code, so each screenshot is a real render.
function stageShot(kind) {
  state.frozen = true;
  if (kind === 'cover') {
    state.score = { vale: 2, iron: 1 };
    state.clock = 78 * 60 + 12;
    state.chain = 4;
    state.animTime = 1.4;
    const fw = state.players.vale.find((p) => p.role === 'FW' && p.num === 6);
    fw.x = 76; fw.y = 30; fw.stamina = 64;
    state.controlled = fw;
    state.ball.owner = null;
    state.ball.x = 86; state.ball.y = 29; state.ball.z = 6; state.ball.vz = 12;
    state.ball.vx = 30; state.ball.vy = -2;
    state.shot = { rising: true, trail: [], targetY: 27, shooter: fw, power: 1.4 };
    for (let i = 0; i < 18; i++) {
      state.shot.trail.push({ x: 76 + i * 0.55, y: 30 - i * 0.06, z: Math.sin((i / 18) * Math.PI) * 6 });
    }
    const gk = state.players.iron.find((p) => p.role === 'GK');
    gk.x = 96; gk.y = 27; gk.dive = 0.85; gk.diveDir = -1;
    const df = state.players.iron[1]; df.x = 84; df.y = 36; df.stamina = 41;
    const mf = state.players.vale[3]; mf.x = 64; mf.y = 38;
    const fw2 = state.players.vale.find((p) => p.role === 'FW' && p.num === 7);
    fw2.x = 70; fw2.y = 44;
    state.crowd.level = 88;
  } else if (kind === 'buildup') {
    state.score = { vale: 1, iron: 0 };
    state.clock = 34 * 60 + 5;
    state.chain = 3;
    state.animTime = 2.1;
    const mf = state.players.vale[3];
    mf.x = 46; mf.y = 30; mf.stamina = 82;
    state.controlled = mf;
    state.ball.owner = null;
    const recv = state.players.vale.find((p) => p.role === 'FW' && p.num === 6);
    recv.x = 66; recv.y = 22;
    state.pass = { fromX: 46, fromY: 30, to: recv, t: 0.18, dur: 0.36, trail: [] };
    for (let i = 0; i < 8; i++) {
      state.pass.trail.push({ x: 46 + i * 2.5, y: 30 - i * 1 });
    }
    state.ball.x = 56; state.ball.y = 25; state.ball.z = 0;
    const pr1 = state.players.iron[3]; pr1.x = 52; pr1.y = 33; pr1.stamina = 38;
    const pr2 = state.players.iron[4]; pr2.x = 60; pr2.y = 40; pr2.stamina = 22;
    const df = state.players.iron[1]; df.x = 78; df.y = 28;
    const fw2 = state.players.vale.find((p) => p.role === 'FW' && p.num === 7);
    fw2.x = 58; fw2.y = 46;
    state.crowd.level = 74;
  } else if (kind === 'goal') {
    state.score = { vale: 3, iron: 1 };
    state.clock = 81 * 60 + 47;
    state.chain = 0;
    state.animTime = 1.2;
    state.phase = 'goal';
    state.bannerT = 3;
    state.netBulge = 'right';
    state.ball.owner = null;
    state.ball.x = 101; state.ball.y = 28; state.ball.z = 2;
    state.ball.vx = 0; state.ball.vy = 0; state.ball.vz = 0;
    const fw = state.players.vale.find((p) => p.role === 'FW' && p.num === 6);
    fw.x = 90; fw.y = 34; fw.stamina = 58;
    state.controlled = fw;
    const gk = state.players.iron.find((p) => p.role === 'GK');
    gk.x = 96.5; gk.y = 24; gk.dive = 1; gk.diveDir = -1;
    state.crowd.level = 100;
    startEruption(state);
    state.crowd.eruptionT = 1.2;
    // Freeze the confetti mid-fall at a readable moment.
    for (const p of state.crowd.confetti) {
      p.y = 100 + ((p.x * 7) % 190);
    }
  } else if (kind === 'fulltime') {
    state.score = { vale: 3, iron: 1 };
    state.clock = MATCH_LENGTH;
    state.phase = 'fulltime';
    state.animTime = 0.6;
    state.stats = { passes: 41, bestChain: 5, shots: 9, interceptions: 3, turnovers: 6, avgStamina: 61 };
    state.crowd.level = 93;
    const fw = state.players.vale.find((p) => p.role === 'FW' && p.num === 6);
    fw.x = 60; fw.y = 30;
    state.controlled = fw;
  }
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) stageShot(shot);

requestAnimationFrame(frame);
