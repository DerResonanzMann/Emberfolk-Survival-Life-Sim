// Ruhigeres Tempo beim Selbstspielen: Der Kalender läuft langsamer, Hunger, Durst und Müdigkeit ebenso, und die Bewohner gehen in normalem Schritt.
// sim.ruhe: 1 normal, .25 heißt ein Tag dauert viermal so lange (20 statt 5 Minuten)
export function extendRuhe(Sim) {
  const P = Sim.prototype, { tick, body, spd } = P; Object.assign(P, {
    tick(dt) { const f = this.ruhe || 1; if (f < 1) this.kal -= dt * (1 - f); return tick.call(this, dt) },
    body(p, dt) {
      const f = this.ruhe || 1; if (f >= 1) return body.call(this, p, dt); const u = this.ueb, ich = u && !u.frei && p.id === u.p, w = p.warm, h = p.hp, r = body.call(this, p, dt * f), rest = dt * (1 - f); p.at += rest; if (p.cool > 0) p.cool -= rest;
      // Aufwärmen und Heilen sollen sich nicht ziehen
      if (ich && !u.tot) { if (p.warm > w) p.warm = Math.min(100, w + (p.warm - w) / f); if (p.hp > h) p.hp = Math.min(100, h + (p.hp - h) / f * .7) } return r
    },
    spd(p) { const s = spd.call(this, p); return (this.ruhe || 1) < 1 && !p.car && !p.mount && !p.wagon && !(p.gf && !p.v) ? s * .66 : s }
  })
}
