// Zeichnet frei Gebautes: Stämme aus der Bauapp Stück für Stück, Möbel, Vorschau als durchscheinender Bauplan, Pfeile und liegende Dinge
import * as T from 'three';
import { ding } from './haustyp.js';
import { BD } from './data.js';
import { typ } from './haustyp.js';
import { TEILE, staebe, ist, soll, nachWelt, nachTeil, WH } from './teile.js';
const M = new T.Matrix4(), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), H = new T.Vector3(), C = new T.Color(), UP = new T.Vector3(0, 1, 0), SEIT = new T.Vector3(0, 0, 1);
// Matrix, die den liegenden Stamm (1,4 m lang, 0,11 m Halbmesser) an eine Stelle legt
function stab(x, y, z, dx, dy, dz, l, r, dreh = 0) { X.set(dx, dy, dz); H.copy(Math.abs(dy) > .95 ? SEIT : UP); Z.crossVectors(X, H).normalize(); Y.crossVectors(Z, X); if (dreh) { const c = Math.cos(dreh), s = Math.sin(dreh), a = Y.clone(); Y.multiplyScalar(c).addScaledVector(Z, s); Z.multiplyScalar(c).addScaledVector(a, -s) } const k = r / .11; M.makeBasis(X.multiplyScalar(l / 1.4), Y.multiplyScalar(k), Z.multiplyScalar(k)); const e = M.elements; e[12] = x - e[4] * .11; e[13] = y - e[5] * .11; e[14] = z - e[6] * .11; return M }
export class TeilBild {
  constructor(V) { this.V = V; const m = this.mat = new T.MeshBasicMaterial({ transparent: true, opacity: .34, depthWrite: false }); const g = new T.CylinderGeometry(.11, .11, 1.4, 7, 1).rotateZ(Math.PI / 2).translate(0, .11, 0), k = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0); this.st = this.neu(g, m, 700); this.ks = this.neu(k, m, 60) }
  neu(g, m, n) { const i = new T.InstancedMesh(g, m, n); i.frustumCulled = false; i.renderOrder = 5; i.count = 0; i.setColorAt(0, C.set('#fff')); this.V.sc.add(i); return i }
  holz(x, y, z, dx, dy, dz, l, r, id) { const V = this.V, c = V.cam.position, cd = Math.hypot(x - c.x, y - c.y, z - c.z), E = this.E = V.nh.hol(ding('x_stamm'), cd); if (!E || cd > (V.mobile ? 90 : 160)) return; V.nh.frei_(E, stab(x, y, z, dx, dy, dz, l, r * (1 + (Math.abs(id | 0) * 7 % 5) * .012), id * 1.7), x, y, z, cd * .7, [1, 1, 0, 0], [0, 0, (id * .37) % 1, y - 5], l) }
  plan(m, col) { if (m.count >= m.instanceMatrix.count) return; m.setMatrixAt(m.count, M); m.setColorAt(m.count++, C.set(col)) }
  teil(t, f, col, kurz) {
    const D = TEILE[t.k], c = Math.cos(t.r), s = Math.sin(t.r); if (D.m) { if (f >= 1) { const o = { id: t.id }; this.V.nh.ding(D.m, t.x, t.y, t.z, t.r, o) } else { M.makeRotationY(t.r); M.scale(H.set(D.b[0] * 2, D.b[2], D.b[1] * 2)); M.setPosition(t.x, t.y, t.z); this.plan(this.ks, col) } return }
    const L = staebe(t.k), n = Math.floor(L.length * f + .001); for (let i = 0; i < L.length; i++) { const q = L[i], da = i < n; if (kurz && q[1] > kurz) continue; if (!da && !col) continue; const x = t.x + q[0] * c + q[2] * s, z = t.z - q[0] * s + q[2] * c, y = t.y + q[1], dx = q[3] * c + q[5] * s, dz = -q[3] * s + q[5] * c; if (da) this.holz(x, y, z, dx, q[4], dz, q[6], q[7], t.id + i * 3); else { stab(x, y, z, dx, q[4], dz, q[6], q[7]); this.plan(this.st, col) } }
    // Böden über Gefälle stehen auf Pfosten
    if (t.k === 'boden' && f > 0) for (const a of [-1.3, 1.3]) for (const b of [-1.3, 1.3]) { const [x, z] = nachWelt(t, a, b), h = this.V.sim.w.h(x, z), l = t.y - .3 - h; if (l > .12 && l < 2.2) this.holz(x, h + l / 2, z, 0, 1, 0, l + .3, .13, t.id + a) }
  }
  bild(me) {
    const V = this.V, S = V.sim, u = S.ueb; this.st.count = this.ks.count = 0; if (u?.T) {
      const p = me?.on ? me.p : null, cp = V.cam.position, fy = p ? p.fy ?? S.w.h(p.x, p.z) : 0, auf = p && !V.fp ? S.dachUeber(p) : 0;
      for (const t of u.T) {
        if (Math.abs(t.x - V.C.x) > 130 || Math.abs(t.z - V.C.z) > 130) continue; const f = t.f ? 1 : ist(t) / soll(t.k); let kurz = 0;
        // Von oben gesehen: Dach und die Wände vor der Figur verdecken nichts
        if (auf && Math.hypot(t.x - p.x, t.z - p.z) < 9) { if (t.y > fy + 1.4) continue; const w = TEILE[t.k].a === 'wand'; if (w && Math.abs(t.y - fy) < 1.4 && (t.x - p.x) * (cp.x - p.x) + (t.z - p.z) * (cp.z - p.z) > .4) kurz = .75 }
        this.teil(t, f, f < 1 ? '#bfe3ff' : null, kurz); if (t.k === 'stapel' && t.f) { const c = Math.cos(t.r), s = Math.sin(t.r), N = t.i?.log || 0; for (let i = 0; i < N; i++) { const r = i / 5 | 0, b = -.36 + (i % 5) * .18 + (r % 2) * .02; this.holz(t.x + b * s, t.y + .2 + r * .19, t.z + b * c, c, 0, -s, 2.3, .1, i) } } else if (t.k === 'licht' && t.f) { V.nh.ding('x_w_torch_1', t.x + .21, t.y + .75, t.z, 0, { rx: -Math.PI / 2, id: t.id }); if (S.night) V.fires.push({ x: t.x, y: t.y + 1.62, z: t.z, s: .5, l: 1, r: 8, i: .7 }) }
      }
      for (const [i, l] of u.L.entries()) this.holz(l.x, S.w.h(l.x, l.z) + .13, l.z, Math.cos(l.r), 0, -Math.sin(l.r), 2.3, .15, i); for (const d of u.D) { const y = S.w.h(d.x, d.z) + .03, k = { pfeil: 'x_pfeil', stein: 'x_stein', fell: 'gs_fell', roh: 'gs_fell', holz: 'x_stamm', faser: 'gs_buendel0' }[d.k] || 'gs_buendel0'; V.nh.ding(k, d.x, y, d.z, d.x * 9, { s: k === 'x_stamm' ? .5 : 1 }) }
      if (p && u.last > 0 && p.sx !== undefined) { const r = p.sr ?? p.rot, s = Math.sin(r), c = Math.cos(r), y = V.fp ? cp.y - .32 : (p.fyS ?? fy) + 1.5; for (let i = 0; i < u.last; i++) { const a = -.3 - i * .04, x = p.sx + c * a, z = p.sz - s * a; this.holz(x, y + i * .26, z, s, 0, c, 2.2, .13, 40 + i) } }
    }
    if (me?.gh && !TEILE[me.gh.k]) { const g = me.gh, D = BD[g.k]; if (g.r !== undefined && D) { M.makeRotationY(g.r); M.scale(H.set(D.w, .5, D.d)); M.setPosition(g.x, S.w.h(g.x, g.z) - .1, g.z); this.plan(this.ks, g.ok ? '#7dff9a' : '#ff6a55'); if (this.gb?.k !== g.k) this.gb = { k: g.k, id: 1, m: 0, sx: 1 }; Object.assign(this.gb, { x: g.x, z: g.z, rot: g.r }); const t = typ(this.gb); if (t) V.nh.put(this.gb, t, S.w.h(g.x, g.z), 5, 1, 0, -1, 0) } } else if (me?.gh) this.teil(me.gh, 0, me.gh.ok ? '#7dff9a' : '#ff6a55', 0); for (const a of me?.pf || []) { const l = Math.hypot(a.vx, a.vy, a.vz) || 1; V.nh.ding('x_pfeil', a.x, a.y, a.z, Math.atan2(a.vx, a.vz), { rx: -Math.asin(a.vy / l), id: 3, fein: 1 }) }
    for (const m of [this.st, this.ks]) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true } }
  }
}
// Haltung der eigenen Arme in der Ich-Sicht: Werkzeug rechts unten im Bild, Schläge laufen durchs Blickfeld
export function ichPose(P, p, an) {
  const hau = /^(hieb|seit|stich|pick|chop)$/.test(an), geh = /^(idle|walk|run|crouch)$/.test(an), t = p.at; if (!hau && !geh && an !== 'aim' && an !== 'block') return; for (let i = 0; i < 6; i++) P[i] = 0; const arm = (k, a, e, z, w, o) => { P[k] = -a; P[k + 1] = k > 9 ? -z : z; P[k + 2] = k > 9 ? -o : o; P[k + 3] = -e; P[k + 4] = P[k + 5] = 0; P[k + 6] = a + e - w; P[k + 7] = P[k + 8] = 0 };
  if (an === 'aim') { const z = Math.min(1, t / .9); arm(9, 1.5, .08, .38, 1.5, 0); arm(18, 1.42, .5 + 1.3 * z, 0, 1.5, .1); return } if (an === 'block') { arm(18, 1.55, .95, .5, 1.5, .1); return }
  const s = p.tool === 'spear', b = Math.sin(p.ph) * (an === 'run' ? .1 : an === 'walk' ? .05 : 0); if (geh) { if (p.tool && p.tool !== 'bow') arm(18, 1.42 + b, .5, .3, p.tool === 'torch' ? .95 : s ? .3 : .85, .02); return }
  arm(9, .3, .4, 0, .7, .05); const w = t < .26 ? t / .26 : t < .42 ? 1 - 2 * (t - .26) / .16 : -Math.max(0, 1 - (t - .42) / .34); if (an === 'stich') arm(18, 1.42 - .05 * w, .5 + .75 * Math.max(-.6, w), .15, .12, 0); else arm(18, 1.42 + .5 * w, .5 + .25 * w, .15 + (an === 'seit' ? -.5 * w : 0), .85 + .95 * w, 0)
}
