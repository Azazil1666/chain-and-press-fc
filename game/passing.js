// passing.js — the pass: picking the open receiver, the travelling ball,
// the glowing trajectory, and the CHAIN that every completed pass builds.
// One job: moving the ball between teammates.

export const CHAIN_MAX = 5;
export const CHAIN_POWER = 0.12;   // +12% shot power per chain level
export const CHAIN_SCATTER = 0.15; // -15% shot scatter per chain level

export function chainBonus(chain) {
  return {
    power: 1 + CHAIN_POWER * chain,
    scatter: Math.max(0.25, 1 - CHAIN_SCATTER * chain),
  };
}

export function chainLabel(chain) {
  const pct = Math.round(CHAIN_POWER * chain * 100);
  return `CHAIN x${chain} -> +${pct}% RISING SHOT`;
}

// Pick the best receiver: the teammate most in the aim direction who is
// also open (furthest from the nearest opponent), falling back to the
// nearest teammate to a mouse click.
export function chooseReceiver(state, aimX, aimY, click) {
  const owner = state.ball.owner;
  if (!owner) return null;
  const mates = state.players[owner.team].filter((p) => p !== owner);
  const foes = state.players[owner.team === 'vale' ? 'iron' : 'vale'];
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const dx = m.x - owner.x;
    const dy = m.y - owner.y;
    const dist = Math.hypot(dx, dy) || 1;
    let score;
    if (click) {
      // Click pass: prefer the teammate nearest the click point.
      score = -Math.hypot(m.x - click.x, m.y - click.y) * 2;
    } else {
      // Directional pass: alignment with the aim vector matters most.
      const align = (dx * aimX + dy * aimY) / dist;
      const nearestFoe = Math.min(...foes.map((f) => Math.hypot(f.x - m.x, f.y - m.y)));
      const openness = Math.min(nearestFoe, 18);
      score = align * 30 + openness - dist * 0.35;
    }
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

export function startPass(state, receiver) {
  const owner = state.ball.owner;
  if (!owner || !receiver) return false;
  owner.hasBall = false;
  state.ball.owner = null;
  const dist = Math.hypot(receiver.x - state.ball.x, receiver.y - state.ball.y);
  const speed = 58;
  state.pass = {
    fromX: state.ball.x, fromY: state.ball.y,
    to: receiver,
    t: 0,
    dur: Math.max(0.22, dist / speed),
    trail: [],
  };
  state.ball.vx = 0; state.ball.vy = 0; state.ball.vz = 0;
  return true;
}

// Advance a travelling pass. Returns 'complete' | 'intercepted' | null.
export function updatePass(state, dt) {
  const pass = state.pass;
  if (!pass) return null;
  pass.t += dt;
  const f = Math.min(1, pass.t / pass.dur);
  const x = pass.fromX + (pass.to.x - pass.fromX) * f;
  const y = pass.fromY + (pass.to.y - pass.fromY) * f;
  state.ball.x = x; state.ball.y = y; state.ball.z = 0;
  pass.trail.push({ x, y });
  if (pass.trail.length > 14) pass.trail.shift();
  // An opponent standing on the lane cuts the pass out.
  const foes = state.players[state.possession === 'vale' ? 'iron' : 'vale'];
  for (const foe of foes) {
    if (Math.hypot(foe.x - x, foe.y - y) < 2.4) {
      state.pass = null;
      state.ball.owner = foe;
      foe.hasBall = true;
      state.possession = foe.team;
      state.chain = 0;
      state.stats.interceptions += 1;
      return 'intercepted';
    }
  }
  if (f >= 1) {
    state.pass = null;
    state.ball.owner = pass.to;
    pass.to.hasBall = true;
    state.chain = Math.min(CHAIN_MAX, state.chain + 1);
    state.stats.passes += 1;
    state.stats.bestChain = Math.max(state.stats.bestChain, state.chain);
    return 'complete';
  }
  return null;
}

// The glowing trajectory line from passer to receiver, with a bright
// moving head so the pass reads even in a small thumbnail.
export function drawPassLane(ctx, state, project) {
  const pass = state.pass;
  if (!pass) return;
  const a = project(pass.fromX, pass.fromY);
  const b = project(pass.to.x, pass.to.y);
  const ball = project(state.ball.x, state.ball.y);
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 210, 31, 0.35)';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.strokeStyle = '#ffd21f';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  // Trail of the travelling ball.
  for (let i = 0; i < pass.trail.length; i++) {
    const p = project(pass.trail[i].x, pass.trail[i].y);
    const alpha = (i / pass.trail.length) * 0.7;
    ctx.fillStyle = `rgba(255, 210, 31, ${alpha})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, 3 + i * 0.15, 0, Math.PI * 2); ctx.fill();
  }
  // Receiver reticle: a pulsing ring under the open man.
  const pulse = 1 + 0.18 * Math.sin(state.animTime * 6);
  ctx.strokeStyle = '#ffd21f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(b.x, b.y, 20 * pulse, 8 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffd21f';
  ctx.font = 'bold 13px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('OPEN', b.x, b.y - 58 * b.s);
  ctx.restore();
  void ball;
}
