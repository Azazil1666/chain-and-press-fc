// shooting.js — the shot: charging, the CHAIN x STAMINA formula, the
// rising arc, and the trail a top-corner rocket leaves behind.
// One job: turning a charged shot into a ball that rises.

import { chainBonus, CHAIN_MAX } from './passing.js';
import { isGassed } from './stamina.js';

export const CHARGE_TIME = 0.9; // seconds of holding to reach 100%
export const SHOT_SPEED = 62;   // base shot speed, world units / second

// Shot parameters for the current state: power and scatter are set by the
// pass chain (up) and by stamina (down when GASSED).
export function shotParams(state, charge) {
  const bonus = chainBonus(state.chain);
  const gassed = state.ball.owner ? isGassed(state.ball.owner) : false;
  let power = (0.45 + 0.55 * charge) * bonus.power;
  let scatter = (1 - charge * 0.45) * bonus.scatter;
  if (gassed) {
    power *= 0.85;
    scatter *= 1.4; // GASSED shots fly wide and flat
  }
  return { power, scatter, gassed, rising: state.chain >= 3 && charge > 0.55 };
}

// Aim at the goal the carrier attacks, picking a corner from the vertical
// aim input (-1 top corner, 0 middle, 1 bottom corner in screen terms).
export function releaseShot(state, charge, aimY) {
  const owner = state.ball.owner;
  if (!owner) return false;
  const dir = owner.team === 'vale' ? 1 : -1;
  const goalX = dir > 0 ? 100 : 0;
  const { power, scatter, rising } = shotParams(state, charge);
  // Target a corner: spread the aim across the mouth, scatter widens it.
  const spread = (Math.random() * 2 - 1) * scatter * 7;
  const targetY = 32 + aimY * 5.5 + spread;
  const dx = goalX - state.ball.x;
  const dy = targetY - state.ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = SHOT_SPEED * power;
  owner.hasBall = false;
  state.ball.owner = null;
  state.ball.vx = (dx / dist) * speed;
  state.ball.vy = (dy / dist) * speed;
  // A rising shot leaves the ground fast and arcs; a flat one stays low.
  state.ball.vz = rising ? 26 + charge * 10 : 6 + charge * 8;
  state.ball.z = 0.5;
  state.shot = {
    rising,
    trail: [],
    targetY,
    shooter: owner,
    power,
  };
  state.stats.shots += 1;
  state.chain = 0; // the chain is spent on the shot
  return true;
}

// Ball flight with gravity: z rises then falls back to the ground.
export function updateShotBall(state, dt) {
  const b = state.ball;
  if (b.owner || state.pass) return;
  b.z += b.vz * dt;
  b.vz -= 46 * dt; // gravity in z units
  if (b.z <= 0) {
    b.z = 0;
    if (Math.abs(b.vz) > 6) { b.vz = -b.vz * 0.35; } // small bounce
    else b.vz = 0;
  }
  if (state.shot) {
    state.shot.trail.push({ x: b.x, y: b.y, z: b.z });
    if (state.shot.trail.length > 22) state.shot.trail.shift();
  }
}

// The arc trail: a rising shot draws a tall golden arc, a flat shot a low
// white streak. The arc is the tell that a CHAIN x3+ shot is coming.
export function drawShotTrail(ctx, state, project) {
  const shot = state.shot;
  if (!shot || shot.trail.length < 2) return;
  ctx.save();
  for (let i = 1; i < shot.trail.length; i++) {
    const a = project(shot.trail[i - 1].x, shot.trail[i - 1].y, shot.trail[i - 1].z);
    const b = project(shot.trail[i].x, shot.trail[i].y, shot.trail[i].z);
    const f = i / shot.trail.length;
    ctx.strokeStyle = shot.rising
      ? `rgba(255, 190, 40, ${0.25 + f * 0.7})`
      : `rgba(255, 255, 255, ${0.2 + f * 0.55})`;
    ctx.lineWidth = shot.rising ? 2 + f * 4 : 1.5 + f * 2;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  ctx.restore();
}

// The charge bar: a SHOT % arc that fills above the shooter while SPACE
// is held, so the player sees the shot building.
export function drawChargeBar(ctx, state, project) {
  if (state.charging == null || !state.ball.owner) return;
  const p = state.ball.owner;
  const g = project(p.x, p.y);
  const w = 64, h = 10;
  const x = g.x - w / 2, y = g.y - 58 * g.s;
  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 20, 0.8)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  const frac = state.charging;
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#ffd21f');
  grad.addColorStop(1, '#ff5a1f');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w * frac, h);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(`SHOT ${Math.round(frac * 100)}%`, g.x, y - 8);
  ctx.restore();
}

export { CHAIN_MAX };
