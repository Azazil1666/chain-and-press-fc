// pitch.js — pitch geometry, the angled 2.5D broadcast projection, and all
// pitch markings, goals and nets. One job: the ground everything plays on.

export const PITCH_W = 100; // world units, goal line to goal line
export const PITCH_H = 64;  // world units, touchline to touchline
export const GOAL_HALF = 8; // goal mouth half-width in world units (mouth 16 wide)
export const GOAL_CY = PITCH_H / 2;
export const CROSSBAR_Z = 8; // ball height (z units) that clears the bar
export const LIFT = 4.2;     // screen pixels per unit of ball/player height
export const PITCH_TOP = 168;  // screen y of the far touchline
export const PITCH_SPAN = 430; // screen px from far to near touchline

// Angled broadcast view: the pitch is a trapezoid, wider at the near
// (bottom) edge than the far (top) edge, AND squashed vertically — the
// vertical screen scale (~6.7 px/unit) is ~0.6x the horizontal scale
// (~11 px/unit), the foreshortening of a ~35-40° broadcast tilt. The
// squash is what makes the view read as angled rather than top-down:
// the ground compresses while the players, drawn upright in screen
// space, keep their full height. project() also returns a depth scale
// so nearer players draw bigger.
export function project(wx, wy, h = 0) {
  const t = wy / PITCH_H; // 0 = far touchline, 1 = near touchline
  const xFar = 130 + (wx / PITCH_W) * 1020;
  const xNear = 60 + (wx / PITCH_W) * 1160;
  const x = xFar + (xNear - xFar) * t;
  const y = PITCH_TOP + t * PITCH_SPAN - h * LIFT;
  const s = 0.74 + 0.26 * t;
  return { x, y, s };
}

export function groundPoint(wx, wy) {
  return project(wx, wy, 0);
}

function line(ctx, ax, ay, bx, by) {
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
}

