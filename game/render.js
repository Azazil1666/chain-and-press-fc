// render.js — draw order for one frame: stand, boards, pitch, goals,
// players sorted by depth, ball, pass/shot trails, HUD, banners.
// One job: turning the state into a picture.

import { project, drawPitch, drawGoal, GOAL_CY, GOAL_HALF } from './pitch.js';
import { drawCrowd, drawAdBoards, drawNearBoards } from './crowd.js';
import { drawHUD, drawGoalBanner, drawFullTime } from './hud.js';
import { drawPassLane } from './passing.js';
import { drawShotTrail, drawChargeBar } from './shooting.js';
import { drawStaminaRing } from './stamina.js';
import { TEAMS, teamOf, allPlayers } from './teams.js';

// A player drawn as a tall broadcast figure: shadow, legs, kit torso with
// number, arms, head — 44–54 px tall with a dark 2 px outline, readable
// at thumbnail size. No thin 1 px lines.
export function drawPlayer(ctx, player, time, isControlled) {
  const g = project(player.x, player.y);
  const s = g.s;
  const h = 54 * s; // body height in px
  const kit = player.team === 'vale' ? TEAMS.vale : TEAMS.iron;
  const run = Math.hypot(player.vx || 0, player.vy || 0) > 0.5;
  const bob = run ? Math.sin(time * 14 + player.sway) * 2 : Math.sin(time * 2 + player.sway) * 0.8;
  const top = g.y - h + bob;
  const w = 16 * s;

  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(g.x, g.y, 15 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Keeper dive: lean the whole body sideways.
  const lean = player.role === 'GK' && player.dive > 0 ? player.diveDir * player.dive * 0.9 : 0;
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.rotate(lean * 0.9);
  ctx.translate(-g.x, -g.y);

  ctx.lineWidth = 2;
  ctx.strokeStyle = '#101418';
  // Legs.
  ctx.fillStyle = kit.shorts;
  ctx.fillRect(g.x - w * 0.55, g.y - 18 * s, w * 0.45, 17 * s);
  ctx.fillRect(g.x + w * 0.1, g.y - 18 * s, w * 0.45, 17 * s);
  ctx.strokeRect(g.x - w * 0.55, g.y - 18 * s, w * 0.45, 17 * s);
  ctx.strokeRect(g.x + w * 0.1, g.y - 18 * s, w * 0.45, 17 * s);
  // Socks.
  ctx.fillStyle = kit.socks;
  ctx.fillRect(g.x - w * 0.55, g.y - 6 * s, w * 0.45, 5 * s);
  ctx.fillRect(g.x + w * 0.1, g.y - 6 * s, w * 0.45, 5 * s);
  // Torso (shirt) with trim.
  ctx.fillStyle = kit.shirt;
  ctx.beginPath();
  ctx.roundRect(g.x - w * 0.75, top + 13 * s, w * 1.5, 22 * s, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = kit.trim;
  ctx.fillRect(g.x - w * 0.75, top + 13 * s, w * 1.5, 3 * s);
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.round(12 * s)}px Arial`;
  ctx.textAlign = 'center';
  ctx.fillText(String(player.num), g.x, top + 29 * s);
  // Arms.
  ctx.strokeStyle = kit.shirt;
  ctx.lineWidth = 4.5 * s;
  ctx.beginPath();
  ctx.moveTo(g.x - w * 0.7, top + 16 * s);
  ctx.lineTo(g.x - w * 1.05, top + 28 * s + bob);
  ctx.moveTo(g.x + w * 0.7, top + 16 * s);
  ctx.lineTo(g.x + w * 1.05, top + 28 * s - bob);
  ctx.stroke();
  // Head.
  ctx.fillStyle = kit.skin;
  ctx.beginPath();
  ctx.arc(g.x, top + 7 * s, 7 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#101418';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Hair.
  ctx.fillStyle = '#20242a';
  ctx.beginPath();
  ctx.arc(g.x, top + 4.5 * s, 7 * s, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Controlled-player marker: a gold ring + small arrow above.
  if (isControlled) {
    ctx.strokeStyle = '#ffd21f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(g.x, g.y, 20 * s, 8 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    const ay = top - 10 + Math.sin(time * 5) * 3;
    ctx.fillStyle = '#ffd21f';
    ctx.beginPath();
    ctx.moveTo(g.x, ay + 8);
    ctx.lineTo(g.x - 7, ay - 2);
    ctx.lineTo(g.x + 7, ay - 2);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawBall(ctx, state, time) {
  const b = state.ball;
  const ground = project(b.x, b.y);
  const pos = project(b.x, b.y, b.z);
  // Ground shadow (stays on the grass even when the ball rises).
  const shScale = Math.max(0.45, 1 - b.z * 0.03);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ground.x, ground.y, 9 * shScale, 3.5 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // Motion trail for a fast ball.
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 25 && state.ballTrail) {
    for (let i = 0; i < state.ballTrail.length; i++) {
      const t = state.ballTrail[i];
      const p = project(t.x, t.y, t.z);
      ctx.fillStyle = `rgba(255,255,255,${0.12 + (i / state.ballTrail.length) * 0.35})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4 + i * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The ball: white, dark outline, black patches — reads at speed.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#101418';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#101418';
  ctx.beginPath();
  ctx.arc(pos.x - 2, pos.y - 1, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(pos.x + 4, pos.y + 3, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(pos.x + 3, pos.y - 4, 1.6, 0, Math.PI * 2);
  ctx.fill();
  void time;
}

export function drawGame(ctx, state) {
  const time = state.animTime;
  // Sky above the stand is the page background; start with the stand.
  drawCrowd(ctx, state, time);
  drawAdBoards(ctx, state);
  drawPitch(ctx);
  drawNearBoards(ctx);
  // Goals: the far goal's net sits behind the players near it.
  drawGoal(ctx, 0, 1, state.netBulge === 'left');
  drawGoal(ctx, 100, -1, state.netBulge === 'right');
  // Pass lane under the players so the ball pops over it.
  drawPassLane(ctx, state, project);
  drawShotTrail(ctx, state, project);
  // Players, far to near so nearer figures overlap correctly.
  const players = allPlayers(state).slice().sort((a, b) => a.y - b.y);
  for (const p of players) {
    drawPlayer(ctx, p, time, p === state.controlled);
  }
  // Stamina rings under the controlled player and any visible pressers.
  if (state.controlled) drawStaminaRing(ctx, project, state.controlled, time);
  const defId = state.possession === 'vale' ? 'iron' : 'vale';
  const carrier = state.ball.owner;
  if (carrier) {
    let nearest = null;
    let best = Infinity;
    for (const p of state.players[defId]) {
      if (p.role === 'GK') continue;
      const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
      if (d < best) { best = d; nearest = p; }
    }
    if (nearest && best < 22) drawStaminaRing(ctx, project, nearest, time);
  }
  drawBall(ctx, state, time);
  drawChargeBar(ctx, state, project);
  drawHUD(ctx, state);
  drawGoalBanner(ctx, state);
  if (state.phase === 'fulltime') drawFullTime(ctx, state);
  void GOAL_CY; void GOAL_HALF;
}
