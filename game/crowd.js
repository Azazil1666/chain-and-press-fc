// crowd.js — the grandstand: ~140 stylized spectators, club flags, and
// the goal eruption: jumping fans, waving flags, camera flashes, confetti.
// One job: the crowd that reacts to the ball crossing the line.

const ROWS = [16, 40, 64, 88]; // four tiered rows, back to front
const ROW_SCALE = [0.82, 0.9, 0.98, 1.06]; // nearer rows draw bigger
const SPACING = 26;

export function makeCrowd() {
  const fans = [];
  let seed = 1234567;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let r = 0; r < ROWS.length; r++) {
    for (let x = 48; x <= 1232; x += SPACING) {
      const side = rnd();
      const shirt = side < 0.45 ? '#d21f3c' : side < 0.85 ? '#1c4fd6' : (rnd() < 0.5 ? '#ffd21f' : '#f5f5f5');
      fans.push({
        x: x + (rnd() - 0.5) * 8,
        y: ROWS[r],
        scale: ROW_SCALE[r],
        shirt,
        skin: ['#f2c79b', '#c98d5f', '#8a5a34', '#f7d7b0'][Math.floor(rnd() * 4)],
        phase: rnd() * Math.PI * 2,
        jump: 0,
        arm: rnd() < 0.5,
      });
    }
  }
  const flags = [];
  for (let i = 0; i < 7; i++) {
    flags.push({
      x: 120 + i * 170,
      color: i % 2 === 0 ? '#d21f3c' : '#1c4fd6',
      phase: rnd() * Math.PI * 2,
    });
  }
  return { fans, flags, confetti: [], flashes: [] };
}

// Start a goal eruption: 3 seconds of jumping, waving, flashes, confetti.
export function startEruption(state) {
  state.crowd.eruptionT = 0;
  state.crowd.eruption = true;
  state.crowd.confetti = [];
  for (let i = 0; i < 160; i++) {
    state.crowd.confetti.push({
      x: 40 + Math.random() * 1200,
      y: 100 + Math.random() * 40,
      vy: 60 + Math.random() * 120,
      vx: (Math.random() - 0.5) * 40,
      color: ['#ffd21f', '#d21f3c', '#1c4fd6', '#ffffff', '#37d67a'][i % 5],
      size: 3 + Math.random() * 4,
      spin: Math.random() * Math.PI * 2,
    });
  }
  state.crowd.flashes = [];
  for (let i = 0; i < 10; i++) {
    state.crowd.flashes.push({
      x: 90 + Math.random() * 1100,
      y: 20 + Math.random() * 70,
      t: 0.4 + Math.random() * 2.2,
    });
  }
}

export function updateCrowd(state, dt) {
  const c = state.crowd;
  if (c.eruption) {
    c.eruptionT += dt;
    for (const p of c.confetti) {
      p.y += p.vy * dt;
      p.x += p.vx * dt + Math.sin((p.y + p.spin * 40) * 0.08) * 18 * dt;
      p.spin += dt * 5;
    }
    if (c.eruptionT > 3) {
      c.eruption = false;
      c.confetti = [];
      c.flashes = [];
    }
  }
  // Crowd meter follows the match: goals and chains lift it.
  const target = state.crowd.eruption ? 100 : Math.min(96, 62 + state.score.vale * 6 + state.score.iron * 6 + state.chain * 3);
  c.level += (target - c.level) * Math.min(1, dt * 0.5);
}

export function crowdWord(level) {
  if (level >= 95) return 'ROARING';
  if (level >= 80) return 'LOUD';
  if (level >= 65) return 'BUZZING';
  return 'WATCHING';
}

