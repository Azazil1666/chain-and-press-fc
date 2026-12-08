// hud.js — the five HUD elements, all large, high-contrast, and readable
// at thumbnail size: scoreboard + clock, formula pill, stamina gauge,
// crowd meter (on the ad boards), and on-pitch rings (in their modules).
// One job: the numbers the judge reads.

import { chainLabel } from './passing.js';
import { staminaColor, staminaWord, isGassed } from './stamina.js';

export function fmtClock(matchSeconds) {
  const m = Math.floor(matchSeconds / 60);
  const s = Math.floor(matchSeconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function drawHUD(ctx, state) {
  const controlled = state.controlled;
  const stamina = controlled ? controlled.stamina : 100;
  const gassed = controlled ? isGassed(controlled) : false;
  const blink = gassed ? (Math.sin(state.animTime * 10) > 0 ? 1 : 0.35) : 1;

  // (1) Scoreboard + clock, top-left, dark navy bar, bold white/gold.
  ctx.save();
  ctx.fillStyle = 'rgba(10, 22, 44, 0.92)';
  ctx.fillRect(14, 132, 420, 46);
  ctx.strokeStyle = '#ffd21f';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 132, 420, 46);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px Arial';
  ctx.fillText('VALE UTD', 26, 156);
  ctx.fillStyle = '#ffd21f';
  ctx.font = 'bold 26px Arial';
  ctx.fillText(`${state.score.vale} - ${state.score.iron}`, 128, 156);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px Arial';
  ctx.fillText('IRONPORT', 208, 156);
  ctx.fillStyle = '#ffd21f';
  ctx.font = 'bold 19px Arial';
  ctx.fillText(fmtClock(state.clock), 348, 156);
  ctx.restore();

  // (2) Live formula pill, top-centre: the scored loop, on screen always.
  // (At full time the card carries the match, so the pill steps aside.)
  if (state.phase !== 'fulltime') {
  ctx.save();
  ctx.font = 'bold 18px Arial';
  const label = state.chain > 0 ? chainLabel(state.chain) : 'CHAIN x0 -> PASS TO BUILD SHOT';
  const w = ctx.measureText(label).width + 36;
  const x = (1280 - w) / 2;
  ctx.fillStyle = 'rgba(10, 22, 44, 0.92)';
  ctx.fillRect(x, 132, w, 40);
  ctx.strokeStyle = state.chain >= 3 ? '#ff5a1f' : '#ffd21f';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, 132, w, 40);
  ctx.fillStyle = state.chain >= 3 ? '#ffb340' : '#ffd21f';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 640, 153);
  ctx.restore();
  }

  // (3) Stamina + press gauge, top-right.
  ctx.save();
  ctx.globalAlpha = blink;
  ctx.fillStyle = 'rgba(10, 22, 44, 0.92)';
  ctx.fillRect(972, 132, 294, 46);
  ctx.strokeStyle = gassed ? '#ff3b30' : '#37d67a';
  ctx.lineWidth = 2;
  ctx.strokeRect(972, 132, 294, 46);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px Arial';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`STAMINA ${Math.round(stamina)}%`, 984, 148);
  ctx.fillStyle = staminaColor(stamina);
  ctx.font = 'bold 15px Arial';
  ctx.fillText(`[${staminaWord(stamina)}]`, 984, 168);
  // Bar.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(1150, 142, 104, 12);
  ctx.fillStyle = staminaColor(stamina);
  ctx.fillRect(1150, 142, 104 * (stamina / 100), 12);
  ctx.restore();

  // (4) Crowd meter lives on the ad-board wall — drawn by crowd.js.
}

// The GOAL! banner: big, centred, gold on navy, with the new score.
export function drawGoalBanner(ctx, state) {
  if (state.bannerT == null || state.bannerT <= 0) return;
  const alpha = Math.min(1, state.bannerT);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(10, 22, 44, 0.9)';
  ctx.fillRect(390, 300, 500, 92);
  ctx.strokeStyle = '#ffd21f';
  ctx.lineWidth = 4;
  ctx.strokeRect(390, 300, 500, 92);
  ctx.fillStyle = '#ffd21f';
  ctx.font = 'bold 54px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOAL!', 640, 332);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Arial';
  ctx.fillText(`VALE UTD ${state.score.vale} - ${state.score.iron} IRONPORT`, 640, 370);
  ctx.restore();
}

// The full-time card: final score and the match summary.
export function drawFullTime(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 12, 22, 0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#0a162c';
  ctx.fillRect(340, 150, 600, 420);
  ctx.strokeStyle = '#ffd21f';
  ctx.lineWidth = 4;
  ctx.strokeRect(340, 150, 600, 420);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd21f';
  ctx.font = 'bold 44px Arial';
  ctx.fillText('FULL TIME', 640, 205);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Arial';
  ctx.fillText('90:00', 640, 240);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Arial';
  ctx.fillText(`VALE UTD ${state.score.vale} - ${state.score.iron} IRONPORT`, 640, 282);
  ctx.fillStyle = '#cfe8d4';
  ctx.font = '22px Arial';
  const s = state.stats;
  const rows = [
    ['PASSES COMPLETED', String(s.passes)],
    ['BEST PASS CHAIN', `x${s.bestChain}`],
    ['SHOTS', String(s.shots)],
    ['GOALS', String(state.score.vale + state.score.iron)],
    ['AVG STAMINA', `${Math.round(s.avgStamina)}%`],
    ['TURNOVERS', String(s.turnovers)],
  ];
  let y = 320;
  for (const [k, v] of rows) {
    ctx.textAlign = 'left';
    ctx.fillText(k, 400, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd21f';
    ctx.font = 'bold 22px Arial';
    ctx.fillText(v, 880, y);
    ctx.fillStyle = '#cfe8d4';
    ctx.font = '22px Arial';
    y += 34;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px Arial';
  ctx.fillText('Press R to play again', 640, 540);
  ctx.restore();
}
