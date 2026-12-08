// teams.js — the two invented clubs, their kits, formations and players.
// One job: who is on the pitch and where they stand.

export const TEAMS = {
  vale: {
    id: 'vale',
    name: 'Vale United',
    short: 'VALE UTD',
    shirt: '#d21f3c',   // crimson
    shorts: '#ffffff',
    socks: '#d21f3c',
    trim: '#ffffff',
    skin: '#f2c79b',
    attackDir: 1,       // attacks the right-hand goal
  },
  iron: {
    id: 'iron',
    name: 'Ironport FC',
    short: 'IRONPORT',
    shirt: '#1c4fd6',   // cobalt
    shorts: '#ffd21f',  // yellow
    socks: '#1c4fd6',
    trim: '#ffd21f',
    skin: '#8a5a34',
    attackDir: -1,      // attacks the left-hand goal
  },
};

// 7v7: one keeper, two defenders, two midfielders, two forwards.
// Spots are in world units, given for a team attacking right; the other
// side mirrors them across the halfway line.
const SPOTS_ATTACK_RIGHT = [
  { role: 'GK', x: 4,  y: 32 },
  { role: 'DF', x: 20, y: 18 },
  { role: 'DF', x: 20, y: 46 },
  { role: 'MF', x: 40, y: 22 },
  { role: 'MF', x: 40, y: 42 },
  { role: 'FW', x: 62, y: 24 },
  { role: 'FW', x: 62, y: 40 },
];

export function makePlayer(team, spot, num) {
  return {
    team: team.id,
    num,
    role: spot.role,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    homeX: spot.x,
    homeY: spot.y,
    stamina: 100,
    speed: spot.role === 'FW' ? 15.5 : spot.role === 'MF' ? 15 : 14,
    hasBall: false,
    pressT: 0,
    dive: 0,      // keeper dive animation 0..1
    diveDir: 0,
    sway: Math.random() * Math.PI * 2,
  };
}

export function makeTeams() {
  const vale = SPOTS_ATTACK_RIGHT.map((s, i) => makePlayer(TEAMS.vale, s, i + 1));
  const iron = SPOTS_ATTACK_RIGHT.map((s, i) =>
    makePlayer(TEAMS.iron, { role: s.role, x: 100 - s.x, y: 64 - s.y }, i + 1));
  return { vale, iron };
}

// Kickoff shape: forwards near the centre spot, everyone else home.
export function resetKickoff(state, attackingTeamId) {
  const { vale, iron } = state.players;
  const all = [...vale, ...iron];
  for (const p of all) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0; p.vy = 0;
    p.hasBall = false;
    p.dive = 0;
  }
  const att = attackingTeamId === 'vale' ? vale : iron;
  const fwd = att.find((p) => p.role === 'FW');
  fwd.x = 48; fwd.y = 32;
  const other = att.find((p) => p.role === 'MF');
  other.x = 46; other.y = 36;
  state.ball.x = 50; state.ball.y = 32;
  state.ball.z = 0; state.ball.vx = 0; state.ball.vy = 0; state.ball.vz = 0;
  state.ball.owner = fwd;
  fwd.hasBall = true;
  state.possession = attackingTeamId;
  state.chain = 0;
  state.pass = null;
  state.shot = null;
}

export function teamOf(state, player) {
  return player.team === 'vale' ? TEAMS.vale : TEAMS.iron;
}

export function allPlayers(state) {
  return [...state.players.vale, ...state.players.iron];
}
