// Die Umgebung antwortet auf die eigene Figur: niedergetretenes Gras, raschelnde Büsche, auffliegende Vögel, Ringe im Wasser
import * as T from 'three';
import { U } from './gfx.js';
const M = new T.Matrix4(), C = new T.Color(), RN = 14;
export class Umgeb {
  constructor(V) { this.V = V; this.sp = []; this.r = []; this.bT = 0; this.vT = 6; this.wT = new Map(); const g = new T.RingGeometry(.955, 1, 36).rotateX(-Math.PI / 2), m = this.m = new T.InstancedMesh(g, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }), RN); m.frustumCulled = false; m.renderOrder = 6; m.count = 0; m.setColorAt(0, C.set('#fff')); V.sc.add(m) }
  tick(dt, me) {
    const V = this.V, S = V.sim, W = S.w, p = me?.on && !me.p?.inside && !me.p?.car ? me.p : null; this.bT -= dt; this.vT -= dt; if (this.w !== W) { this.w = W; this.sp.length = this.r.length = 0 }
    if (p) {
      const L = this.sp, a = L[L.length - 1], v = p.anim === 'run' ? 2 : p.anim === 'walk' ? 1 : 0, h = W.h(p.x, p.z); if (v && !p.jy && (!a || Math.hypot(a.x - p.x, a.z - p.z) > .65)) { L.push({ x: p.x, z: p.z, t: V.t }); if (L.length > (V.mobile ? 5 : 11)) L.shift() }
      // Büsche rascheln und verlieren ein paar Blätter
      if (v && this.bT < 0) for (const b of W.bushes) if (!b.gone && Math.abs(b.x - p.x) < 1 && Math.abs(b.z - p.z) < 1) { this.bT = .5; S.emit('rustle', { x: b.x, z: b.z }); if (S.season < 3) V.burst(b.x, W.h(b.x, b.z) + .6 * b.s, b.z, v * 3, { c: [[.32, .44, .16], [.24, .36, .12]], v: .9, up: 1.1, s: .05, l: .9, w: .8 }); break }
      // Wer rennt, scheucht Vögel aus den Bäumen auf
      if (v === 2 && this.vT < 0 && !S.night && S.weather.rain < .5) { this.vT = 3; const x = p.x + Math.sin(p.rot) * 9, z = p.z + Math.cos(p.rot) * 9, t = S.nearest(W.trees, { x, z }, o => o.st === 0 && o.g > .7, 9); if (t && Math.random() < .5) { this.vT = 25; V.birds.auf(t.x, t.z, 3.5 * t.s, p); S.emit('rustle', { x: t.x, z: t.z }) } }
      this.nass(p, h, v, dt); for (const q of S.people) if (q.gf && q !== p && q.vis && !q.inside) this.nass(q, W.h(q.x, q.z), q.anim === 'walk' || q.anim === 'run' ? 1 : 0, dt)
    }
    while (this.sp.length && V.t - this.sp[0].t > 6) this.sp.shift(); const B = V.tb?.boden; if (B && p) for (const q of this.sp) if (Math.hypot(q.x - p.x, q.z - p.z) > .5) B.push({ x: q.x, z: q.z, R: .6, k: .75 * (1 - (V.t - q.t) / 6) });
    let n = 0; const m = this.m, licht =   .05 + .3 * (1 - U.uNight.value); this.r = this.r.filter(q => (q.t += dt) < 1.7); for (const q of this.r) { if (n >= RN) break; const k = q.t / 1.7, s = .25 + q.s * (1 - (1 - k) * (1 - k)); M.makeScale(s, 1, s).setPosition(q.x, .07, q.z); m.setMatrixAt(n, M); m.setColorAt(n++, C.setScalar(licht * (1 - k) * (1 - k))) } m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true }
  }
  nass(p, h, v, dt) { if (h > -.03 || U.uSnow.value > .5 || this.w.dk[this.w.idx(p.x, p.z)] || (p.fy ?? 0) > .5) return; let t = (this.wT.get(p.id) || 0) - dt; if (t < 0) { t = v ? .42 : 1.5; this.r.push({ x: p.x, z: p.z, t: 0, s: v ? 1.5 : .9 }); if (this.r.length > RN) this.r.shift(); if (v) { this.V.burst(p.x + Math.sin(p.rot) * .3, .08, p.z + Math.cos(p.rot) * .3, p.anim === 'run' ? 12 : 5, { c: [[.8, .9, .96], [.9, .95, 1]], v: p.anim === 'run' ? 1.6 : .9, up: p.anim === 'run' ? 2.2 : 1.2, s: .055, l: .6, al: .75 }); if (p.anim === 'run') this.V.sim.emit('splash', { x: p.x, z: p.z, q: 1 }) } } this.wT.set(p.id, t) }
}
