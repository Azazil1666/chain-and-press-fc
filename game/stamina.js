// stamina.js — stamina: sprint drains it, rest restores it, and below 25%
// a player is GASSED: slower, and their shots fly wide and flat.
// One job: the cost of pressing.

export const SPRINT_DRAIN = 18; // % per second while sprinting
export const PRESS_DRAIN = 12;  // % per second while pressing (AI defenders)
export const REGEN_RATE = 9;    // % per second while not sprinting
export const GASSED_BELOW = 25; // stamina % that triggers GASSED
export const GASSED_SPEED = 0.65;   // move-speed multiplier while GASSED
export const GASSED_SCATTER = 1.4;  // shot-scatter multiplier while GASSED

export function isGassed(player) {
  return player.stamina < GASSED_BELOW;
}

export function drain(player, amount, dt) {
  player.stamina = Math.max(0, player.stamina - amount * dt);
}

export function regen(player, dt) {
  player.stamina = Math.min(100, player.stamina + REGEN_RATE * dt);
}

// Effective move speed for a player this frame.
export function moveSpeed(player, sprinting) {
  let s = player.speed * (sprinting ? 1.45 : 1);
  if (isGassed(player)) s *= GASSED_SPEED;
  return s;
}

export function staminaColor(stamina) {
  if (stamina < GASSED_BELOW) return '#ff3b30';
  if (stamina < 50) return '#ffb340';
  return '#37d67a';
}

export function staminaWord(stamina) {
  if (stamina < GASSED_BELOW) return 'GASSED';
  if (stamina < 50) return 'TIRED';
  return 'PRESS READY';
}

// The stamina ring drawn under a player's feet: green to amber to red,
// flashing when GASSED, so the cost of a press is visible on the pitch.
export function drawStaminaRing(ctx, project, player, time) {
  const g = project(player.x, player.y);
  const r = 17 * g.s;
  const frac = player.stamina / 100;
  const gassed = isGassed(player);
  const blink = gassed ? (Math.sin(time * 10) > 0 ? 1 : 0.25) : 1;
  ctx.save();
  ctx.globalAlpha = blink;
  ctx.strokeStyle = 'rgba(10, 14, 20, 0.55)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(g.x, g.y, r, r * 0.42, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = staminaColor(player.stamina);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(g.x, g.y, r, r * 0.42, 0, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
  if (gassed) {
    ctx.fillStyle = '#ff3b30';
    ctx.font = 'bold 12px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('GASSED', g.x, g.y + 24);
  }
  ctx.restore();
}
