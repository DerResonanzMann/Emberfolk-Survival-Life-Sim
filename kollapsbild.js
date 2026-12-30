// Was der Zusammenbruch auf den Straßen hinterlässt: Tragen, Särge, Sperren, verlorenes Gepäck, brennende Tonnen und Autos
import { ding } from './haustyp.js';
export function kollapsBild(V, dt) {
  const s = V.sim, K = s.kol || s.kolAlt; if (!K) return; const w = s.w, N = V.nh, cp = V.cam.position, L = V.mobile ? 170 : 340, z = s.kol ? 0 : 1; for (const d of K.D) { if (Math.hypot(d.x - cp.x, d.z - cp.z) > L || !ding(d.n)) continue; const y = w.h(d.x, d.z); if (!V.seenB(d.x, y, d.z)) continue; const k = z ? 0 : Math.max(0, 1 - (s.t - d.t) * 3); N.ding(d.n, d.x, y + (d.y || 0) + k * .8, d.z, d.r, { id: d.i, s: d.s || 1, rz: d.rz || 0 }) }
  for (const f of K.F || []) { const r = Math.min(1, (f.T - s.t) / 20), y = w.h(f.x, f.z) + f.y; if (r <= 0 || Math.hypot(f.x - cp.x, f.z - cp.z) > L * 1.4) continue; V.fires.push({ x: f.x, y, z: f.z, s: f.s * r }); if (f.s > 1 && Math.random() < dt * 7) V.part.add({ x: f.x + (Math.random() - .5) * .8, y: y + 1.4, z: f.z + (Math.random() - .5) * .8, vx: (Math.random() - .5) * .3, vy: 1.6 + Math.random(), vz: (Math.random() - .5) * .3, l: 5.5, s: .5, s1: 3.2, c: [.1, .09, .09], al: .5 * r, w: 1.3 }) }
}
