// Überleben: allein in der Wildnis. Hunger, Durst, Wärme und Kraft der eigenen Figur, Rucksack, Werkzeug, Feuer, Wölfe, Gerettete und eine Kette von Aufgaben.
// Der Stand liegt in sim.ueb und wird mitgespeichert. Aus dem Lager wird mit den Geretteten ein ganz normales Dorf
import { BD } from './data.js';
import { DAY } from './time.js';
import { clamp, dist } from './world.js';
import { Tier } from './form.js';
export const DINGE = { holz: 'Holz', stein: 'Stein', faser: 'Fasern', beeren: 'Beeren', roh: 'Rohes Fleisch', fisch: 'Fisch', braten: 'Gebratenes', fell: 'Fell', kohle: 'Kohle' };
export const NAHR = { beeren: [9, 5, 0], braten: [38, -4, 4], roh: [14, 0, -9], fisch: [11, 0, -3] };
// Schlüssel: Name, Kosten, wofür. b: wird vor der Figur aufgestellt, art: Reiter im Fenster
export const REZEPTE = {
  axt: ['Steinaxt', { holz: 2, stein: 2, faser: 1 }, 'Damit fällst du Bäume', 'ax'], speer: ['Speer', { holz: 3, stein: 1, faser: 1 }, 'Zum Jagen und gegen Wölfe', 'schwert'], hacke: ['Steinhacke', { holz: 2, stein: 3, faser: 1 }, 'Bricht viel mehr Stein aus dem Fels', 'ax'],
  fackel: ['Fackel', { holz: 1, faser: 1 }, 'Licht, etwas Wärme, und Wölfe halten Abstand. Brennt zwei Minuten', 'stern'], angel: ['Angel', { holz: 2, faser: 2 }, 'Fisch vom Ufer', 'hand'], verband: ['Verband', { faser: 4 }, 'Heilt 40 Gesundheit', 'herz'],
  schlauch: ['Wasserschlauch', { fell: 2, faser: 1 }, 'Vier Schlucke für unterwegs', 'eimer'], kleid: ['Fellkleidung', { fell: 4, faser: 3 }, 'Hält auch im Winter warm', 'weich'], ruck: ['Großer Rucksack', { fell: 3, faser: 4 }, 'Doppelt so viel Platz', 'korb'],
  feuer: ['Lagerfeuer', { holz: 3, stein: 3 }, 'Wärme, Braten und Schutz. Hier entsteht dein Lager', 'stern', 1], zelt: ['Zelt', { holz: 8, faser: 4 }, 'Zum Schlafen, Platz für drei', 'bett', 1], lager0: ['Offenes Lager', { holz: 12 }, 'Vorräte für alle im Lager', 'korb', 1],
  huette: ['Blockhütte', { holz: 21, stein: 6 }, 'Warm und fest, vier Betten', 'tuer', 1], brunnen: ['Brunnen', { holz: 4, stein: 12 }, 'Wasser mitten im Lager', 'eimer', 1], jagd: ['Jagdhütte', { holz: 15, stein: 3 }, 'Deine Leute gehen auf die Jagd', 'ziel', 1], feld: ['Feld', { holz: 4, faser: 4 }, 'Getreide für den Winter', 'baum', 1]
};
const EINMAL = new Set(['axt', 'speer', 'hacke', 'angel', 'schlauch', 'kleid', 'ruck']), AB1 = new Set(['huette', 'brunnen', 'jagd', 'feld']);
const n_ = (S, k) => { const v = S.uebDorf(); return v ? v.b.filter(b => b.k === k && b.done).length : 0 };
// Aufgaben der Reihe nach: Titel, Hinweis, erfüllt?, Fortschritt [ist, soll], Belohnung, Wegweiser
export const AUFGABEN = [
  ['Sammle 5 Holz und 3 Steine', 'Stöcke liegen unter Bäumen, Steine am Fels', (S, p, u) => u.g.holz >= 5 && u.g.stein >= 3, (S, p, u) => [Math.min(5, u.g.holz || 0) + Math.min(3, u.g.stein || 0), 8], { faser: 3 }, (S, p, u) => (u.g.holz || 0) < 5 ? 'baum' : 'fels'],
  ['Baue eine Steinaxt', 'Tippe auf den Rucksack und dann auf Herstellen', (S, p, u) => u.w.axt, null, { holz: 2 }],
  ['Entzünde ein Lagerfeuer', 'Bau es an einem flachen Platz am Wasser. Hier entsteht dein Lager', S => !!S.uebDorf(), null, { beeren: 6 }],
  ['Trink am Ufer und iss etwas', 'Durst kommt schneller als Hunger', (S, p, u) => u.g.trink && u.g.ess, (S, p, u) => [(u.g.trink ? 1 : 0) + (u.g.ess ? 1 : 0), 2], { faser: 3 }, (S, p, u) => u.g.trink ? 'beeren' : 'wasser'],
  ['Baue ein Zelt', '8 Holz und 4 Fasern. Fasern stecken in Büschen', S => n_(S, 'zelt') >= 1, null, { holz: 4 }],
  ['Schlafe bis zum Morgen', 'Geh abends ins Zelt. Ein brennendes Feuer hält Wölfe fern', (S, p, u) => u.g.schlaf >= 1, null, { stein: 3, faser: 2 }],
  ['Baue einen Speer', 'Bald kommen die ersten Wölfe', (S, p, u) => u.w.speer, null, { faser: 4 }],
  ['Erlege ein Tier', 'Rehe und Hasen fliehen, Wildschweine wehren sich', (S, p, u) => u.g.jagd >= 1, null, { faser: 3 }, () => 'wild'],
  ['Brate Fleisch am Feuer', 'Rohes Fleisch macht kaum satt und schadet dir', (S, p, u) => u.g.brat >= 1, null, { holz: 4 }, () => 'feuer'],
  ['Näh dir Fellkleidung', '4 Felle und 3 Fasern', (S, p, u) => u.w.kleid, (S, p, u) => [Math.min(4, u.i.fell || 0), 4], { braten: 3 }, () => 'wild'],
  ['Baue ein offenes Lager', 'Dort liegen die Vorräte für alle, die noch kommen', S => n_(S, 'lager0') + n_(S, 'lager1') >= 1, null, { braten: 2 }],
  ['Rette den Fremden', 'Jemand ruft im Wald um Hilfe. Folge der Marke', (S, p, u) => u.g.rett >= 1, null, { fell: 2 }, () => 'rettung'],
  ['Zwei Zelte oder Hütten mehr', 'Jeder braucht ein Bett', S => n_(S, 'zelt') + n_(S, 'huette') >= 3, S => [Math.min(3, n_(S, 'zelt') + n_(S, 'huette')), 3], { fell: 2, faser: 5 }],
  ['Fünf Menschen im Lager', 'Ein Lager mit Essen und freien Betten zieht andere an', (S, p, u) => S.uebLeute() >= 5, S => [S.uebLeute(), 5], { stein: 10 }, (S, p, u) => u.not ? 'rettung' : null],
  ['Lege 60 Essen ins Lager', 'Im Winter wächst nichts mehr', S => { const v = S.uebDorf(); return v && v.store.essen + v.store.fleisch >= 60 }, S => { const v = S.uebDorf(); return [v ? Math.min(60, v.store.essen + v.store.fleisch | 0) : 0, 60] }, { fell: 3 }],
  ['Erreiche die Holzzeit', 'Holz und Wissen im Lager bringen euch weiter', S => S.uebDorf()?.age >= 1, S => { const v = S.uebDorf(); return [v ? Math.min(24, v.wissen | 0) : 0, 24] }, { stein: 10 }],
  ['Baue eine Blockhütte', 'Fest, warm und mit vier Betten', S => n_(S, 'huette') >= 1, null, { fell: 3 }],
  ['Überstehe einen Winter', 'Holz für das Feuer, Fleisch im Lager und Fellkleidung', (S, p, u) => u.g.winter >= 1, null, { braten: 8 }],
  ['Zwanzig Menschen', 'Aus deinem Feuer ist ein Dorf geworden', S => S.uebLeute() >= 20, S => [S.uebLeute(), 20], {}]
];
export function extendUeberleben(Sim) {
  const P = Sim.prototype, { start, tick, body, die, wolf, bite, zielStand, setZiel } = P; Object.assign(P, {
    start(mode, c) {
      if (mode !== 'ueberleben') return start.call(this, mode, c); const W = this.w, o = c?.ort && W.walk(c.ort.x, c.ort.z) ? c.ort : this.goodSpot(60) || { x: 0, z: 0 }; this.home = { x: o.x, z: o.z }; let q = o; for (let i = 0; i < 80; i++) { const a = i * 2.4, r = i * .35, x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r; if (W.walk(x, z) && W.h(x, z) > .5) { q = { x, z }; break } }
      const p = this.mkPerson({ v: null, x: q.x, z: q.z, age: 24, sex: c?.sex || 'm' }); p.own = 1; p.hunger = 30; p.thirst = 40; p.rest = 85; p.warm = 80; p.cloth = 0; this.me = p.id; this.ueb = { p: p.id, hart: c?.hart ?? 1, i: { beeren: 3 }, w: {}, g: {}, a: 0, tag: 0, t0: this.t, d0: this.day, tode: 0, best: 0 };
      // Der Anfang soll machbar sein: Fels, Beeren und Wild in erreichbarer Nähe
      for (let i = 0, n = 0; i < 90 && n < 5; i++) { const a = this.rnd(6.283), r = this.rnd(9, 26), x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r; if (!W.walk(x, z) || W.h(x, z) < .7) continue; W.bushes.push({ id: W.bushes.length, x, z, s: this.rnd(.8, 1.1), rot: this.rnd(6), n: 5, max: 6 }); n++ } if (!W.rocks.some(r => r.k !== 'coal' && dist(r, q) < 34)) { const r = W.rocks.filter(r => r.k !== 'coal' && r.n > 0).sort((a, b) => dist(a, q) - dist(b, q)).slice(0, 2); for (const s of r) for (let i = 0; i < 40; i++) { const a = this.rnd(6.283), R = this.rnd(12, 26), x = q.x + Math.cos(a) * R, z = q.z + Math.sin(a) * R; if (W.walk(x, z) && W.h(x, z) > .8 && !W.around(x, z, 3, t => t.st < 3 && Math.hypot(t.x - x, t.z - z) < 3)) { W.rocks.push({ ...s, id: W.rocks.length, x, z, n: 30, bad: 0, res: 0 }); break } } }
      for (let i = 0; i < 2; i++) { const a = this.rnd(6.283); this.herd(i ? 'rabbit' : 'deer', 3, { x: q.x + Math.cos(a) * 42, z: q.z + Math.sin(a) * 42 }) }
      this.chron(null, `${p.name} erwacht allein in der Wildnis.`, 'mensch', p)
    },
    uebP() { return this.ueb && this.byId.get(this.ueb.p) },
    uebDorf() { const u = this.ueb; if (!u?.v) return null; const v = this.villages.find(q => q.id === u.v); return v && !v.dead ? v : null },
    uebLeute() { const v = this.uebDorf(); return v ? this.ofN(v) : 1 },
    uebPlatz() { return this.ueb.w.ruck ? 80 : 40 }, uebVoll() { let n = 0; for (const k in this.ueb.i) n += this.ueb.i[k]; return n },
    uebAuf(k, n, still) { const u = this.ueb, m = Math.max(0, Math.min(n, this.uebPlatz() - this.uebVoll())); u.i[k] = (u.i[k] || 0) + m; u.g[k] = (u.g[k] || 0) + m; if (!still) this.emit('uebplus', { r: k, n: m, voll: m < n }); return m },
    uebHat(c) { for (const k in c) if ((this.ueb.i[k] || 0) < c[k]) return false; return true },
    uebWeg(c) { for (const k in c) this.ueb.i[k] = Math.max(0, (this.ueb.i[k] || 0) - c[k]) },
    // Brennt in der Nähe ein Feuer?
    feuerNah(p, R) { const v = this.uebDorf(); if (!v) return null; let b = null, bd = R; for (const f of v.b) if (f.k === 'feuer' && !f.aus) { const d = dist(f, p); if (d < bd) { bd = d; b = f } } return b },
    // Was fehlt noch für dieses Rezept? '' heißt: geht
    uebGeht(k) { const u = this.ueb, R = REZEPTE[k], v = this.uebDorf(); if (EINMAL.has(k) && u.w[k]) return 'Hast du schon'; if (R[4] && k !== 'feuer' && !v) return 'Erst ein Lagerfeuer'; if (AB1.has(k) && v.age < 1) return 'Ab der Holzzeit'; if (!this.uebHat(R[1])) return 'Material fehlt'; return '' },
    herstellen(k) {
      const u = this.ueb, p = this.uebP(), R = REZEPTE[k], nein = this.uebGeht(k); if (nein) return nein; if (R[4]) return this.uebBauen(k); this.abort(p); this.act(p, 'knead', 2.6, { every: .8, on2: () => this.emit('rustle', p), end: () => { if (!this.uebHat(R[1])) return; this.uebWeg(R[1]); if (EINMAL.has(k)) u.w[k] = 1; else u.i[k] = (u.i[k] || 0) + 1; if (k === 'schlauch') u.schluck = 0; if (k === 'kleid') { p.cloth = Math.max(1, p.cloth); this.emit('dress', { p }) } this.emit('uebfertig', { r: k }) } }); p.why = `Du stellst her: ${R[0]}`; return ''
    },
    // Stelle vor der Figur suchen, dann sichtbar aufbauen
    uebBauen(k) {
      const u = this.ueb, p = this.uebP(), R = REZEPTE[k], D = BD[k], v = this.uebDorf(); if (v && dist(p, v) > 75) return 'Zu weit weg vom Lager'; let s = null; for (let i = 0; i < 90 && !s; i++) { const a = p.rot + (i % 2 ? 1 : -1) * (i >> 1) * .16, r = Math.max(D.w, D.d) / 2 + 1.2 + (i / 30 | 0) * 1.6, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, rot = Math.atan2(p.x - x, p.z - z); if (this.w.h(x, z) < .8 || this.uneben(x, z, Math.hypot(D.w, D.d) / 2) > 1.7 || !this.fits(x, z, k, rot, .35)) continue; if (this.w.around(x, z, Math.hypot(D.w, D.d) / 2 + .6, t => t.st < 3 && t.g > .4 && Math.hypot(t.x - x, t.z - z) < Math.hypot(D.w, D.d) / 2 + .6)) continue; s = { x, z, rot } } if (!s) return 'Hier ist kein Platz. Such eine flache, freie Stelle';
      if (k === 'feuer') { this.abort(p); this.act(p, 'crouch', 4, { face: s, every: 1.1, on2: () => this.emit('hammer', s), end: () => { if (!this.uebHat(R[1])) return; this.uebWeg(R[1]); let V = v, b; if (!V) { V = this.mkVillage(s.x, s.z); u.v = V.id; p.v = V.id; V.king = p.id; V.elect = this.t + DAY * 60; V.kq = 'gut'; V.plant = 0; V.zuzug = 0; V.store.essen = 0; V.store.holz = 0; V.store.stein = 0; V.store.wasser = 4; b = V.b.find(q => q.k === 'feuer'); this.chron(V, `${p.name} entzündet das erste Feuer. Hier entsteht ${V.name}.`, 'feuer', V) } else b = this.place(V, 'feuer', s.x, s.z, 0, true); if (b) { b.brenn = 240; b.aus = 0 } this.emit('uebfertig', { r: k }) } }); p.why = 'Du machst Feuer'; return '' }
      this.uebWeg(R[1]); const b = this.place(v, k, s.x, s.z, s.rot); for (const r in b.cost) b.got[r] = b.cost[r]; b.prio = 9; b.dug = 1; b.ueb = 1; for (const i of b.clear) { const t = this.w.trees[i]; t.st = 4; this.emit('tree', { t }) } b.clear = []; this.uebWeiter(b); return ''
    },
    uneben(x, z, R) { let lo = 1e9, hi = -1e9; for (let i = 0; i < 8; i++) { const h = this.w.h(x + Math.cos(i * .785) * R, z + Math.sin(i * .785) * R); lo = Math.min(lo, h); hi = Math.max(hi, h) } return hi - lo },
    uebWeiter(b) { const p = this.uebP(), v = this.uebDorf(), T = b.k === 'zelt' ? 9 : b.k === 'lager0' ? 11 : 16; this.abort(p); const d = this.door(b, 1.1); if (dist(d, p) > 1.6) this.go(p, d.x, d.z, 0, .5); this.act(p, 'hammer', T * (1 - b.prog) + .2, { tool: 'hammer', face: b, every: .7, on2: () => { this.emit('hammer', d); this.emit('part', { b, r: 'holz' }) }, tick: dt => { b.prog = Math.min(.995, b.prog + dt / T) }, end: () => { if (b.done) return; this.finish(b, v, p); this.emit('uebfertig', { r: b.k }) } }); p.why = `Du baust: ${BD[b.k].n}` },
    essenU(k) { const p = this.uebP(), u = this.ueb, N = NAHR[k]; if (!N || !(u.i[k] > 0)) return; this.abort(p); this.act(p, 'eat', 1.6, { end: () => { if (!(u.i[k] > 0)) return; u.i[k]--; p.hunger = Math.max(0, p.hunger - N[0]); p.thirst = clamp(p.thirst - N[1], 0, 100); p.hp = clamp(p.hp + N[2], 5, 100); u.g.ess = (u.g.ess || 0) + 1; this.emit('uebfertig', { r: 'ess' }) } }) },
    // Schaden einer Handwaffe, Beute eines Tieres
    hieb(p) { const u = this.ueb; return !u || u.p !== p.id ? 0 : u.w.speer ? 40 : u.w.axt ? 26 : 13 },
    beute(p, a) { const u = this.ueb; if (!u || u.p !== p.id) return false; const M = { deer: [6, 2], boar: [7, 2], sheep: [5, 2], rabbit: [2, 1], wolf: [3, 2], cow: [10, 3], fox: [1, 1] }[a.k] || [2, 1]; this.uebAuf('roh', M[0]); this.uebAuf('fell', M[1]); u.g.jagd = (u.g.jagd || 0) + 1; if (a.k === 'wolf') u.g.wolf = (u.g.wolf || 0) + 1; return true },
    // ---------- Körper der eigenen Figur
    body(p, dt) {
      const u = this.ueb; if (!u || p.id !== u.p) return body.call(this, p, dt); if (u.tot) { p.at += dt; return } const h = p.hunger, t = p.thirst, r = p.rest, w = p.warm, hp = p.hp, d = dt / DAY, H = .55 + u.hart * .3, slp = p.anim === 'sleep'; p.hp = 100; body.call(this, p, dt); if (p.state !== 'live') return; if (!p.me) { p.hunger = Math.min(h, 60); p.thirst = Math.min(t, 60); p.rest = Math.max(r, 40); p.warm = Math.max(w, 60); p.hp = Math.max(hp, 40); return } const verl = p.hp < 99 ? 100 - p.hp : 0; p.hp = hp - (p.ill > 0 ? verl : 0);
      p.hunger = clamp(h + (p.hunger - h) * H, 0, 100); p.thirst = clamp(t + (p.thirst - t) * H, 0, 100); p.rest = clamp(r + (slp ? d * 330 : (p.rest - r) * .8 - (p.anim === 'run' && p.mv > 3 && !p.mount ? dt * .28 : 0)), 0, 100); const b = p.inside && this.byId.get(p.inside), f = this.feuerNah(p, 5.5), W = this.weather, env = this.temp() + (u.w.kleid ? 13 : 3) + (f ? 17 : 0) + (b ? BD[b.k].age ? 18 : 10 : 0) + (u.fk > this.t ? 4 : 0) - (W.rain > .3 && !b ? u.w.kleid ? 3 : 7 : 0) - (p.schw ? 14 : 0); u.env = env; p.warm = clamp(w + (env < 7 ? (env - 7) * 10 * d * H : 230 * d * (f ? 1.6 : 1)), 0, 100);
      let L = 0; if (p.hunger >= 100) L += .34; if (p.thirst >= 100) L += .55; if (p.warm <= 0) L += .7; else if (p.warm < 18) L += .12; if (p.rest <= 0) L += .15; if (L) { p.hp -= L * dt * H; p.cause = p.warm < 18 ? 'Kälte' : p.thirst >= 100 ? 'Durst' : p.hunger >= 100 ? 'Hunger' : 'Erschöpfung' } else if (p.hunger < 72 && p.thirst < 75 && p.warm > 28) p.hp = Math.min(100, p.hp + dt * (slp || f ? .5 : .24)); if (p.hp <= 0) this.die(p, p.cause || 'Verletzungen')
    },
    die(p, why) {
      const u = this.ueb; if (!u || p.id !== u.p) return die.call(this, p, why); if (u.tot) return; u.tot = 1; p.hp = 1; this.abort(p); this.act(p, 'fall', 9999, { imp: 1 }); const v = this.uebDorf(), L = v ? this.of(v).filter(q => q !== p && q.age >= 15 && q.state === 'live').sort((a, b) => (b.rel[p.id] || 0) - (a.rel[p.id] || 0)).slice(0, 3) : []; this.emit('uebtod', { why, L: L.map(q => q.id), tag: u.tag + 1 })
    },
    // Nach der Niederlage: wieder aufstehen (halber Rucksack weg) oder als jemand anderes weitermachen
    uebAufstehen(id) {
      const u = this.ueb, p = this.uebP(), v = this.uebDorf(); u.tot = 0; u.tode++; u.d0 = this.day; u.tag = 0; for (const a of this.animals) if (a.uw) a.rm = 1; if (id) { const q = this.byId.get(id); if (!q || q.state !== 'live') return p; p.me = 0; u.p = q.id; this.me = q.id; die.call(this, p, p.cause || 'Verletzungen'); v.king = q.id; this.abort(q); if (q.inside) this.leave(q); q.hunger = Math.min(q.hunger, 50); q.thirst = Math.min(q.thirst, 50); q.warm = 70; q.rest = Math.max(50, q.rest); q.hp = Math.max(70, q.hp); return q }
      for (const k in u.i) u.i[k] = Math.floor(u.i[k] / 2); p.q.length = 0; p.anim = 'idle'; p.hp = 65; p.hunger = 45; p.thirst = 45; p.rest = 60; p.warm = 75; p.ill = 0; p.hg = 0; const b = v && v.b.find(b => b.k === 'feuer'), z = b ? this.door(b, 1.6) : this.home; if (this.w.walk(z.x, z.z)) { p.x = z.x; p.z = z.z; p.sx = undefined } if (b) { b.brenn = Math.max(b.brenn || 0, 120); b.aus = 0 } return p
    },
    // ---------- Wölfe: Sie kommen nachts, scheuen Feuer und Fackel
    rudel(n) { const p = this.uebP(), a0 = this.rnd(6.283); let k = 0; for (let i = 0; i < 40 && k < n; i++) { const a = a0 + this.rnd(-.4, .4), r = this.rnd(30, 40), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (!this.w.walk(x, z) || this.w.h(x, z) < .3) continue; this.animals.push(new Tier({ id: this.uid++, k: 'wolf', x, z, rot: this.rnd(6), hp: 55, H: { x, z }, st: 'graze', t: 1, s: this.rnd(.95, 1.15), anim: 'graze', sp: 0, at: 0, uw: 1 })); k++ } if (k) { this.emit('uebwolf', { n: k, x: p.x + Math.cos(a0) * 30, z: p.z + Math.sin(a0) * 30 }); this.ueb.wo = this.t } },
    wolf(a) {
      if (!a.uw || !this.ueb) return wolf.call(this, a); if (a.st === 'flee') return; const u = this.ueb, v = this.uebDorf(), p = this.uebP(); if (!this.night && this.hour > this.sun.rise + .3 || a.hp < 18) { const q = p && dist(p, a) < 60 ? p : { x: a.x + 1, z: a.z }; this.flee(a, q); a.weg = 1; if (!p || dist(p, a) > 45) a.rm = 1; return }
      let z = p && !p.inside && !u.tot ? p : null, zd = z ? dist(z, a) : 60; if (v) for (const q of this.people) if (q.v === v.id && q !== p && q.state === 'live' && !q.inside) { const d = dist(q, a) + 6; if (d < zd) { zd = d; z = q } } if (!z) { a.st = 'graze'; a.t = 3; return } const f = this.feuerNah(z, 7.5), F = f || z === p && u.fk > this.t ? 1 : 0;
      if (F) { const q = f || z, R = f ? 9.5 : 5.5, w = Math.atan2(a.z - q.z, a.x - q.x) + .5 * (a.id % 2 ? 1 : -1); a.st = 'walk'; a.tx = q.x + Math.cos(w) * R; a.tz = q.z + Math.sin(w) * R; a.t = 1.4; if (this.r() < .1) this.emit('heul', { x: a.x, z: a.z }); return } a.st = 'chase'; a.prey = z.id; a.tx = z.x; a.tz = z.z; a.t = 2; if (dist(a, z) < 1.35) { a.tx = a.x; a.tz = a.z; a.sp = 0; a.rot = Math.atan2(z.x - a.x, z.z - a.z) } if (dist(a, z) < 1.9) this.bite(a, z)
    },
    bite(a, p) {
      const u = this.ueb; if (!u || p.id !== u.p) return bite.call(this, a, p); if (a.cd > this.t || u.tot) return; a.cd = this.t + 1.9; const vorn = Math.cos(Math.atan2(a.x - p.x, a.z - p.z) - p.rot) > .1; if (p.anim === 'ausw' || p.anim === 'block' && vorn) { this.emit('clash', { x: p.x, z: p.z }); a.cd = this.t + 2.6; return } p.hp -= (u.w.kleid ? 7 : 10) * (.6 + u.hart * .4); p.cause = 'Wölfe'; u.schlag = this.t; this.emit('hit', { x: p.x, z: p.z }); this.emit('uebbiss', {}); if (p.hp <= 0) this.die(p, 'Wölfe')
    },
    // ---------- Jemand braucht Hilfe
    notruf() { const u = this.ueb, v = this.uebDorf(), W = this.w; if (!v || u.not) return; for (let i = 0; i < 90; i++) { const a = this.rnd(6.283), r = this.rnd(48, 85), x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r; if (!W.walk(x, z) || W.h(x, z) < .8 || !this.reach(v, { x, z })) continue; const p = this.mkPerson({ v: null, x, z, age: this.rnd(18, 42), sex: this.r() < .5 ? 'm' : 'f' }); p.hp = 55; p.lost = 1; u.not = p.id; this.act(p, 'sit', 9999, { imp: 1 }); p.why = 'Wartet auf Hilfe'; this.chron(v, 'Jemand ruft im Wald um Hilfe!', 'mensch', p); this.emit('uebnot', { x, z }); return } },
    retten(q) { const u = this.ueb, v = this.uebDorf(), p = this.uebP(); u.not = 0; u.g.rett = (u.g.rett || 0) + 1; q.lost = 0; q.v = v.id; q.q.length = 0; q.hunger = 40; q.thirst = 40; q.hp = Math.max(70, q.hp); this.remember(q, p, 45); this.tat(q, p, 'rettung'); q.say = { x: this.pick(['Du hast mich gefunden! Danke!', 'Ich dachte, hier ist niemand mehr.', 'Hast du ein Feuer? Mir ist so kalt.']), t: this.t + 5 }; this.go(q, v.x + 2, v.z + 2, 1.1, 1); q.why = 'Geht zu deinem Lager'; this.chron(v, `${q.name} lebt jetzt in ${v.name}.`, 'mensch', q); u.naechst = this.t + DAY * this.rnd(1.1, 1.9); if (this.ofN(v) >= 3) { v.plant = undefined; v.zuzug = 1 } },
    // ---------- Takt
    tick(dt) {
      tick.call(this, dt); const u = this.ueb; if (!u) return; const v = this.uebDorf(), p = this.uebP(); if (p && this.night) for (const a of this.animals) if (a.uw && a.st !== 'dead') { const x = a.x - p.x, z = a.z - p.z, d = Math.hypot(x, z); if (d < 1.3) { const k = 1.3 / Math.max(.05, d), i = a.id * 2.4; a.x = p.x + (d < .05 ? Math.cos(i) * 1.3 : x * k); a.z = p.z + (d < .05 ? Math.sin(i) * 1.3 : z * k); a.rot = Math.atan2(-x, -z) } for (const b of this.animals) if (b !== a && b.uw && b.id < a.id && b.st !== 'dead') { const q = a.x - b.x, w = a.z - b.z, e = Math.hypot(q, w); if (e < 1.1) { a.x += (e < .05 ? .3 : q / e * (1.1 - e)); a.z += e < .05 ? .3 : w / e * (1.1 - e) } } } if (v) for (const b of v.b) if (b.k === 'feuer') { if (b.brenn === undefined) b.brenn = 200; if (b.brenn > 0) { b.brenn -= dt * (this.weather.rain > .4 ? 1.8 : 1); if (b.brenn <= 0) { b.aus = 1; this.emit('uebaus', { x: b.x, z: b.z }) } } if (b.brenn < 40 && this.ofN(v) > 2 && v.store.holz >= 2 && (this.night || this.temp() < 9 || this.hour > this.sun.set - 1)) { v.store.holz -= 2; b.brenn += 100; b.aus = 0 } }
      if (p?.me && u.fk > this.t && (p.anim === 'idle' || p.anim === 'walk' || p.anim === 'run')) p.tool = 'torch'; else if (p?.me && p.tool === 'torch') p.tool = null; if ((u.uT = (u.uT || 0) - dt) > 0 || !p) return; u.uT = 1; const tag = this.day - u.d0; if (tag > u.tag) { u.tag = tag; u.best = Math.max(u.best, tag); this.emit('uebtag', { tag: tag + 1 }) }
      if (this.season >= 3) u.wi = 1; else if (u.wi && this.season > .15 && this.season < 1) { u.wi = 0; u.g.winter = (u.g.winter || 0) + 1 }
      // Nachts ein Rudel, je später, desto größer
      const nt = this.day * 2 + (this.hour < 12 ? 0 : 1); if (this.night && !u.tot && u.wn !== nt && tag >= 1 && this.hour < 23.5 && this.hour > 12) { u.wn = nt; if (this.R('wolf') && this.r() < .5 + tag * .08) u.wk = this.t + this.rnd(8, 60) } if (u.wk && this.t > u.wk) { u.wk = 0; if (this.night) this.rudel(Math.min(6, Math.round((1 + tag * .28) * (.6 + u.hart * .4)))) }
      if (v && u.a >= 11 && !u.not && this.ofN(v) < 12 && this.t > (u.naechst || 0) && !this.night) { if (u.a === 11 || v.store.essen + v.store.fleisch > 6) this.notruf(); u.naechst = this.t + DAY * .4 } if (u.not) { const q = this.byId.get(u.not); if (!q || q.state !== 'live') u.not = 0; else if (!q.q.length && !p.inside) this.act(q, 'sit', 9999, { imp: 1 }) }
      const A = AUFGABEN[u.a]; if (A && A[2](this, p, u)) { u.a++; for (const k in A[4]) this.uebAuf(k, A[4][k], 1); this.emit('uebziel', { t: A[0], r: A[4], n: AUFGABEN[u.a]?.[0], ende: u.a >= AUFGABEN.length }) }
    },
    // Wohin zeigt die Marke?
    uebZiel(p) {
      const u = this.ueb, W = this.w, A = AUFGABEN[u.a], k = A?.[5]?.(this, p, u), v = this.uebDorf(); if (!k) return null; const g = (o, n) => o && { x: o.x, z: o.z, n }; if (k === 'baum') return g(this.nearest(W.trees, p, t => t.st === 0 && t.g > .6 && !(t.stk > this.t), 60), 'Holz'); if (k === 'fels') return g(this.nearest(W.rocks, p, r => r.n > 0 && r.k !== 'coal', 150), 'Stein'); if (k === 'beeren') return g(this.nearest(W.bushes, p, b => !b.gone && b.n >= 1, 90), 'Beeren'); if (k === 'wasser') { const s = this.nearest(W.shore, p, () => true, 200); return g(s, 'Wasser') } if (k === 'wild') return g(this.nearest(this.animals, p, a => a.st !== 'dead' && !a.own && ['deer', 'rabbit', 'boar', 'sheep'].includes(a.k), 260), 'Wild'); if (k === 'feuer') return v && g(v.b.find(b => b.k === 'feuer'), 'Feuer'); if (k === 'rettung') return g(this.byId.get(u.not), 'Hilferuf'); return null
    },
    zielStand() { const z = this.ziel; if (z?.k !== 'ueberleben') return zielStand.call(this); const u = this.ueb; return u ? { x: `Tag ${u.tag + 1}, ${this.uebLeute()} im Lager`, p: u.a / AUFGABEN.length } : null },
    setZiel(k) { if (k === 'ueberleben') { this.ziel = { k, t0: this.t, v: 0, n0: 1, w: 0, s: this.season }; return } return setZiel.call(this, k) }
  })
}
