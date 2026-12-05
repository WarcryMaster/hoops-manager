// Motor de partido: simulación posesión a posesión con narración en texto.
// Incluye ventaja de campo, emparejamientos individuales, faltas personales y de equipo
// (bonus y eliminación por seis faltas) y gestión del reloj en los finales.
(function (G) {
  const N = G.NBA, R = N.R, clamp = N.clamp;

  // Ventaja de campo (el local anota un poco más, pierde menos balones y recibe algo más de faltas)
  const HOME = { mk: 0.008, tov: 0.975, foul: 1.05 };
  const AWAY = { mk: 0, tov: 1.025, foul: 0.96 };

  const PH = {
    rim: ['anota la bandeja', 'machaca con autoridad', 'finaliza bajo el aro', 'anota con un gancho', 'se cuela y anota a aro pasado', 'anota tras el bote'],
    rimMiss: ['falla la bandeja', 'no puede finalizar bajo el aro', 'se le sale el gancho', 'falla la entrada'],
    mid: ['anota en suspensión', 'clava un tiro de media distancia', 'anota el fade-away', 'mete el tiro tras pantalla', 'anota en pull-up'],
    midMiss: ['falla el tiro de media', 'se le sale la suspensión', 'falla el fade-away', 'tira contra el aro'],
    three: ['clava el triple', 'anota desde la esquina', 'la mete de tres', 'la mete de tres desde muy lejos', 'castiga desde el perímetro'],
    threeMiss: ['falla el triple', 'tira de tres y no entra', 'falla desde la esquina', 'triple al hierro'],
    tov: ['pierde el balón', 'comete pasos', 'pase a la grada', 'se le escapa el balón por la banda', 'agota los 24 segundos', 'comete dobles']
  };
  const posIdx = p => N.POS.indexOf(p.pos);
  // Dinámica de marcador: con una ventaja amplia el que gana se relaja y el que pierde aprieta
  const RB = N.SIM_RB = { k: 0.04, start: 3, span: 13 };

  class Game {
    constructor(st, hTid, aTid, opts = {}) {
      this.st = st; this.opts = opts; this.log = opts.log ? [] : null;
      this.T = [hTid, aTid].map(tid => {
        const t = st.teams[tid];
        if (tid !== st.user || t.autoRot !== false || !t.rotation.length) N.autoRotation(st, tid);
        N.fixRotation(st, tid);
        const ros = t.rotation.map(id => N.P(st, id)).filter(p => p && p.tid === tid && !p.inj);
        const mins = {};
        ros.forEach((p, i) => { mins[p.pid] = t.minutes[p.pid] ?? N.DEF_MIN[i] ?? 0; });
        // si nadie tiene minutos suficientes, reparte por defecto
        const tot = ros.reduce((s, p) => s + mins[p.pid], 0);
        if (tot < 150) ros.forEach((p, i) => { mins[p.pid] = N.DEF_MIN[i] || 0; });
        return { tid, t, ros, mins, on: [], pts: 0 };
      });
      this.box = {}; this.en = {};
      for (const S of this.T) for (const p of S.ros) { this.box[p.pid] = N.emptyStats(); this.en[p.pid] = 1; }
      this.q = 1; this.clock = 720; this.over = false; this.trans = false; this.orb = false; this.inbound = false; this.lastSub = 720;
      this.tf = [0, 0]; this.late = [0, 0]; // faltas de equipo en el periodo y en sus 2 últimos minutos
      this.qScores = [[0], [0]];
      this.mu = [new Map(), new Map()];
      this.poss = R.f() < 0.5 ? 0 : 1;
      for (let s = 0; s < 2; s++) { this.T[s].on = this.pickLineup(s, true); this.T[s].on.forEach(p => this.box[p.pid].gs = 1); }
      this.setMatchups();
      this.say('Salto inicial: ' + N.short(this.T[this.poss].on[4] || this.T[this.poss].on[0]) + ' gana el salto para ' + this.T[this.poss].t.abbr + '.', 'info');
    }
    get score() { return [this.T[0].pts, this.T[1].pts]; }
    say(text, type) {
      if (!this.log) return;
      const c = Math.max(0, this.clock);
      const m = Math.floor(c / 60), s = Math.floor(c % 60);
      this.log.push({ q: this.q, c: m + ':' + String(s).padStart(2, '0'), h: this.T[0].pts, a: this.T[1].pts, t: text, k: type || '' });
    }
    elapsed() { return this.q <= 4 ? (this.q - 1) * 12 + (720 - this.clock) / 60 : 48 + (this.q - 5) * 5 + (300 - this.clock) / 60; }

    // ---------- emparejamientos: cada atacante tiene un defensor de su posición y tamaño ----------
    setMatchups() {
      for (let s = 0; s < 2; s++) {
        const ord = arr => arr.slice().sort((a, b) => posIdx(a) - posIdx(b) || a.hgt - b.hgt);
        const off = ord(this.T[s].on), def = ord(this.T[1 - s].on);
        const m = new Map();
        off.forEach((p, i) => m.set(p.pid, def[i] || def[def.length - 1]));
        this.mu[s] = m;
      }
    }
    defOf(o, p) { const d = this.mu[o].get(p.pid); return d && this.T[1 - o].on.includes(d) ? d : R.pick(this.T[1 - o].on); }

    // ---------- rotación ----------
    foulLimit() { return this.q <= 3 ? this.q + 1 : this.q === 4 && this.clock > 360 ? 5 : 6; }
    pickLineup(s, start) {
      const S = this.T[s];
      const avail = S.ros.filter(p => !this.box[p.pid].out);
      if (avail.length <= 5) return avail.slice(0, 5);
      const diff = S.pts - this.T[1 - s].pts;
      const late = this.q >= 4 && this.clock < 300;
      const trouble = p => this.box[p.pid].pf >= this.foulLimit();
      const byMin = avail.slice().sort((a, b) => (S.mins[b.pid] || 0) - (S.mins[a.pid] || 0) || S.ros.indexOf(a) - S.ros.indexOf(b));
      if (start) { const ok = byMin.filter(p => !trouble(p)); return ok.concat(byMin.filter(p => trouble(p))).slice(0, 5); }
      if (late && Math.abs(diff) <= 10) {
        const fresh = byMin.filter(p => this.en[p.pid] > 0.35);
        return fresh.concat(byMin.filter(p => !fresh.includes(p))).slice(0, 5);
      }
      if (this.q >= 4 && this.clock < 480 && Math.abs(diff) >= 18) {
        return avail.slice().sort((a, b) => (S.mins[a.pid] || 1) - (S.mins[b.pid] || 1)).slice(0, 5);
      }
      const f = Math.min(1, this.elapsed() / 48 + 0.07);
      const sc = p => (S.mins[p.pid] || 0) * f - this.box[p.pid].min + 9 * (this.en[p.pid] - 0.72) + (S.on.includes(p) ? 1.2 : 0) - ((S.mins[p.pid] || 0) === 0 ? 40 : 0) - (trouble(p) ? 14 : 0);
      return avail.slice().sort((a, b) => sc(b) - sc(a)).slice(0, 5);
    }
    subs() {
      for (let s = 0; s < 2; s++) this.applyLineup(s, this.pickLineup(s, false));
      this.setMatchups();
      this.lastSub = this.clock;
    }
    applyLineup(s, nl) {
      const S = this.T[s];
      const ins = nl.filter(p => !S.on.includes(p)), outs = S.on.filter(p => !nl.includes(p));
      if (!ins.length) return;
      S.on = nl;
      if (!this.log) return;
      if (ins.length <= 3) this.say('Cambio en ' + S.t.abbr + ': entra' + (ins.length > 1 ? 'n ' : ' ') + ins.map(N.short).join(', ') + ' por ' + outs.map(N.short).join(', ') + '.', 'sub');
      else this.say('Cambio múltiple en ' + S.t.abbr + ': ' + ins.map(N.short).join(', ') + ' a pista.', 'sub');
    }

    a(p, k) { return p.r[k] * (0.84 + 0.16 * this.en[p.pid]); }
    avg(arr, k) { return arr.reduce((s, p) => s + this.a(p, k), 0) / arr.length; }
    add(p, k, v = 1) { this.box[p.pid][k] += v; }
    scoreFor(s, pts) {
      this.T[s].pts += pts;
      for (const p of this.T[s].on) this.box[p.pid].pm += pts;
      for (const p of this.T[1 - s].on) this.box[p.pid].pm -= pts;
    }

    // ---------- faltas ----------
    inBonus(side) { return this.tf[side] >= (this.q <= 4 ? 4 : 3) || this.late[side] >= 1; }
    // side: equipo del infractor. team: cuenta como falta de equipo (las faltas en ataque no cuentan)
    personal(side, p, team) {
      this.add(p, 'pf');
      if (team) { this.tf[side]++; if (this.clock <= 120) this.late[side]++; }
      const n = this.box[p.pid].pf;
      const S = this.T[side];
      if (n >= 6) {
        const others = S.ros.filter(x => x !== p && !this.box[x.pid].out);
        if (others.length < 5) return; // sin jugadores suficientes: sigue en pista
        this.box[p.pid].out = true;
        this.say(N.short(p) + ' (' + S.t.abbr + ') queda eliminado por seis faltas personales.', 'info');
        this.applyLineup(side, this.pickLineup(side, false));
        this.setMatchups();
      } else if (this.log && n === 5) this.say(N.short(p) + ' ya acumula cinco faltas.', 'info');
    }
    pickFouler(o, target) {
      const def = this.T[1 - o].on;
      const m = this.defOf(o, target);
      return R.f() < 0.62 ? m : R.wpick(def, p => 22 - this.a(p, 'iq'));
    }

    // ---------- reloj ----------
    runClock(dur) {
      this.clock -= dur;
      for (const S of this.T) for (const p of S.ros) {
        if (S.on.includes(p)) { this.box[p.pid].min += dur / 60; this.en[p.pid] = Math.max(0.2, this.en[p.pid] - dur / 60 * 0.034 * (1.55 - p.r.end / 20)); }
        else this.en[p.pid] = Math.min(1, this.en[p.pid] + dur / 60 * 0.07);
      }
    }
    // Decide cómo se juega la posesión según marcador y reloj
    situation(o) {
      const O = this.T[o], D = this.T[1 - o], lead = O.pts - D.pts, c = this.clock;
      const last = this.q >= 4; // último periodo (4º cuarto o prórroga)
      if (last && lead > 0) {
        if (lead <= 8 && (c <= 24 || (lead >= 3 && c <= 35)) && R.f() < 0.85) return 'foul';
        if (c <= 24) return 'hold';
        if (c <= 150) return 'slow';
      }
      if (last && lead < 0 && c <= 90 && c > 24) return 'hurry';
      if (c <= 24) return 'lastshot';
      return 'normal';
    }

    step() {
      if (this.over) return;
      if (this.clock <= 0) return this.endPeriod();
      const o = this.poss, d = 1 - o, O = this.T[o], D = this.T[d];
      const so = O.t.strat, sd = D.t.strat;
      const sit = this.situation(o);
      const base = so.pace === 'rapido' ? 12.6 : so.pace === 'lento' ? 16.6 : 14.4;
      let dur = clamp(base + R.gauss() * 4.2, 3, 24);
      if (this.trans) dur = 5 + R.f() * 4;
      if (this.orb) dur = 3 + R.f() * 8;
      if (this.inbound) dur = 4 + R.f() * 9;
      const ctx = { force3: false, rush: 0, heave: false };
      const lead = O.pts - D.pts;
      if (sit === 'foul') dur = 1.5 + R.f() * 3;
      else if (sit === 'hold') dur = this.clock;
      else if (sit === 'slow') dur = 18 + R.f() * 5;
      else if (sit === 'hurry') { dur = 4 + R.f() * 5; if (-lead >= 3 && this.clock <= 45) ctx.force3 = true; }
      else if (sit === 'lastshot') {
        dur = Math.max(0.4, this.clock - 0.3 - R.f() * 2.5);
        if (this.q >= 4 && lead <= -3) ctx.force3 = true; // necesita un triple para empatar
        if (this.q >= 4 && lead <= -4 && this.clock > 8) dur = 3 + R.f() * 4; // tiro rápido para poder hacer falta después
        if (this.clock < 3) {
          // con 0-3 s solo se lanza desde lejos si merece la pena (o si se pierde al final)
          const need = this.q >= 4 && lead < 0;
          if (!need && R.f() > (this.clock < 1 ? 0.2 : 0.5)) { this.runClock(this.clock); this.say(O.t.abbr + ' no llega a lanzar antes de la bocina.', 'info'); this.poss = d; return this.endPeriod(); }
          ctx.heave = true; ctx.force3 = true;
        }
        ctx.rush = 0.02;
      }
      dur = Math.min(dur, this.clock);
      this.runClock(dur);
      let keep;
      if (sit === 'foul') keep = this.intentionalFoul(o, d);
      else if (sit === 'hold') keep = this.holdBall(o, d);
      else keep = this.possession(o, d, O, D, so, sd, ctx);
      if (!keep) this.poss = d;
      if ((this.lastSub - this.clock >= 150 && this.dead) || this.lastSub - this.clock >= 260) this.subs();
      if (this.clock <= 0) this.endPeriod();
    }

    intentionalFoul(o, d) {
      const off = this.T[o].on;
      const target = R.wpick(off, p => Math.pow(22 - this.a(p, 'ft'), 1.5)); // buscan al peor tirador de libres
      const fouler = this.pickFouler(o, target);
      this.trans = this.orb = this.inbound = false; this.dead = true;
      this.say('Falta intencionada de ' + N.short(fouler) + ' (' + this.T[d].t.abbr + ') sobre ' + N.short(target) + ' para parar el reloj.', 'info');
      this.personal(d, fouler, true);
      return this.freeThrows(o, d, target, 2);
    }
    holdBall(o, d) {
      const O = this.T[o];
      this.trans = this.orb = this.inbound = false;
      if (R.f() < 0.06) { // la defensa arriesga y roba
        const h = R.wpick(O.on, p => this.a(p, 'hdl'));
        const th = this.defOf(o, h);
        this.add(h, 'tov'); this.add(th, 'stl');
        this.say('¡' + N.short(th) + ' roba el balón a ' + N.short(h) + ' en los últimos segundos!', 'stl');
        return false;
      }
      this.say(O.t.abbr + ' mueve el balón y deja correr el reloj.', 'info');
      this.clock = 0;
      return false;
    }

    possession(o, d, O, D, so, sd, ctx) {
      const off = O.on, def = D.on, trans = this.trans;
      const H = o === 0 ? HOME : AWAY;
      this.trans = false; this.orb = false; this.dead = false; this.inbound = false;
      // pérdida
      const lead = O.pts - D.pts;
      const comfort = clamp((lead - RB.start) / RB.span, 0, 1), urgency = clamp((-lead - RB.start) / RB.span, 0, 1);
      let tovP = 0.122 * (1 + (this.avg(def, 'stl') - 9) * 0.03 - (Math.max(...off.map(p => this.a(p, 'hdl'))) - 13) * 0.02 - (this.avg(off, 'iq') - 10) * 0.012) * H.tov * (1 + 0.1 * comfort);
      if (sd.def === 'presion') tovP *= 1.22;
      if (so.pace === 'rapido') tovP *= 1.06;
      const handler = R.wpick(off, p => Math.pow(this.a(p, 'hdl'), 2) + 20);
      if (!ctx.heave && R.f() < tovP) {
        this.add(handler, 'tov');
        const hd = this.defOf(o, handler);
        if (R.f() < 0.56) {
          const thief = R.wpick(def, p => Math.pow(this.a(p, 'stl'), 2.2) * (p === hd ? 1.8 : 1));
          this.add(thief, 'stl');
          this.trans = R.f() < 0.6;
          this.say(N.short(thief) + ' (' + D.t.abbr + ') roba el balón a ' + N.short(handler) + (this.trans ? ' y sale al contraataque.' : '.'), 'stl');
        } else if (R.f() < 0.3) {
          this.dead = true;
          this.say('Falta en ataque de ' + N.short(handler) + ' (' + O.t.abbr + ') sobre ' + N.short(hd) + '.', 'tov');
          this.personal(o, handler, false);
        } else { this.dead = true; this.say(N.short(handler) + ' (' + O.t.abbr + ') ' + R.pick(PH.tov) + '.', 'tov'); }
        return false;
      }
      // falta sin tiro (bloqueos, agarrones, reach-in…)
      const nsf = 0.072 * (sd.def === 'presion' ? 1.25 : 1) * H.foul;
      if (!ctx.heave && R.f() < nsf) {
        const target = R.wpick(off, p => this.a(p, 'hdl') + this.a(p, 'ath'));
        const fouler = this.pickFouler(o, target);
        const bonus = this.inBonus(d);
        this.dead = true;
        this.personal(d, fouler, true);
        if (bonus) {
          this.say('Falta de ' + N.short(fouler) + ' sobre ' + N.short(target) + '. ' + D.t.abbr + ' está en bonus: dos tiros libres.', 'info');
          return this.freeThrows(o, d, target, 2);
        }
        this.say('Falta de ' + N.short(fouler) + ' (' + D.t.abbr + ') sobre ' + N.short(target) + '. Saque de banda.', 'info');
        this.inbound = true;
        return true;
      }
      // lanzador
      const focus = so.focus;
      const s = R.wpick(off, p => {
        const sk = 0.45 * Math.max(this.a(p, 'ins'), this.a(p, 'mid'), this.a(p, 'tp')) + 0.25 * (this.a(p, 'ins') + this.a(p, 'mid') + this.a(p, 'tp')) / 3 + 0.15 * this.a(p, 'ath') + 0.15 * this.a(p, 'iq');
        return Math.pow(sk, 2.3) * (p.pid === focus ? 1.6 : 1) * (ctx.force3 ? Math.pow(this.a(p, 'tp') / 10, 3) : 1);
      });
      const dfn = this.defOf(o, s); // su defensor directo
      const tm = so.three === 'alto' ? 1.38 : so.three === 'bajo' ? 0.7 : 1;
      let wRim = 0.40 * Math.pow(this.a(s, 'ins') / 10, 1.6) * Math.sqrt(this.a(s, 'ath') / 10);
      let wMid = 0.20 * Math.pow(this.a(s, 'mid') / 10, 1.6);
      let wTp = 0.44 * Math.pow(this.a(s, 'tp') / 10, 2.2) * tm;
      if (so.inside === 'poste' && (s.pos === 'AP' || s.pos === 'P')) wRim *= 1.4;
      if (so.inside === 'penetrar') wRim *= 1.25;
      if (sd.def === 'zona') { wTp *= 1.15; wRim *= 0.85; }
      if (trans) { wRim *= 2.5; wMid *= 0.5; }
      // el atacante busca el desajuste con su defensor
      wRim *= clamp(1 + (s.hgt - dfn.hgt) * 0.012 + (this.a(s, 'ath') - this.a(dfn, 'ath')) * 0.02, 0.75, 1.35);
      if (ctx.force3) { wTp *= 6; wRim *= 0.2; wMid *= 0.2; }
      const rr = R.f() * (wRim + wMid + wTp);
      const type = rr < wRim ? 'rim' : rr < wRim + wMid ? 'mid' : 'tp';
      // defensa: el par directo pesa más que la media del quinteto
      const perD = 0.55 * this.a(dfn, 'pdef') + 0.45 * this.avg(def, 'pdef');
      const intD = 0.35 * this.a(dfn, 'idef') + 0.35 * Math.max(...def.map(p => this.a(p, 'idef'))) + 0.3 * this.avg(def, 'idef');
      const mates = off.filter(p => p !== s);
      let passer = null;
      const aP = { rim: 0.52, mid: 0.42, tp: 0.80 }[type] * clamp(0.75 + (this.avg(off, 'pas') - 9) * 0.05, 0.6, 1.15);
      if (!ctx.heave && R.f() < aP) passer = R.wpick(mates, p => Math.pow(this.a(p, 'pas'), 2.4));
      let mk;
      if (type === 'rim') mk = 0.543 + (this.a(s, 'ins') - 11) * 0.022 + (this.a(s, 'ath') - 10) * 0.008 - (intD - 11) * 0.02 + clamp((s.hgt - dfn.hgt) * 0.0012, -0.02, 0.02) + (trans ? 0.09 : 0) + (sd.def === 'zona' ? -0.03 : sd.def === 'presion' ? 0.02 : 0);
      else if (type === 'mid') mk = 0.362 + (this.a(s, 'mid') - 11) * 0.02 - (perD - 10) * 0.012;
      else mk = 0.306 + (this.a(s, 'tp') - 11) * 0.019 - (perD - 10) * 0.01 + (sd.def === 'zona' ? 0.012 : 0);
      if (passer) mk += 0.03;
      mk += H.mk - (ctx.rush || 0) - RB.k * comfort + RB.k * 0.7 * urgency;
      mk = clamp(mk, 0.12, 0.82);
      if (ctx.heave) mk *= 0.3;
      const foulP = { rim: 0.215, mid: 0.065, tp: 0.022 }[type] * (sd.def === 'presion' ? 1.15 : 1) * H.foul;
      const fouled = !ctx.heave && R.f() < foulP;
      if (fouled) mk *= 0.5;
      const made = R.f() < mk;
      const pts = type === 'tp' ? 3 : 2;
      const verb = type === 'rim' ? 'rim' : type === 'mid' ? 'mid' : 'three';
      const who = N.short(s) + ' (' + O.t.abbr + ')';
      if (!(fouled && !made)) { this.add(s, 'fga'); if (type === 'tp') this.add(s, 'tpa'); }
      if (ctx.heave && this.log) this.say(who + ' lanza desde lejísimos con el tiempo agotándose…', 'info');
      if (made) {
        this.add(s, 'fgm'); this.add(s, 'pts', pts); if (type === 'tp') this.add(s, 'tpm');
        if (passer) this.add(passer, 'ast');
        this.scoreFor(o, pts);
        this.dead = true;
        this.say(who + ' ' + (ctx.heave ? '¡la mete sobre la bocina!' : R.pick(PH[verb]) + (R.f() < 0.25 ? ' ante ' + N.short(dfn) : '')) + (passer ? ', asistencia de ' + N.short(passer) : '') + '.', 'score');
        if (fouled) {
          const fouler = R.f() < 0.65 ? dfn : R.wpick(def, p => 21 - this.a(p, 'iq'));
          this.say('¡Y falta de ' + N.short(fouler) + '! Tiro adicional.', 'info');
          this.personal(d, fouler, true);
          return this.freeThrows(o, d, s, 1);
        }
        return false;
      }
      if (fouled) {
        const fouler = R.f() < 0.65 ? dfn : R.wpick(def, p => 21 - this.a(p, 'iq'));
        this.say('Falta de ' + N.short(fouler) + ' sobre ' + who + ' en el ' + (type === 'tp' ? 'triple' : 'tiro') + '.', 'info');
        this.dead = true;
        this.personal(d, fouler, true);
        return this.freeThrows(o, d, s, pts);
      }
      // fallo y tapón
      if (type === 'rim' && R.f() < 0.16 * Math.pow(Math.max(...def.map(p => this.a(p, 'blk'))) / 11, 1.6)) {
        const bl = R.wpick(def, p => Math.pow(this.a(p, 'blk'), 2.5) * (p === dfn ? 2 : 1));
        this.add(bl, 'blk');
        this.say('¡Tapón de ' + N.short(bl) + ' (' + D.t.abbr + ') a ' + N.short(s) + '!', 'blk');
      } else this.say(who + ' ' + R.pick(PH[verb + 'Miss']) + '.', 'miss');
      return this.rebound(o, d, type === 'tp' ? 1.06 : 1);
    }
    rebound(o, d, longFactor) {
      const off = this.T[o].on, def = this.T[d].on;
      const oR = off.reduce((x, p) => x + this.a(p, 'oreb'), 0) * longFactor;
      const dR = def.reduce((x, p) => x + this.a(p, 'dreb'), 0) * 2.55;
      if (R.f() < oR / (oR + dR)) {
        const r = R.wpick(off, p => Math.pow(this.a(p, 'oreb'), 2.4));
        this.add(r, 'orb'); this.orb = true;
        this.say('Rebote ofensivo de ' + N.short(r) + '.', 'reb');
        return true;
      }
      const r = R.wpick(def, p => Math.pow(this.a(p, 'dreb'), 2.4));
      this.add(r, 'drb');
      if (this.log && R.f() < 0.35) this.say('Rebote defensivo de ' + N.short(r) + '.', 'reb');
      this.trans = R.f() < 0.12;
      return false;
    }
    freeThrows(o, d, s, n) {
      const pct = clamp(0.5 + this.a(s, 'ft') * 0.022, 0.4, 0.94);
      let m = 0, last = false;
      for (let i = 0; i < n; i++) {
        this.add(s, 'fta');
        last = R.f() < pct;
        if (last) { m++; this.add(s, 'ftm'); this.add(s, 'pts'); this.scoreFor(o, 1); }
      }
      this.say(N.short(s) + ' anota ' + m + ' de ' + n + ' tiros libres.', m ? 'score' : 'miss');
      if (!last) {
        // rebote tras tiro libre fallado: casi siempre defensivo
        if (R.f() < 0.13) { const r = R.wpick(this.T[o].on, p => this.a(p, 'oreb')); this.add(r, 'orb'); this.orb = true; this.say('¡Rebote ofensivo de ' + N.short(r) + ' tras el libre!', 'reb'); return true; }
        const r = R.wpick(this.T[d].on, p => Math.pow(this.a(p, 'dreb'), 2)); this.add(r, 'drb');
      }
      return false;
    }
    endPeriod() {
      const [h, a] = this.score;
      const lab = this.q <= 4 ? 'cuarto ' + this.q : 'prórroga ' + (this.q - 4);
      this.qScores[0].push(h); this.qScores[1].push(a);
      if (this.q >= 4 && h !== a) {
        this.over = true;
        const w = h > a ? this.T[0] : this.T[1];
        this.say('¡Final del partido! ' + w.t.city + ' ' + w.t.name + ' gana ' + Math.max(h, a) + '-' + Math.min(h, a) + (this.q > 4 ? ' tras ' + (this.q - 4) + ' prórroga' + (this.q > 5 ? 's' : '') : '') + '.', 'end');
        return;
      }
      this.say('Fin del ' + lab + ': ' + this.T[0].t.abbr + ' ' + h + ' - ' + a + ' ' + this.T[1].t.abbr + '.', 'end');
      this.q++;
      this.clock = this.q <= 4 ? 720 : 300;
      this.tf = [0, 0]; this.late = [0, 0];
      this.trans = this.orb = this.inbound = false;
      for (const S of this.T) for (const p of S.ros) if (!S.on.includes(p)) this.en[p.pid] = Math.min(1, this.en[p.pid] + (this.q === 3 ? 0.3 : 0.12));
      if (this.q === 3) { for (let s = 0; s < 2; s++) this.T[s].on = this.pickLineup(s, true); this.setMatchups(); this.lastSub = 720; }
      else this.subs();
      this.poss = this.q === 2 || this.q === 3 ? 1 - this.poss : this.poss;
      this.say(this.q <= 4 ? 'Comienza el cuarto ' + this.q + '.' : '¡Prórroga! Cinco minutos más.', 'info');
    }
    run() { let g = 0; while (!this.over && g++ < 3000) this.step(); return this; }
    result() {
      const [h, a] = this.score;
      const per = [];
      for (let s = 0; s < 2; s++) {
        const q = this.qScores[s]; per.push(q.slice(1).map((v, i) => v - q[i]));
      }
      return {
        h: this.T[0].tid, a: this.T[1].tid, hs: h, as: a, ot: Math.max(0, this.q - 4), per,
        box: this.T.map(S => S.ros.map(p => ({ pid: p.pid, ...this.box[p.pid], min: Math.round(this.box[p.pid].min * 10) / 10 })))
      };
    }
  }
  N.Game = Game;
})(typeof window !== 'undefined' ? window : globalThis);