// Draw the grandstand: dark tiers, rows of fans, flags on poles, and the
// ad-board wall that carries the crowd meter.
export function drawCrowd(ctx, state, time) {
  const c = state.crowd;
  const erupt = c.eruption;
  const waveSpeed = erupt ? 3 : 1;
  // Stand tiers: four stepped rows receding upward, each step a band
  // with a lit riser edge, so the stand reads as a structure with depth
  // instead of one flat row of dots.
  const tierCols = ['#1a2c46', '#12233a', '#1a2c46', '#12233a'];
  for (let r = 0; r < 4; r++) {
    ctx.fillStyle = tierCols[r];
    ctx.fillRect(0, r * 24, 1280, 24);
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.fillRect(0, r * 24, 1280, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, r * 24 + 21, 1280, 3);
  }
  ctx.fillStyle = '#1b3350';
  ctx.fillRect(0, 0, 1280, 5);

  // Fans: head + torso, bigger than before and scaled by row so the
  // front rows loom over the back ones; idle sway, or jumping with
  // raised V-arms during an eruption.
  for (const f of c.fans) {
    const jump = erupt ? Math.abs(Math.sin(time * 9 + f.phase)) * 11 : 0;
    const sway = erupt ? 0 : Math.sin(time * 1.6 + f.phase) * 1.5;
    const y = f.y - jump;
    const sc = f.scale;
    ctx.fillStyle = f.shirt;
    ctx.fillRect(f.x - 6.5 * sc + sway, y + 2 * sc, 13 * sc, 15 * sc);
    ctx.fillStyle = f.skin;
    ctx.beginPath(); ctx.arc(f.x + sway, y - 1 * sc, 6.5 * sc, 0, Math.PI * 2); ctx.fill();
    if (erupt) {
      // Raised V-arms.
      ctx.strokeStyle = f.skin;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(f.x - 5 * sc + sway, y + 4 * sc);
      ctx.lineTo(f.x - 10 * sc + sway, y - 9 * sc);
      ctx.moveTo(f.x + 5 * sc + sway, y + 4 * sc);
      ctx.lineTo(f.x + 10 * sc + sway, y - 9 * sc);
      ctx.stroke();
    }
  }

  // Club flags on poles, waving faster during an eruption.
  for (const flag of c.flags) {
    const wave = Math.sin(time * 2.4 * waveSpeed + flag.phase) * (erupt ? 7 : 2.5);
    ctx.strokeStyle = '#cfd8e3';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(flag.x, 8); ctx.lineTo(flag.x, 34); ctx.stroke();
    ctx.fillStyle = flag.color;
    ctx.beginPath();
    ctx.moveTo(flag.x, 8);
    ctx.lineTo(flag.x + 26, 12 + wave);
    ctx.lineTo(flag.x, 18);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 8px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(flag.color === '#d21f3c' ? 'VALE' : 'IRON', flag.x + 3, 15 + wave * 0.4);
  }

  // Camera flashes during an eruption: white starbursts.
  if (erupt) {
    for (const fl of c.flashes) {
      const age = c.eruptionT - fl.t;
      if (age > 0 && age < 0.35) {
        const a = 1 - age / 0.35;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        const r = 6 + age * 40;
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(fl.x, fl.y);
          ctx.lineTo(fl.x + Math.cos(ang) * r, fl.y + Math.sin(ang) * r);
          ctx.stroke();
        }
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(fl.x, fl.y, 4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    // Confetti raining onto the touchline.
    for (const p of c.confetti) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }
  }
}

// The ad-board wall between the stand and the pitch, carrying the crowd
// meter and sponsor-style boards in club colours.
export function drawAdBoards(ctx, state) {
  const boards = [
    { x: 60, w: 200, bg: '#d21f3c', text: 'VALE UTD' },
    { x: 270, w: 200, bg: '#1c4fd6', text: 'IRONPORT FC' },
    { x: 480, w: 200, bg: '#0e1c2f', text: '' }, // crowd meter lives here
    { x: 690, w: 200, bg: '#ffd21f', text: 'CHAIN & PRESS' },
    { x: 900, w: 200, bg: '#37d67a', text: 'PASS • PRESS • SCORE' },
    { x: 1110, w: 110, bg: '#d21f3c', text: 'FC' },
  ];
  ctx.font = 'bold 15px Arial';
  ctx.textAlign = 'center';
  for (const b of boards) {
    ctx.fillStyle = b.bg;
    ctx.fillRect(b.x, 106, b.w, 20);
    ctx.fillStyle = b.bg === '#ffd21f' ? '#101418' : '#ffffff';
    if (b.text) ctx.fillText(b.text, b.x + b.w / 2, 121);
  }
  // Crowd meter embedded in the middle board.
  const level = Math.round(state.crowd.level);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px Arial';
  ctx.fillText(`CROWD ${level}% [${crowdWord(state.crowd.level)}]`, 580, 121);
}

// The near-side ad-board strip along the foreground below the near
// touchline: fills the apron the squashed pitch leaves, so the bottom
// of the frame reads as stadium, not empty grass.
export function drawNearBoards(ctx) {
  const boards = [
    { x: 60, w: 200, bg: '#1c4fd6', text: 'IRONPORT FC' },
    { x: 270, w: 200, bg: '#d21f3c', text: 'VALE UTD' },
    { x: 480, w: 200, bg: '#37d67a', text: 'TEMPO BUILD-UP' },
    { x: 690, w: 200, bg: '#0e1c2f', text: 'PRESS DRAIN' },
    { x: 900, w: 200, bg: '#ffd21f', text: 'CHAIN x5 = +60%' },
    { x: 1110, w: 110, bg: '#1c4fd6', text: '90:00' },
  ];
  ctx.font = 'bold 15px Arial';
  ctx.textAlign = 'center';
  for (const b of boards) {
    ctx.fillStyle = b.bg;
    ctx.fillRect(b.x, 612, b.w, 24);
    ctx.fillStyle = b.bg === '#ffd21f' ? '#101418' : '#ffffff';
    if (b.text) ctx.fillText(b.text, b.x + b.w / 2, 629);
  }
}
