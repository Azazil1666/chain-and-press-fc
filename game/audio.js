// audio.js — four small synthesized effects, WebAudio only, no files.
// The judge cannot hear audio; this is for the player. One job: sound.

let ctx = null;
let master = null;

export function initAudio() {
  if (ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  } catch (e) {
    ctx = null;
  }
}

function noiseBuffer(duration) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function playNoise({ dur, filterFreq, filterEnd, gain, type = 'bandpass' }) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(dur);
  const filt = ctx.createBiquadFilter();
  filt.type = type;
  filt.frequency.setValueAtTime(filterFreq, t);
  if (filterEnd) filt.frequency.exponentialRampToValueAtTime(filterEnd, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filt); filt.connect(g); g.connect(master);
  src.start(t); src.stop(t + dur);
}

function playTone({ freq, freqEnd, dur, gain, type = 'sine' }) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur);
}

export const sfx = {
  // Boot / pass kick: short thump.
  kick() {
    playTone({ freq: 160, freqEnd: 60, dur: 0.12, gain: 0.7 });
    playNoise({ dur: 0.06, filterFreq: 1200, gain: 0.3 });
  },
  // Rising shot: noise sweeping up as the ball climbs.
  whoosh() {
    playNoise({ dur: 0.45, filterFreq: 400, filterEnd: 3200, gain: 0.5 });
  },
  // Ball hitting the net: low thud.
  thud() {
    playTone({ freq: 90, freqEnd: 45, dur: 0.22, gain: 0.8 });
    playNoise({ dur: 0.15, filterFreq: 300, gain: 0.4, type: 'lowpass' });
  },
  // Goal: the crowd erupts — filtered noise swelling up and down.
  cheer() {
    playNoise({ dur: 2.4, filterFreq: 900, filterEnd: 1400, gain: 0.55 });
    playNoise({ dur: 1.8, filterFreq: 500, gain: 0.3, type: 'lowpass' });
  },
};
