// Das Ende der Menschen: Auf Wunsch sterben alle. Danach fällt der Strom aus, Straßen brechen auf, Häuser werden zu Ruinen,
// Büsche und Bäume wachsen in den Orten und Tiere ziehen ein. sim.ende: { ph: 'sterben' | 'still', n, j Jahre ohne Menschen, m gemeldete Schritte }
import { BD } from './data.js';
import { DAY, YEAR } from './time.js';
import { SIZE, HALF, clamp, dist } from './world.js';
import { istNeu } from './haustyp.js';
// Auch Schmales wird umrankt, bis zu diesem Wert
const RANK = { laterne: .8, mast: .75, statue: .5, brunnen: .45, wachturm: .8, windrad: .7 };
const TAU = Math.PI * 2, JT = YEAR / DAY, h2 = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s) };
const weich = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, w = z - j, a = u * u * (3 - 2 * u), b = w * w * (3 - 2 * w); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b };
const flaeche = (x, z) => weich(x * .16, z * .16) * .65 + weich(x * .55 + 7, z * .55) * .35;
// Bleibt nach so vielen Jahren an dieser Stelle noch Weg übrig? 1 ganz, 0 überwachsen
const wegRest = (x, z, j) => clamp(1 - (j - .35 - flaeche(x, z) * 4.2) / 1.1, 0, 1);
const SCHRITT = [[.02, 'mond', v => `In ${v} ist es still. Niemand ist mehr da.`], [.1, 'blitz', v => `Die Lichter in ${v} sind erloschen.`], [.35, 'baum', v => `In ${v} wächst Gras durch die Wege.`], [.7, 'tier', v => `Die ersten wilden Tiere laufen durch ${v}.`], [1.5, 'baum', v => `Ranken klettern an den Häusern von ${v} hoch, junge Bäume stehen auf den Straßen.`], [2.6, 'haus', v => `In ${v} stürzen die ersten Dächer ein.`], [4.5, 'tier', v => `Rudel und Herden leben mitten in ${v}.`], [8, 'baum', v => `Wo ${v} stand, wächst ein junger Wald.`]];
export function extendEnde(Sim) {
  const P = Sim.prototype, laden = Sim.load, { tick, save, chron, trauerfall, election, trainTick, fleetTick, live, disaster, verfall } = P; Object.assign(P, {
    // Ohne Menschen verfällt jedes Haus in seinem eigenen Tempo, über vier bis zehn Jahre
    verfall(v) { if (v.dead && !this.ende) for (const b of v.b) if (b.done && BD[b.k].w > 3) b.ra = Math.min(.95, (b.ra || 0) + .0045 * (.6 + .8 * h2(b.id * .91, 2.2))); if (!v.dead) for (const b of v.b) if (b.ra > 0) b.ra = Math.max(0, b.ra - .04); if (!this.ende || !v.dead) return verfall.call(this, v); const A = v.b.map(b => [b, b.vf || 0, b.sm || 0, b.mo || 0]); verfall.call(this, v); for (const [b, a, c, d] of A) { if ((b.vf || 0) > a) b.vf = a + (b.vf - a) * .38; if ((b.sm || 0) > c) b.sm = c + (b.sm - c) * .5; if ((b.mo || 0) > d) b.mo = d + (b.mo - d) * .5 } },
    endeGeht() { return this.ende ? 'Die Menschen sind schon fort' : this.alive < 1 ? 'Hier lebt niemand mehr' : '' },
    endeStart() {
      const g = this.endeGeht(); if (g) return g; const ich = this.people.find(p => p.me && p.state === 'live') || (this.ueb && !this.ueb.frei ? this.uebP?.() : null); this.ende = { ph: 'sterben', n: this.alive, j: 0, m: 0, t0: this.t }; this.ziel = null; this.wars = []; if (this.wk) this.wk = null;
      const O = this.villages.filter(v => !v.dead); this.chron(null, 'Eine rätselhafte Krankheit geht um die Welt. Niemand kennt ein Mittel.', 'tod', O[0]); for (const p of this.people) if (p.state === 'live' && p !== ich) p.eT = this.t + 1.5 + this.r() * this.r() * 26; return O[0] || {}
    },
    // Während alle sterben, schweigen Chronik, Trauerzüge und Wahlen
    chron(v, t, i, q) { if (this.ende?.ph === 'sterben' && this.ende.zu) return; return chron.call(this, v, t, i, q) },
    trauerfall(...a) { if (!this.ende) return trauerfall.apply(this, a) }, election(...a) { if (!this.ende) return election.apply(this, a) },
    disaster(...a) { return this.ende && !this.villages.some(v => !v.dead) ? null : disaster.apply(this, a) },
    trainTick(t, dt) { if (!this.ende) return trainTick.call(this, t, dt); t.v = 0 }, fleetTick(dt) { if (!this.ende) return fleetTick.call(this, dt); if (this.air?.length) this.air = [] },
    // Der letzte Mensch wartet, solange ihn niemand steuert
    live(p, dt) { if (this.ende && p.id === this.me && !p.me && !p.v) { p.anim = 'sit'; p.at += dt; return } return live.call(this, p, dt) },
    tick(dt) {
      tick.call(this, dt); const e = this.ende; if (!e) return;
      if (e.ph === 'sterben') { e.zu = 1; let n = 0; for (const p of this.people) if (p.state === 'live' && p.eT !== undefined) { if (this.t >= p.eT) this.die(p, 'Seuche'); else n++ } if (!n) { for (const p of this.people) if (p.state === 'live' && !p.me && p.id !== this.me && !(this.ueb && !this.ueb.frei && p.id === this.ueb.p)) this.die(p, 'Seuche'); e.zu = 0; e.ph = 'still'; e.t0 = this.t; for (const v of this.villages) this.endeOrt(v); this.emit('ende', { t: 'Alle Menschen sind tot. Ab jetzt gehört die Welt der Natur.', i: 'tod' }) } return }
      e.ac = (e.ac || 0) + dt; if (e.ac > DAY / 8) { const d = e.ac / DAY; e.ac = 0; this.endeTakt(d) }
    },
    endeOrt(v) { if (!v.dead) { if (this.ofN(v) > 0) return; v.dead = true } v.tra = []; v.dark = 1; v.plant = 0; v.zuzug = 0; for (const b of v.b) { b.occ = 0; b.lit = 0; b.res = 0 } for (const a of this.animals) if (a.own === v.id) { a.own = 0; a.lead = 0; a.busy = 0; a.st = 'graze'; a.t = 1; a.H = { x: a.x, z: a.z } } },
    // Ein Stück Zeit ohne Menschen, d in Tagen
    endeTakt(d) {
      const e = this.ende, alt = e.j; e.j += d / JT; const V = this.villages.filter(v => v.dead), W = this.w, j = e.j; if (!V.length) return; const g = [...V].sort((a, b) => b.b.length - a.b.length)[0];
      while (e.m < SCHRITT.length && j >= SCHRITT[e.m][0]) { const [, i, t] = SCHRITT[e.m++]; this.chron(g, t(g.name), i, g); this.emit('ende', { t: t(g.name), i, x: g.x, z: g.z }) }
      for (const v of V) { this.endeBau(v, d, j); this.endeGruen(v, d, j) }
      if ((alt * 6 | 0) !== (j * 6 | 0) || !this.eR) this.endeWege(V, j); this.endeTiere(V, d, j)
    },
    endeBau(v, d, j) {
      const t = this.R('wuchs'); v.dark = 1; for (const b of [...v.b]) { b.lit = 0; b.occ = 0; if (b.k === 'feuer') b.aus = 1; if (!b.done) { if (j > .8 && this.r() < d * .06) this.destroy(b); continue } const z = .6 + .8 * h2(b.id * .37, 3.1); { const N = istNeu(b), max = N ? 1 : .34 + .22 * h2(b.id * .7, 9.4); if ((b.mo || 0) < max) b.mo = Math.min(max, (b.mo || 0) + d * .022 * z * t); else if (!N) b.mo = max; if (!N && j > 4.5 && BD[b.k].w > 3 && this.r() < d * .006) { this.emit('collapse', { x: b.x, z: b.z, w: BD[b.k].w * .6 }); this.destroy(b); continue } } b.sm = Math.min(1, (b.sm || 0) + d * .024 * z); if (j > .25 && (BD[b.k].w > 3 || RANK[b.k])) { const ge = RANK[b.k] || .34 + .72 * h2(b.id * .53, 5.7); if ((b.ra || 0) < ge) b.ra = Math.min(ge, (b.ra || 0) + d * .027 * (.55 + 1.1 * h2(b.id * .91, 2.2)) * t * (this.season > 2.7 ? .3 : 1.25)) }
        const D = BD[b.k]; if (D.deco && D.w < 4 && j > 1 && b.k !== 'statue' && b.k !== 'brunnen' && !D.nat && this.r() < d * .012) { this.emit('collapse', { x: b.x, z: b.z, w: 1 }); this.destroy(b) } else if (j > .05 && j < 1.2 && !D.deco && D.w > 3 && !(b.fire > 0) && this.r() < d * .0035 && this.weather.rain < .3 && !this.eSp) b.fire = .5 }
    },
    // Wege und kahler Boden wachsen von einzelnen Stellen aus zu
    endeWege(V, j) {
      const W = this.w; if (!this.eR || this.eR.w !== W) this.eR = { w: W, rd: W.rd.slice() }; const E = this.eR; for (const v of V) { const R = Math.min(150, this.townR(v) + 26), a = Math.max(1, Math.floor(v.x - R + HALF)), b = Math.min(SIZE - 2, v.x + R + HALF), c = Math.max(1, Math.floor(v.z - R + HALF)), f = Math.min(SIZE - 2, v.z + R + HALF); for (let q = c; q <= f; q++) for (let i = a; i <= b; i++) { const k = q * SIZE + i; if (W.block[k] && !(E.rd[k] > 0)) continue; const x = i - HALF + .5, z = q - HALF + .5, r = wegRest(x, z, j); if (E.rd[k] > 0) W.rd[k] = E.rd[k] * r; if (W.wear[k] > 0) W.wear[k] = Math.min(W.wear[k], r * 1.6); const s = 1 - r, m = clamp((.25 + j * .5) * (.5 + .9 * weich(x * .09, z * .09)), 0, 1) * 250; if (s > 0 && W.gl[k] < m * s) W.gl[k] = m * s } W.fleck(v.x, v.z, R) } this.emit('build', {})
    },
    endeGruen(v, d, j) {
      const W = this.w, t = this.R('wuchs'), R = this.townR(v) + 8, A = R * R * Math.PI, B = Math.min(260, A * .02) * clamp((j - .2) / 2.4, 0, 1), T = Math.min(340, A * .021) * clamp((j - .6) / 7, 0, 1); let nb = Math.min(40, B - (v.eb || 0)), nt = Math.min(40, T - (v.et || 0));
      const platz = (a, baum) => { for (let i = 0; i < 12; i++) { let w = this.rnd(TAU), r = R * Math.sqrt(this.r()), x = v.x + Math.cos(w) * r, z = v.z + Math.sin(w) * r; if (!baum && v.b.length && this.r() < .6) { const b = this.pick(v.b), D = BD[b.k]; if (D.w > 3 && b.done) { const s = this.r() < .5, q = this.local(b, s ? this.rnd(-.5, .5) * D.w : (this.r() < .5 ? -1 : 1) * (D.w / 2 + this.rnd(.5, 1.3)), s ? (this.r() < .5 ? -1 : 1) * (D.d / 2 + this.rnd(.5, 1.3)) : this.rnd(-.5, .5) * D.d); x = q.x; z = q.z } } const k = W.idx(x, z); if (W.h(x, z) < .5 || W.dk[k] || W.rd[k] > .3) continue; let ru = 0; if (W.block[k]) { const b = v.b.find(b => dist(b, { x, z }) < BD[b.k].w * .5); if (!b || !(b.vf > .92)) continue; ru = 1 } if (W.around(x, z, a, o => o.st < 3 && Math.hypot(o.x - x, o.z - z) < a)) continue; if (!ru && v.b.some(b => b.done && Math.abs(b.x - x) < 9 && Math.abs(b.z - z) < 9 && dist(b, { x, z }) < Math.min(BD[b.k].w, BD[b.k].d) * .5 + (baum ? 1.3 : .5) && !(b.vf > .92))) continue; return { x, z } } return null };
      for (; nb > 0; nb--) { v.eb = (v.eb || 0) + 1; const p = platz(1, 0); if (p) { W.bushes.push({ id: W.bushes.length, x: p.x, z: p.z, s: .6 + this.r() * .7, rot: this.r() * 6, n: 2, max: 6 }); this.emit('newbush', p) } }
      for (; nt > 0; nt--) { v.et = (v.et || 0) + 1; const p = platz(2.1, 1); if (p) { const m = this.nearest(W.trees, p, o => o.st === 0 && o.g > .8, 60), o = W.mkTree(p.x, p.z, this.r() < .45 && m ? m.sp : this.pick(['birch', 'birch', 'maple', 'oak']), .6 + this.r() * .55, .04); this.emit('newtree', { t: o }) } }
    },
    endeTiere(V, d, j) {
      const L = this.animals.filter(a => a.st !== 'dead' && !a.own); for (const v of V) {
        const R = this.townR(v) * .8, drin = L.filter(a => dist(a.H || a, v) < R + 8), z = Math.round(clamp((j - .3) / 4, 0, 1) * clamp(R * .45, 6, 26)); if (drin.length >= z || this.r() > d * 5) { for (const a of drin) if (this.r() < d * .5) this.endeHeim(a, v, R); continue }
        const da = {}; for (const a of drin) da[a.k] = (da[a.k] || 0) + 1; const K = [['rabbit', 0, 4], ['fox', .4, 2], ['deer', .6, 7], ['boar', 1, 5], ['sheep', 1, 3], ['horse', 1.6, 3], ['wolf', 2.4, 3]].filter(([k, a, n]) => j >= a && (da[k] || 0) < n); if (!K.length) continue; const k = this.pick(K)[0], nah = L.filter(a => a.k === k && !drin.includes(a) && dist(a, v) < R + 130).slice(0, 3);
        if (nah.length) for (const a of nah) this.endeHeim(a, v, R); else { const w = this.rnd(TAU), n = this.animals.length, q = { x: v.x + Math.cos(w) * (R + 30), z: v.z + Math.sin(w) * (R + 30) }; if (Math.abs(q.x) > HALF - 20 || Math.abs(q.z) > HALF - 20 || !this.w.walk(q.x, q.z) || n > 260) continue; this.herd(k, k === 'fox' ? 1 : 2 + (this.r() * 2 | 0), q); for (const a of this.animals.slice(n)) this.endeHeim(a, v, R) }
      }
    },
    // Neues Revier mitten im Ort
    endeHeim(a, v, R) { for (let i = 0; i < 14; i++) { const w = this.rnd(TAU), r = R * Math.sqrt(this.r()), x = v.x + Math.cos(w) * r, z = v.z + Math.sin(w) * r; if (!this.w.walk(x, z) || this.w.h(x, z) < .3 || !this.w.same(a.x, a.z, x, z)) continue; a.H = { x, z }; if (this.eSp) { a.x = x; a.z = z; a.sx = undefined; a.st = 'graze' } return } },
    // Zeitsprung: ganze Jahre auf einmal, Tageszeit und Jahreszeit bleiben
    endeSprung(J) {
      const e = this.ende; if (!e || e.ph !== 'still') return 'Noch leben Menschen'; this.eSp = 1; const n = Math.round(J * JT * 2), ev = this.ev.length; for (let i = 0; i < n; i++) { this.t += DAY / 2; for (const v of this.villages) if (v.dead) this.verfall(v); this.endeTakt(.5) } this.eSp = 0; const d = n / 2; for (const t of this.w.trees) if (t.st === 0 && t.g < 1) { t.g = Math.min(1, t.g + d * .055 * this.R('wuchs')); this.emit('grow', { t }) } this.endeWege(this.villages.filter(v => v.dead), e.j); this.niT = -1; for (const p of this.people) if (p.state === 'dead') p.state = 'gone'; const V = this.villages.filter(v => v.dead); this.endeTiere(V, 1, e.j); return ''
    },
    endeStand() { const e = this.ende; if (!e || e.ph !== 'still') return null; let n = 0, vf = 0, mo = 0, ti = 0; const V = this.villages.filter(v => v.dead); for (const v of V) for (const b of v.b) if (b.done && !BD[b.k].deco && BD[b.k].w > 3) { n++; vf += b.vf ?? b.sm ?? 0; mo += b.mo || 0 } for (const a of this.animals) if (a.st !== 'dead' && V.some(v => dist(a, v) < this.townR(v) + 6)) ti++; const m = Math.floor(e.j * 12 + .001); return { jahr: m / 12 | 0, monat: m % 12, verfall: n ? vf / n : 0, gruen: n ? mo / n : 0, tiere: ti } },
    save() { const d = save.call(this); if (this.ende) d.ende = { ...this.ende, ac: 0 }; return d }
  });
  Sim.load = d => { const s = laden.call(Sim, d); if (d.ende) { s.ende = d.ende; if (s.ende.ph === 'still') s.endeWege(s.villages.filter(v => v.dead), s.ende.j) } return s }
}
