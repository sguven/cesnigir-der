// Eye-level walks use the surveyed ground and the same obstacle grid as the animated villager.
// Head movement and sounds are driven by distance on the ground, including when sliding along a fence.
import { onBridge } from './bridge.js';

export const stops = [
  ['carsi', 'Çarşı', 250, 138, 1.6, -0.04],
  ['sokak', 'Köy sokağı', 250, 124, -0.18, -0.035],
  ['kopru', 'Çeşnigir Köprüsü', -375.1, -277.99, -1.2703, -0.15],
  ['kiyi', 'Kızılırmak kıyısı', -314, -250, 1.15, -0.07],
  ['park', 'İskele yolu', -255, -370, 0.29, -0.12],
];

export function createStroll({ P, surfaceInto, pushOut, footstep }) {
  const ground = {}, q = {}, reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let vx, vz, phase, lift, held, left;
  function reset() { vx = vz = lift = phase = 0; held = left = false; }
  reset();

  function step(dt, x, z, run, jump, grid) {
    const speed = run ? 4.6 : 1.62, blend = 1 - Math.exp(-dt * (x || z ? 10 : 18));
    vx += (x * speed - vx) * blend;
    vz += (z * speed - vz) * blend;
    const ox = P.x, oz = P.z, nx = ox + vx * dt, nz = oz + vz * dt;
    const limit = P.y + (P.vy ? 0.12 : 0.42);
    const blocked = (a, b) => grid && grid.topIn(a, b, 0.29, limit) > limit;
    const stuck = blocked(ox, oz); // a late-loading grid must still let us leave
    function move(a, b) {
      q.x = a; q.z = b; pushOut(q, 0.34);
      surfaceInto(ground, q.x, q.z, P.y + 0.5);
      if (ground.water || ground.y > limit || (!stuck && blocked(q.x, q.z))) return false;
      P.x = q.x; P.z = q.z; return true;
    }
    // A successful move already sampled the surface at the final position.
    if (!move(nx, nz) && !move(nx, oz) && !move(ox, nz)) {
      surfaceInto(ground, P.x, P.z, P.y + 0.5);
    }
    let floor = ground.y;
    if (grid) {
      const top = grid.topIn(P.x, P.z, 0.15, floor);
      if (top > floor && top <= limit) floor = top;
    }
    if (jump && !held && P.vy === 0) P.vy = 4.2;
    held = jump;
    const down = P.vy === 0;
    P.vy -= 9.81 * dt; P.y += P.vy * dt;
    if (P.y <= floor || (down && P.y - floor < 0.24)) { P.y = floor; P.vy = 0; }

    const distance = P.vy ? 0 : Math.min(speed * dt, Math.hypot(P.x - ox, P.z - oz));
    phase += distance / (run ? 1.5 : 0.81);
    if (phase >= 1) {
      phase -= 1; left = !left;
      footstep(onBridge(P.x, P.z) ? 'stone' : ground.road ? 'road' : 'earth', left, run);
    }
    const amplitude = reduced.matches ? 0 : Math.min(1, distance / dt) * (run ? 0.034 : 0.018);
    lift += (amplitude * Math.sin(phase * Math.PI * 2) - lift) * (1 - Math.exp(-dt * 22));
    return lift;
  }
  return { reset, step };
}
