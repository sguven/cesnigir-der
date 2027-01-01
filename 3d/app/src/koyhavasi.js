// v1.46: "Köy havası" — the Toros Sürüşü background tune, made here in the browser with WebAudio (no recording, so no
// copyright and nothing to download). A short Hicaz-flavoured saz line over a drone and a davul pattern, ~17 s, looped.
// start() needs a running AudioContext (a tap has to have happened); stop() fades it out. Costs a handful of short-lived
// oscillators a second.
export function createKoyHavasi(ac, out) {
  const master = ac.createGain(); master.gain.value = 0; master.connect(out);
  const BPM = 116, E = 60 / BPM / 2;   // one eighth note in seconds
  const D4 = 293.66, f = st => D4 * Math.pow(2, st / 12);
  // Hicaz on D: D Eb F# G A Bb C D  (semitones 0 1 4 5 7 8 10 12); [note, eighths], null = rest
  const MEL = [
    [7, 1], [8, 1], [7, 1], [5, 1], [4, 2], [5, 1], [4, 1],
    [1, 1], [4, 1], [1, 1], [0, 1], [0, 4],
    [0, 1], [1, 1], [4, 1], [5, 1], [7, 2], [8, 1], [10, 1],
    [8, 1], [7, 1], [5, 1], [4, 1], [5, 2], [7, 2],
    [12, 1], [10, 1], [8, 1], [7, 1], [8, 2], [7, 1], [5, 1],
    [4, 1], [5, 1], [7, 1], [5, 1], [4, 2], [null, 2],
    [7, 1], [5, 1], [4, 1], [1, 1], [4, 2], [5, 1], [4, 1],
    [1, 1], [0, 1], [1, 1], [4, 1], [0, 4],
  ];
  const BAR = 8, BARS = MEL.reduce((s, n) => s + n[1], 0) / BAR;
  // davul: D = düm (low), t = tek (high), per eighth of one bar
  const DAVUL = ['D', '', 't', 't', 'D', '', 't', ''];
  let on = false, timer = 0, next = 0, step = 0, mi = 0, left = 0, noise = null;

  function pluck(t, freq, dur, vol) {
    const g = ac.createGain(), lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(freq * 6, t); lp.frequency.exponentialRampToValueAtTime(freq * 1.5, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(g); g.connect(master);
    for (const [type, mul, det] of [['sawtooth', 1, -4], ['triangle', 2, 3]]) {
      const o = ac.createOscillator(); o.type = type; o.frequency.value = freq * mul; o.detune.value = det;
      o.connect(lp); o.start(t); o.stop(t + dur + 0.02);
    }
  }
  function drum(t, low) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(low ? 120 : 260, t); o.frequency.exponentialRampToValueAtTime(low ? 48 : 150, t + (low ? 0.18 : 0.06));
    g.gain.setValueAtTime(low ? 0.9 : 0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (low ? 0.3 : 0.09));
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.32);
    if (!low && noise) {   // the stick's slap
      const n = ac.createBufferSource(), hp = ac.createBiquadFilter(), ng = ac.createGain();
      n.buffer = noise; hp.type = 'highpass'; hp.frequency.value = 2500;
      ng.gain.setValueAtTime(0.18, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      n.connect(hp); hp.connect(ng); ng.connect(master); n.start(t); n.stop(t + 0.06);
    }
  }
  let drone = null;
  function startDrone(t) {
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 1.5); g.connect(master);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; lp.connect(g);
    const os = [D4 / 2, D4 * 0.75].map(fr => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(lp); o.start(t); return o; });
    drone = { g, os };
  }
  function tick() {
    while (next < ac.currentTime + 0.3) {
      const s = step % BAR;
      if (left <= 0) {
        const [n, len] = MEL[mi]; mi = (mi + 1) % MEL.length; left = len;
        if (n !== null) pluck(next, f(n), Math.min(0.9, len * E * 1.6), 0.22);
      }
      left--;
      if (DAVUL[s]) drum(next, DAVUL[s] === 'D');
      // the saz strums the drone string on the off-beats
      if (s % 2 === 1) pluck(next, D4 / 2, 0.18, 0.06);
      next += E; step = (step + 1) % (BAR * BARS);
    }
  }
  return {
    start() {
      if (on) return; on = true;
      if (!noise) { noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.06), ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const t = ac.currentTime + 0.05;
      master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(0.32, t + 0.6);
      next = t; step = 0; mi = 0; left = 0;
      startDrone(t); tick(); timer = setInterval(tick, 100);
    },
    stop() {
      if (!on) return; on = false; clearInterval(timer);
      const t = ac.currentTime;
      master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(0, t + 0.4);
      if (drone) { const d = drone; drone = null; d.os.forEach(o => o.stop(t + 0.5)); setTimeout(() => d.g.disconnect(), 700); }
    },
    get on() { return on; },
  };
}
