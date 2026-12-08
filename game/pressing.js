// pressing.js — defending without the ball: the nearest man presses the
// carrier, the rest hold their shape, and a well-timed press wins it back.
// One job: what the team without the ball does.

import { PRESS_DRAIN, drain, regen, moveSpeed, isGassed } from './stamina.js';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.01) return;
  const step = Math.min(d, speed * dt);
  p.x += (dx / d) * step;
  p.y += (dy / d) * step;
}

// Steer the whole defending team: presser chases the carrier, keeper
// tracks the ball line, everyone else falls back to their home spot
// shifted toward their own goal.
export function updateDefenders(state, dt) {
  const defId = state.possession === 'vale' ? 'iron' : 'vale';
  const defenders = state.players[defId];
  const carrier = state.ball.owner;
  if (!carrier) return;
  const gk = defenders.find((p) => p.role === 'GK');
  const outfield = defenders.filter((p) => p.role !== 'GK');

  // Nearest outfielder presses; the press costs stamina.
  let presser = null;
  let best = Infinity;
  for (const p of outfield) {
    const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
    if (d < best) { best = d; presser = p; }
  }
  for (const p of outfield) {
    if (p === presser) {
      drain(p, PRESS_DRAIN, dt);
      const sp = moveSpeed(p, false) * (isGassed(p) ? 1 : 1.12);
      moveToward(p, carrier.x, carrier.y, sp, dt);
      p.pressT += dt;
      // A presser who gets tight on the carrier can nick the ball.
      if (best < 2.6 && p.pressT > 0.45 && !state.pass && !state.shot) {
        stealBall(state, p, carrier);
      }
    } else {
      regen(p, dt);
      p.pressT = 0;
      // Hold shape: home spot pulled toward own goal by a third.
      const ownGoalX = defId === 'vale' ? 0 : 100;
      const hx = p.homeX + (ownGoalX - p.homeX) * 0.25;
      const hy = p.homeY + (32 - p.homeY) * 0.15;
      moveToward(p, hx, hy, moveSpeed(p, false) * 0.55, dt);
    }
  }
  // Keeper: stay on the goal line, shuffling with the ball, and dive at
  // a shot that is heading for the goal.
  if (gk) {
    const ownGoalX = defId === 'vale' ? 2.5 : 97.5;
    const targetY = clamp(state.ball.y, 24, 40);
    if (state.shot) {
      // Dive toward the shot's target corner.
      const dir = Math.sign(state.shot.targetY - gk.y) || 1;
      gk.dive = Math.min(1, gk.dive + dt * 3.2);
      gk.diveDir = dir;
      gk.y = clamp(gk.y + dir * 26 * dt, 20, 44);
      gk.x = ownGoalX + (defId === 'vale' ? 1.5 : -1.5) * gk.dive;
    } else {
      gk.dive = Math.max(0, gk.dive - dt * 2);
      moveToward(gk, ownGoalX, targetY, 11, dt);
    }
    regen(gk, dt);
  }
}

// A steal: the presser takes the ball, the chain resets, possession flips.
export function stealBall(state, presser, carrier) {
  carrier.hasBall = false;
  presser.hasBall = true;
  state.ball.owner = presser;
  state.ball.x = presser.x;
  state.ball.y = presser.y;
  state.ball.z = 0;
  state.possession = presser.team;
  state.chain = 0;
  state.pass = null;
  state.shot = null;
  presser.pressT = 0;
  state.stats.turnovers += 1;
}

// Teammates of the carrier drift into support spots so a pass always has
// somewhere to go: one ahead, one wide, the rest holding shape.
export function updateSupport(state, dt) {
  const attId = state.possession;
  const carrier = state.ball.owner;
  if (!carrier) return;
  const mates = state.players[attId].filter((p) => p !== carrier && p.role !== 'GK');
  const dir = attId === 'vale' ? 1 : -1;
  for (const m of mates) {
    const aheadX = clamp(carrier.x + dir * 16, 8, 92);
    const tx = m.homeX + (aheadX - m.homeX) * 0.35;
    const ty = clamp(m.homeY + (carrier.y - 32) * 0.3, 6, 58);
    moveToward(m, tx, ty, moveSpeed(m, false) * 0.5, dt);
    regen(m, dt);
  }
  const gk = state.players[attId].find((p) => p.role === 'GK');
  if (gk) {
    const ownGoalX = attId === 'vale' ? 2.5 : 97.5;
    moveToward(gk, ownGoalX, clamp(state.ball.y, 24, 40), 8, dt);
    regen(gk, dt);
  }
}
