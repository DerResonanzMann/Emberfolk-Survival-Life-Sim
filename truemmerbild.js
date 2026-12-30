// Staub, Splitter und Beben, wenn Gebäude brechen. Die Brocken selbst bewegt neuhaus.js
import { BD } from './data.js';
import { epoche } from './haustyp.js';
const R = Math.random, HELL = [[.56, .51, .44], [.48, .44, .38], [.63, .59, .53]], HOLZ = [[.42, .3, .18], [.3, .21, .13], [.5, .38, .24]], STEIN = [[.52, .47, .41], [.45, .22, .15], [.62, .58, .52], [.33, .31, .29]];
export function bruchFx(V, e, far) {
  if (far) return; const b = e.b, D = BD[b.k], ganz = e.k === 'einsturz', L = V.brL || (V.brL = []), h = V.sim.w.h(b.x, b.z), top = Math.min(24, 2.6 + (D.h || D.w * .8)); if (L.length > 8) L.shift();
  L.push({ b, t0: b.et, ganz, T: (b.eD || 1) + (b.ew || 1.1), n: 0, h, top, w: D.w, d: D.d, m: e.n - e.a, holz: epoche(b) < 5, i: 0 }); if (ganz) V.shakeC = Math.max(V.shakeC || 0, .12); V.gd = 1
}
// Punkt am Rand oder im Grundriss, in der Welt
const ort = (q, rand) => { const S = Math.sin(q.b.rot), C = Math.cos(q.b.rot); let u = R() - .5, v = R() - .5; if (rand) { if (R() < .5) u = u < 0 ? -.56 : .56; else v = v < 0 ? -.56 : .56 } u *= q.w; v *= q.d; return [q.b.x + u * C + v * S, q.b.z - u * S + v * C, (u * C + v * S) / q.w * 2, (-u * S + v * C) / q.d * 2] };
export function bruchBild(V, dt) {
  const L = V.brL; if (!L?.length) return; const P = V.part, t = V.sim.t, mob = V.mobile ? .5 : 1, ST = q => q.holz ? HOLZ : STEIN; for (let i = L.length - 1; i >= 0; i--) {
    const q = L[i], a = t - (q.b.et ?? q.t0); if (a > q.T + 3.5 || a < -8) { L.splice(i, 1); continue } const el = (n, f) => { q.i += n * mob * Math.min(.05, dt) * 60; while (q.i >= 1) { q.i--; f() } };
    // Vor dem Einsturz rieselt es aus den Fugen
    if (a < 0) { el(.5, () => { const [x, z] = ort(q, 1), y = q.h + R() * q.top; P.add({ x, y, z, vx: 0, vy: -.4, vz: 0, g: 2, l: 1.4, s: .1, s1: .35, c: HELL[R() * 3 | 0], al: .4 }) }); V.shakeC = Math.max(V.shakeC || 0, .05); continue }
    const f = a / q.T; if (f < 1) {
      el(q.ganz ? 3.2 : .6 + q.m * 8, () => { const r = ort(q, 1), y = q.h + q.top * Math.max(.05, (1 - f) * R()); P.add({ x: r[0], y, z: r[1], vx: r[2] * R() * 1.4, vy: -R() * 1.2, vz: r[3] * R() * 1.4, g: 0, l: 2.2, s: .35, s1: 1.7, c: HELL[R() * 3 | 0], al: .34, w: .6 }); if (R() < .6) P.add({ x: r[0], y, z: r[1], vx: r[2] * (1 + R() * 2.5), vy: R() * 1.6, vz: r[3] * (1 + R() * 2.5), g: 9.8, k: 1, vr: 7, l: 2.6, s: .05 + R() * .09, c: ST(q)[R() * ST(q).length | 0], al: 1, fl: q.h }) });
      if (q.ganz) V.shakeC = Math.max(V.shakeC || 0, .55 * Math.sin(Math.min(1, f * 1.4) * 3.14))
    }
    // Aufprall: Staubwalze läuft am Boden nach außen
    if (!q.n && a > (b => b.ew || 1.1)(q.b) * .8) { q.n = 1; const N = Math.round((q.ganz ? 70 + q.w * 3 : 10 + q.m * 90) * mob); for (let k = 0; k < N; k++) { const r = ort(q, 1), v = q.ganz ? 1.5 + R() * 4.5 : .5 + R() * 1.6, l = Math.hypot(r[2], r[3]) || 1; P.add({ x: r[0], y: q.h + .2 + R() * .8, z: r[1], vx: r[2] / l * v, vy: .3 + R() * (q.ganz ? 1.6 : .6), vz: r[3] / l * v, g: 0, l: q.ganz ? 3.5 + R() * 3 : 1.6 + R(), s: q.ganz ? .8 : .3, s1: q.ganz ? 3.4 + R() * 2.4 : 1.3, c: HELL[R() * 3 | 0], al: q.ganz ? .5 : .32, w: .9 }) } if (!q.ganz) V.shakeC = Math.max(V.shakeC || 0, Math.min(.2, q.m * 1.5)); V.birds?.auf?.(q.b.x, q.b.z, q.ganz ? 8 : 3) }
    if (q.ganz && f > .5) el(1.1 * Math.max(0, 1.6 - f), () => { const r = ort(q); P.add({ x: r[0], y: q.h + 1 + R() * 2, z: r[1], vx: (R() - .5) * .6, vy: .5 + R() * .9, vz: (R() - .5) * .6, g: 0, l: 4.5, s: 1, s1: 3.6, c: HELL[R() * 3 | 0], al: .3, w: 1.1 }) })
  }
}
