// Grüne Orte: Bewohner legen laufend Straßenbäume, Sträucher, Beete und Schmuck an, je mehr Menschen, desto mehr. Gewachsene Orte beginnen schon grün
import { BD } from './data.js';
import { DAY } from './time.js';
import { clamp, dist } from './world.js';
const TAU = Math.PI * 2, FREI = /^(Mäht|Sitzt|Erkundet|Spaziert|Macht einen Spaz|Kehrt|Fegt|Freut|Trödelt|Unterhält|Beobachtet|Schaut|Schneidet|Macht eine Pause|Streift|Hängt vor|Sucht Pilze)/;
export function extendGruen(Sim) {
  const P = Sim.prototype, { addVillage, villageTick, gartenWunsch, beautify } = P; Object.assign(P, {
    // Freie Stelle für Grün, schneller als eine Suche über alle Bäume der Welt
    gap(v) {
      const W = this.w, R = this.townR(v) * .95; for (let i = 0; i < 40; i++) {
        const a = this.rnd(TAU), r = Math.sqrt(this.r()) * R, x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r, j = W.idx(x, z); if (r < 9.5 || !W.walk(x, z) || W.h(x, z) < .8 || W.ln[j] || W.rd[j] > .1 || W.soil[j] || W.res && W.res[j]) continue; let ok = 1;
        for (const b of v.b) { if (Math.abs(b.x - x) > 9 || Math.abs(b.z - z) > 9) continue; const D = BD[b.k]; if (dist(b, { x, z }) < Math.hypot(D.w, D.d) / 2 + (D.deco ? 1.3 : 1.7)) { ok = 0; break } } if (!ok) continue; W.around(x, z, 3, t => { if (t.st < 3 && Math.abs(t.x - x) < 2.8 && Math.abs(t.z - z) < 2.8) ok = 0 }); if (!ok) continue;
        // Vor Türen und an Wegrändern bleibt Platz zum Gehen
        for (const [u, w] of [[1.7, 0], [-1.7, 0], [0, 1.7], [0, -1.7]]) if (W.ln[W.idx(x + u, z + w)]) { ok = 0; break } if (ok) for (const b of v.b) if (!BD[b.k].deco && Math.abs(b.x - x) < 9 && Math.abs(b.z - z) < 9) { const d = this.door(b, 1.6); if (Math.hypot(d.x - x, d.z - z) < 2) { ok = 0; break } }
        if (ok) return { x, z, rot: this.rnd(TAU) }
      } return null
    },
    gruenSoll(v) { return Math.min(260, 10 + this.ofN(v) * 1.1) * this.R('deko') },
    addVillage(x, z, n, age, ...a) {
      const v = addVillage.call(this, x, z, n, age, ...a); if (!v || v.age < 1 || !this.R('deko')) return v; this.full0 = 1; const N = Math.min(150, 6 + this.ofN(v) * .4) * Math.min(1.5, this.R('deko')); for (let i = 0; i < N; i++) { if (i % 3 === 0) { const s = this.roadSide(v, 2.5, .8); if (s) { this.plantAt(v, i % 2 ? 'baum' : 'busch', s); continue } } const s = this.gap(v); if (s) this.plantAt(v, this.fillKind(v), s) } this.full0 = 0; v.gz = N * .8 | 0; return v
    },
    // Mehr Familien wollen etwas Grün am Haus
    gartenWunsch(b) { const g = gartenWunsch.call(this, b); return g ? g : (b.id * 7) % 5 ? 1 : 0 },
    // Wer gerade Zeit hat, pflanzt etwas
    pflanzen(p, v) {
      const an = this.r() < .4 ? this.roadSide(v, this.rnd(2.3, 2.9), .7) : null, s = an || this.gap(v); if (!s || !this.reach(v, s)) return false; let k = an ? this.r() < .6 ? 'baum' : 'busch' : this.fillKind(v); if (BD[k]) { if (!Object.entries(BD[k].cost).every(([r, m]) => v.store[r] >= m + 3) || BD[k].age > v.age) k = 'busch'; else if (this.make(p, v, k, s)) { v.gz = (v.gz || 0) + 1; return true } else k = 'busch' }
      this.abort(p); this.go(p, s.x + .8, s.z, 0, .5); this.act(p, 'hoe', 3.4, { tool: 'hoe', face: s, every: 1.1, on2: () => this.emit('dig', s) }); this.act(p, 'gather', 2.2, { face: s, every: 1, on2: () => this.emit('rustle', s), end: () => { this.plantAt(v, k, s); v.gz = (v.gz || 0) + 1; p.mood = Math.min(100, p.mood + 6); p.fun = Math.min(100, p.fun + 12); this.learn(p, 'farm', .01) } }); p.why = k === 'busch' ? 'Pflanzt Sträucher im Ort' : 'Pflanzt einen Baum im Ort'; return true
    },
    beautify(p, v) { const c = v.crisis; if (c && (v.foodDays || 0) > .9) v.crisis = 0; const r = beautify.call(this, p, v); if (c) v.crisis = c; return r },
    villageTick(v, dt) {
      villageTick.call(this, v, dt); if (v.dead || this.night || v.age < 1 || (v.gzT = (v.gzT ?? 4) - dt) > 0) return; const n = this.ofN(v), d = this.R('deko'); v.gzT = 16 / clamp(n / 20, .5, 5) / Math.max(.3, d); if (!d || v.crisis && (v.foodDays || 0) < .9 || (v.gz || 0) >= this.gruenSoll(v) || this.season > 2.9) return;
      const L = this.of(v); for (let i = 0; i < 24 && L.length; i++) { const p = this.pick(L); if (p.me || p.army || p.fix || p.inside || p.carry || p.cart || p.car || p.mount || p.szn || p.age < 14 || p.ill > 0 || p.hunger > 62 || p.thirst > 64 || p.bz > this.t || !FREI.test(p.why || '') || dist(p, v) > this.townR(v) + 30) continue; this.abort(p); this.pflanzen(p, v); break }
    }
  })
}