// Mowed grass stripes + white markings, all in world coordinates so the
// trapezoid projection carries them.
export function drawPitch(ctx) {
  // Dark surround: the grass apron between the ad boards and the far
  // touchline, the ground beside the pitch, and the foreground below the
  // near touchline. It frames the pitch and sells the tilt.
  ctx.fillStyle = '#175c29';
  ctx.fillRect(0, 126, 1280, 594);

  // Grass: alternating bright mowed stripes along the length.
  for (let i = 0; i < 10; i++) {
    const x0 = (i * PITCH_W) / 10;
    const x1 = ((i + 1) * PITCH_W) / 10;
    const a = project(x0, 0);
    const b = project(x1, 0);
    const c = project(x1, PITCH_H);
    const d = project(x0, PITCH_H);
    ctx.fillStyle = i % 2 === 0 ? '#2fae4e' : '#279a43';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
    ctx.closePath(); ctx.fill();
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';

  // Outer boundary.
  const tl = project(0, 0), tr = project(PITCH_W, 0);
  const br = project(PITCH_W, PITCH_H), bl = project(0, PITCH_H);
  ctx.beginPath();
  ctx.moveTo(tl.x, tl.y); ctx.lineTo(tr.x, tr.y);
  ctx.lineTo(br.x, br.y); ctx.lineTo(bl.x, bl.y);
  ctx.closePath(); ctx.stroke();

  // Halfway line.
  const h1 = project(PITCH_W / 2, 0), h2 = project(PITCH_W / 2, PITCH_H);
  line(ctx, h1.x, h1.y, h2.x, h2.y);

  // Centre circle (drawn as an ellipse squashed by the projection).
  const cc = project(PITCH_W / 2, PITCH_H / 2);
  ctx.beginPath();
  ctx.ellipse(cc.x, cc.y, 62, 36, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(cc.x, cc.y, 4, 0, Math.PI * 2); ctx.fill();

  drawBox(ctx, 0, 1);   // left penalty area (Vale defends)
  drawBox(ctx, PITCH_W, -1); // right penalty area (Ironport defends)
}

function drawBox(ctx, gx, dir) {
  // Penalty box: 16 deep, 40 wide. Six-yard box: 6 deep, 22 wide.
  const depth = 16, half = 20;
  const p1 = project(gx, GOAL_CY - half);
  const p2 = project(gx + dir * depth, GOAL_CY - half);
  const p3 = project(gx + dir * depth, GOAL_CY + half);
  const p4 = project(gx, GOAL_CY + half);
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
  ctx.lineTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y);
  ctx.stroke();
  const sDepth = 6, sHalf = 11;
  const q1 = project(gx, GOAL_CY - sHalf);
  const q2 = project(gx + dir * sDepth, GOAL_CY - sHalf);
  const q3 = project(gx + dir * sDepth, GOAL_CY + sHalf);
  const q4 = project(gx, GOAL_CY + sHalf);
  ctx.beginPath();
  ctx.moveTo(q1.x, q1.y); ctx.lineTo(q2.x, q2.y);
  ctx.lineTo(q3.x, q3.y); ctx.lineTo(q4.x, q4.y);
  ctx.stroke();
  // Penalty spot.
  const sp = project(gx + dir * 11, GOAL_CY);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(sp.x, sp.y, 3.5, 0, Math.PI * 2); ctx.fill();
  // Penalty arc.
  const arcC = project(gx + dir * 11, GOAL_CY);
  ctx.beginPath();
  ctx.ellipse(arcC.x, arcC.y, 52, 30, 0, dir > 0 ? -Math.PI * 0.42 : Math.PI * 0.58, dir > 0 ? Math.PI * 0.42 : Math.PI * 1.42);
  ctx.stroke();
}

// A goal: two posts, a crossbar drawn at bar height, and a net that
// recedes away from the pitch so a ball inside it visibly bulges the mesh.
export function drawGoal(ctx, gx, dir, bulge) {
  const top = project(gx, GOAL_CY - GOAL_HALF);
  const bot = project(gx, GOAL_CY + GOAL_HALF);
  const topBack = project(gx - dir * 7, GOAL_CY - GOAL_HALF);
  const botBack = project(gx - dir * 7, GOAL_CY + GOAL_HALF);
  const lift = CROSSBAR_Z * LIFT;

  // Ground shadow: the net's footprint on the grass behind the line.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.moveTo(top.x, top.y); ctx.lineTo(topBack.x, topBack.y);
  ctx.lineTo(botBack.x, botBack.y); ctx.lineTo(bot.x, bot.y);
  ctx.closePath(); ctx.fill();

  // Net side panels: pale mesh so the depth reads against the grass.
  ctx.fillStyle = 'rgba(235,242,245,0.35)';
  ctx.beginPath();
  ctx.moveTo(top.x, top.y - lift); ctx.lineTo(topBack.x, topBack.y - lift);
  ctx.lineTo(topBack.x, topBack.y); ctx.lineTo(top.x, top.y);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(bot.x, bot.y - lift); ctx.lineTo(botBack.x, botBack.y - lift);
  ctx.lineTo(botBack.x, botBack.y); ctx.lineTo(bot.x, bot.y);
  ctx.closePath(); ctx.fill();
  // Net back panel: DARK and shaded, so the mouth reads as a recess
  // rather than a flat white slab — the ball disappears into shadow.
  ctx.fillStyle = 'rgba(14, 30, 50, 0.62)';
  ctx.beginPath();
  ctx.moveTo(topBack.x, topBack.y - lift); ctx.lineTo(botBack.x, botBack.y - lift);
  ctx.lineTo(botBack.x, botBack.y); ctx.lineTo(topBack.x, topBack.y);
  ctx.closePath(); ctx.fill();
  // Mesh grid on the back of the net, bright on the dark panel.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 5; i++) {
    const f = i / 5;
    const ax = topBack.x + (botBack.x - topBack.x) * f;
    const ay = topBack.y - lift + (botBack.y - topBack.y) * f;
    const bx = topBack.x + (botBack.x - topBack.x) * f;
    const by = topBack.y + (botBack.y - topBack.y) * f;
    line(ctx, ax, ay, bx, by);
  }
  for (let i = 1; i < 4; i++) {
    const f = i / 4;
    const ax = topBack.x;
    const ay = topBack.y - lift * f;
    const bx = botBack.x;
    const by = botBack.y - lift * f;
    line(ctx, ax, ay, bx, by);
  }
  // Mesh grid on the side panels, faint: verticals from crossbar to grass.
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const f = i / 4;
    const tx = top.x + (topBack.x - top.x) * f;
    const tyTop = (top.y - lift) + (topBack.y - top.y) * f;
    const tyBot = top.y + (topBack.y - top.y) * f;
    line(ctx, tx, tyTop, tx, tyBot);
    const bx = bot.x + (botBack.x - bot.x) * f;
    const byTop = (bot.y - lift) + (botBack.y - bot.y) * f;
    const byBot = bot.y + (botBack.y - bot.y) * f;
    line(ctx, bx, byTop, bx, byBot);
  }
  // Bulge: the net sags outward where the ball hit it. Small, kept
  // inside the frame — a big ring clips at the canvas edge.
  if (bulge) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    const mid = project(gx - dir * 7, GOAL_CY);
    ctx.beginPath();
    ctx.arc(mid.x - dir * 4, mid.y - lift / 2, 13, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Posts + crossbar, thick white with a dark edge so they read at speed.
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#101418';
  line(ctx, top.x, top.y - lift, top.x, top.y);
  line(ctx, bot.x, bot.y - lift, bot.x, bot.y);
  line(ctx, top.x, top.y - lift, bot.x, bot.y - lift);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#ffffff';
  line(ctx, top.x, top.y - lift, top.x, top.y);
  line(ctx, bot.x, bot.y - lift, bot.x, bot.y);
  line(ctx, top.x, top.y - lift, bot.x, bot.y - lift);
}
