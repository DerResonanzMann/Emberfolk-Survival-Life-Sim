// Trümmer: Gebäude brechen Stück für Stück auseinander. b.ez (0 bis 1): wie viel schon gefallen ist, b.ez0 Stand vor dem letzten Bruch, b.et Zeitpunkt, b.eD Dauer.
// b.eg: ganz eingestürzt, b.eb: wie weit der Haufen zugewachsen ist. sim.tr: Haufen von Gebäuden, die es nicht mehr gibt
import { BD } from './data.js';
import { DAY, YEAR } from './time.js';
import { clamp, dist } from './world.js';
import { epoche } from './haustyp.js';
const h2 = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s) }, JT = YEAR / DAY;
export const bricht = b => { const D = BD[b.k]; return !!D && D.w > 3 && b.k !== 'feld' && b.k !== 'zelt' && b.k !== 'markt' && !D.nat };
// Schicksal eines leeren Gebäudes: erster Bruch, Jahr des Einsturzes (oder nie), Endstand
export const los = b => { const e = epoche(b) || 0, z = h2(b.id * .61, 4.7), q = h2(b.id * 1.7, 8.3), holz = e > 0 && e < 5 ? .8 : 1.15; return { a: (.7 + 2.4 * z) * holz, x: q < .58 ? (2.6 + 7.5 * h2(b.id * .29, 1.9)) * holz : 1e9, m: .5 + .35 * h2(b.id * .43, 6.1) } };
export function extendTruemmer(Sim) {
  const P = Sim.prototype, { tick, destroy, ruineAus, ruineWeg, endeBau, endeTakt, save, place } = P, laden = Sim.load; Object.assign(P, {
    // Ein Stück bricht heraus. n neuer Stand, ganz: alles stürzt ein
    brechen(b, n, ganz) {
      const a = b.ez || 0; n = Math.min(1, n); if (n <= a + .002) return; if (this.eSp) { b.ez = b.ez0 = n; b.et = -1e6; if (ganz) b.eg = 1; return } b.ez0 = a; b.ez = n; if (ganz) { b.eg = 1; b.et = this.t + 2.2; b.eD = 1 + BD[b.k].w * .035; b.ew = 1.5 } else { b.et = this.t + .4; b.eD = .5 + (n - a) * 9; b.ew = 1.1 } this.emit(ganz ? 'einsturz' : 'bruch', { b, x: b.x, z: b.z, w: BD[b.k].w, a, n })
    },
    endeBau(v, d, j) {
      endeBau.call(this, v, d, j); for (const b of v.b) {
        if (!b.done || !bricht(b)) continue; if (b.ez === undefined) { b.ez = b.vf > .3 ? (b.vf - .3) * .5 : 0; b.ez0 = b.ez; b.et = -1e6 } if (b.eg) { b.eb = Math.min(1, (b.eb || 0) + d * .03 * this.R('wuchs') * (this.season > 2.7 ? .2 : 1.2)); b.mo = Math.min(1, (b.mo || 0) + d * .01); continue }
        const L = los(b), ruhe = this.t > (b.et || 0) + 6 || this.eSp; if (!ruhe) continue; if (j > L.x) { this.brechen(b, 1, 1); continue } if (j < L.a) continue; const st = this.weather.wind > .7 || this.weather.rain > .5 ? 1.5 : .85, z = Math.min(L.m, (j - L.a) / 9 * L.m * 1.25 + .05); if (z - b.ez > .025 && this.r() < d * .5 * st) { this.brechen(b, b.ez + Math.min(z - b.ez, .025 + this.r() * this.r() * .14)); b.eb = Math.max(b.eb || 0, 0) } else if (b.ez > .05) b.eb = Math.min(.75, (b.eb || 0) + d * .016)
      }
    },
    // Haufen in verlassenen Orten wachsen zu, auch beim Zeitsprung
    endeTakt(d) { endeTakt.call(this, d); const z = d * .03 * this.R('wuchs') * (this.season > 2.7 ? .2 : 1.2); for (const r of [...this.tr || [], ...this.villages.flatMap(v => v.dead ? v.ru || [] : [])]) { r.eb = Math.min(1, (r.eb || 0) + z); r.mo = Math.min(1, (r.mo || 0) + z * .5) } },
    // Was brennt, bombardiert oder umgeworfen wird, fällt auseinander und bleibt als Schutt liegen
    destroy(b) {
      const v = this.villages.find(q => q.id === b.v), t = b.done && bricht(b) && (b.hp <= 0 || v?.dead); destroy.call(this, b); if (!t || v?.ru?.some(r => r.id === b.id)) return; const g = { id: b.id, v: b.v, k: b.k, x: b.x, z: b.z, rot: b.rot, sx: b.sx, hs: b.hs, m: b.m, ep: b.ep, za: b.za, av: b.av, sm: Math.max(.5, b.sm || 0), mo: b.mo || 0, ra: 0, hp: 100, done: true, ez: b.ez || 0, eb: b.eb || 0, t0: this.t, br: b.brT > this.t - 60 || b.fire > 0 ? 1 : 0 }; (this.tr = this.tr || []).push(g); this.brechen(g, 1, 1); g.et = this.t + .8; if (this.tr.length > 24) this.tr.shift()
    },
    ruineAus(v, b, br) { const r = ruineAus.call(this, v, b, br); if (bricht(b)) { r.ez = b.ez || 0; r.m = b.m; r.av = b.av; const s = h2(b.id, 2.4); if (s < .5) { this.brechen(r, 1, 1); r.et = this.t } else { this.brechen(r, .5 + s * .35); r.et = this.t; r.eD = 1.6 } } return r },
    place(v, ...a) { const b = place.call(this, v, ...a); if (b && this.tr?.length) this.tr = this.tr.filter(r => dist(r, b) > (BD[r.k].w + BD[b.k].w) / 2 + .5); return b },
    tick(dt) {
      tick.call(this, dt); if ((this.trT = (this.trT || 0) - dt) > 0) return; this.trT = 2; if (this.tr?.length) for (const r of [...this.tr]) { const v = this.villages.find(q => q.id === r.v), a = this.t - r.t0; if (v && !v.dead) { if (a > DAY * 1.2) r.ab = clamp((a - DAY * 1.2) / DAY, 0, 1) } if (r.ab >= 1) this.tr.splice(this.tr.indexOf(r), 1) }
      for (const v of this.villages) for (const r of v.ru || []) if (r.ez > .1) { if (!this.ende && this.t - r.t > DAY * 3) r.eb = Math.min(1, (r.eb || 0) + 2 / DAY * .03) }
    },
    save() { const d = save.call(this); if (this.tr?.length) d.tr = this.tr.map(r => ({ ...r })); return d }
  });
  Sim.load = d => { const s = laden.call(Sim, d); if (d.tr) s.tr = d.tr; for (const v of s.villages) { for (const b of v.b) if (b.ez !== undefined) { b.et = -1e6; b.ez0 = b.ez } for (const r of v.ru || []) { if (r.ez === undefined && bricht(r)) { r.ez = .62 + .38 * h2(r.id, 3.3); if (r.ez > .85) r.ez = r.eg = 1 } r.ez0 = r.ez; r.et = -1e6 } } for (const r of s.tr || []) { r.ez0 = r.ez; r.et = -1e6 } return s }
}
