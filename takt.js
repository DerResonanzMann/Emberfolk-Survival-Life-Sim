// Takt des Spiels: Bei Tempo 1x soll in jeder Minute sichtbar etwas geschehen. Arbeit bringt mehr ein, kleine Orte wachsen zügig,
// Lager und Brunnen wachsen mit der Zahl der Menschen, und niemand muss sich an einem einzigen Lagertor drängen
import { BD } from './data.js';
import { DAY } from './time.js';
import { clamp, dist } from './world.js';
const MEHR = { holz: 2, stein: 2.6, kohle: 1.6, essen: 1.6, fleisch: 1.7, leder: 1.6, wasser: 1.8, bretter: 1.7, balken: 1.7, quader: 1.7, ziegel: 1.7, glas: 1.6, eisen: 1.6 };
const STEH = new Set(['idle', 'talk', 'look', 'sit', 'dig', 'jump', 'eat', 'eatsit', 'dance', 'ring', 'sense', 'point', 'pet', 'lean', 'warm', 'read', 'juggle']);
const MUSSE = /^(Mäht|Sitzt|Erkundet|Spaziert|Macht einen Spaz|Kehrt|Fegt|Freut|Trödelt|Unterhält|Beobachtet|Schaut|Schneidet|Macht eine Pause|Streift|Hängt vor|Sucht Pilze|Schmückt|Übt|Baut etwas aus)/;
export function extendTakt(Sim) {
  const P = Sim.prototype, { add, step, cap, work, villageTick, plan, storeP, think, body, carryN, act } = P;
  Object.assign(P, {
    takt() { return this.reg?.takt ?? 1 },
    // Wer gerade etwas ablegt, zählt: Nur die Arbeit der Bewohner bringt mehr ein, nicht Rückgaben oder der Spieler
    step(p, dt) { const w = this.wer_; this.wer_ = p; const r = step.call(this, p, dt); this.wer_ = w; return r },
    add(v, k, n, r) { const p = this.wer_; if (n > 0 && r !== 'r' && p && !p.me && p.carry?.k === k && !p.carry.site && MEHR[k]) n *= 1 + (MEHR[k] - 1) * this.takt() * (1 + clamp(1 - this.ofN(v) / 60) * 1.2); return add.call(this, v, k, n, r) },
    // Jeder Haushalt lagert selbst etwas ein
    cap(v) { return cap.call(this, v) + Math.round(this.ofN(v) * 5) },
    work(p, j) { const x = work.call(this, p, j); if (j !== 'bauen') return x; const v = this.V(p), n = v ? this.ofN(v) : 9; return x * (1 + this.takt() * (n < 14 ? 2.6 : n < 40 ? 1.6 : 1)) },
    carryN(p, k) { return carryN.call(this, p, k) + (p.me ? 0 : k === 'stein' || k === 'holz' ? 3 : 1) },
    lagerListe(v) { if (v.lgT !== this.t) { v.lgT = this.t; v.lgL = v.b.filter(b => b.done && BD[b.k].store && !(b.fire > 0)) } return v.lgL },
    // Mehrere Lager teilen sich den Andrang
    storeP(v) {
      const L = this.lagerListe(v), p = this.wer_, n = this.ofN(v); if (!L.length || L.length < 2 && n < 26) return storeP.call(this, v); const s = L.length < 2 ? L[0] : p && this.r() < .7 ? L.reduce((a, b) => dist(a, p) < dist(b, p) ? a : b) : L[this.r() * L.length | 0], D = BD[s.k], W = this.w, T = Math.min(5, 1 + n / 70);
      // Rund ums Lager stehen statt in einem Pulk auf der Straße
      for (let i = 0; i < 14; i++) { const e = this.r() * 3 | 0, o = this.rnd(.7, .9 + T), q = e === 0 ? this.local(s, this.rnd(-D.w / 2, D.w / 2), D.d / 2 + o) : this.local(s, (e === 1 ? 1 : -1) * (D.w / 2 + o), this.rnd(-D.d / 2, D.d / 2 + 1)); if (W.walk(q.x, q.z) && !this.aufWeg(q.x, q.z)) return q } return storeP.call(this, v)
    },
    aufWeg(x, z) { const W = this.w, i = W.idx(x, z); return W.ln[i] > 0 || W.rd[i] > .35 },
    // Wer verweilt, geht dafür einen Schritt von der Straße
    act(p, anim, dur, o = {}) {
      if (dur > 1.8 && !o.imp && !p.me && !p.army && STEH.has(anim)) { const g = p.q[p.q.length - 1]; if (g && g.k === 'go' && !g.nd && !g.run && this.aufWeg(g.x, g.z)) { const a0 = (p.id * 2.4) % 6.283; f: for (let r = 1; r < 3.6; r += .8) for (let i = 0; i < 6; i++) { const a = a0 + i * 1.047, x = g.x + Math.cos(a) * r, z = g.z + Math.sin(a) * r; if (!this.aufWeg(x, z) && this.w.walk(x, z)) { g.x = x; g.z = z; break f } } } } return act.call(this, p, anim, dur, o)
    },
    plan(v) {
      plan.call(this, v); if (v.plant === 0 || this.t < (v.tkT || 0)) return; v.tkT = this.t + DAY * .12; const n = this.ofN(v), offen = v.b.filter(b => !b.done && !BD[b.k].deco).length; if (offen > 2 + n / 9) return; const c = k => this.count(v, k, true);
      const k = v.age < 1 ? n > 4 && !c('lager0') && 'lager0' : c('brunnen') < 1 + n / 55 ? 'brunnen' : c('lager1') < 1 + n / 80 ? 'lager1' : v.crisis && c('feld') < Math.min(16, n / 7) ? 'feld' : null; if (!k || BD[k].age > v.age) return; const s = this.site(v, k); if (!s) return; const b = this.place(v, k, s.x, s.z, s.rot); b.prio = k === 'lager0' ? 7 : 4; if (s.e) { b.e = s.e; this.edgeRoad(v, ...s.e) }
    },
    // Ruht eine Baustelle, packen in kleinen Orten alle mit an, statt nur zuzusehen
    think(p) {
      if (!(p.cool > 0) && !p.me && !p.army && !p.fix && p.state === 'live' && p.age >= 15 && p.age < 66 && !p.inside && !p.carry && !p.cart && !p.car && !p.mount && !this.night && !(p.ill > 0) && p.hunger < 58 && p.thirst < 60 && p.rest > 26 && p.fun > (p.bz > this.t ? 4 : 18) && (p.bz > this.t || this.t > (p.hbT || 0)) && this.takt()) {
        const v = this.V(p), n = v ? this.ofN(v) : 0; if (v && !v.dead && !v.crisis && v.store.essen + v.store.fleisch > n * 2.5 && this.hour < this.sun.set - 1.2 && !this.wars.some(w => w.a === v.id || w.b === v.id)) { p.hbT = this.t + DAY * (n < 12 ? .02 : n < 40 ? .06 : .22) * (1.3 - p.tr.fleiss * .6); if (v.b.some(b => !b.done && !BD[b.k].deco && b.k !== 'mast') && (p.bz > this.t || this.r() < .75) && this.construct(p, v)) { if (!(p.bz > this.t)) p.bz = this.t + 45; return true } }
      }
      return think.call(this, p)
    },
    // Wird irgendwo gebaut, ruft der Ort die Leute zusammen, die gerade nur ihre Zeit vertreiben
    anpacken(v) {
      if (v.crisis || v.store.essen + v.store.fleisch < this.ofN(v) * 3 || this.night || this.hour < this.sun.rise + .4 || this.hour > this.sun.set - 1.4) return; const S = v.b.filter(b => !b.done && !BD[b.k].deco && b.k !== 'mast'); if (!S.length) return; const n = this.ofN(v), L = this.of(v), da = L.filter(p => p.bz > this.t).length; let f = Math.min(6, Math.ceil(n * .4), 3 + S.length * 2) - da; if (f <= 0) return; let rief = 0;
      for (const p of L) { if (f <= 0) break; if (p.me || p.army || p.fix || p.inside || p.carry || p.cart || p.car || p.mount || p.szn || p.age < 15 || p.age > 65 || p.ill > 0 || p.hunger > 62 || p.thirst > 64 || p.rest < 24 || p.bz > this.t || !MUSSE.test(p.why || '') || dist(p, v) > 70) continue; this.abort(p); if (this.construct(p, v)) { p.bz = this.t + 70; f--; if (!rief && this.r() < .3) { rief = 1; p.say = { x: this.pick(['Kommt, wir packen alle mit an!', 'Zusammen geht es schneller!', 'Los, das Haus baut sich nicht allein!', 'Ich helfe auf der Baustelle.']), t: this.t + 3.5 } } } }
    },
    // Hunger, Durst und Langeweile kommen gemächlicher, damit der Tag zum Schaffen reicht
    body(p, dt) { const f = p.fun, h = p.hunger, t = p.thirst; const r = body.call(this, p, dt), T = this.takt(); if (T && p.state === 'live' && !p.me) { if (p.fun < f) p.fun += (f - p.fun) * .52 * T; if (p.hunger > h) p.hunger -= (p.hunger - h) * .24 * T; if (p.thirst > t) p.thirst -= (p.thirst - t) * .28 * T } return r },
    villageTick(v, dt) {
      const w = v.wissen; villageTick.call(this, v, dt); if (v.dead) return; const n = this.ofN(v), T = this.takt(), k = clamp(1 - n / 90) * T; if (T && n < 150 && (v.apT = (v.apT || 0) - dt) < 0) { v.apT = 7; this.anpacken(v) } if (v.wissen > w) v.wissen += (v.wissen - w) * 1.6 * k; if (n < 40) v.lastWander -= dt * (n < 12 ? 5 : n < 24 ? 3.4 : 1.6) * T;
      // Ein junges Lager wächst auch, wenn das nächste Zelt erst noch im Bau ist
      if (T && n > 1 && n < 14 && !this.night && v.zuzug !== 0 && this.t - v.lastWander > DAY * 2.2 && (v.free || 0) > -3 && v.store.essen + v.store.fleisch > n * 2.5 && v.b.some(b => !b.done && BD[b.k].beds) && this.alive < this.popCap) { v.lastWander = this.t; this.wanderer(v) }
    }
  });
}
