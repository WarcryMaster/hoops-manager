// Núcleo: utilidades, generación de jugadores y liga, reglas salariales, contratos y valoración.
(function (G) {
  const N = G.NBA;
  const C = N.CBA;

  // ---------- utilidades ----------
  const R = N.R = {
    f: () => Math.random(),
    int: (a, b) => a + Math.floor(Math.random() * (b - a + 1)),
    pick: a => a[Math.floor(Math.random() * a.length)],
    gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); },
    wpick(items, wf) {
      let t = 0; const w = items.map(i => { const x = Math.max(0, wf(i)); t += x; return x; });
      let r = Math.random() * t;
      for (let i = 0; i < items.length; i++) { r -= w[i]; if (r <= 0) return items[i]; }
      return items[items.length - 1];
    },
    shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  };
  const clamp = N.clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  N.money = k => {
    const m = k / 1000;
    if (Math.abs(m) >= 100) return (m < 0 ? '-' : '') + '$' + Math.abs(m).toFixed(1) + 'M';
    return (m < 0 ? '-' : '') + '$' + Math.abs(m).toFixed(2) + 'M';
  };
  N.seasonLabel = s => s + '-' + String((s + 1) % 100).padStart(2, '0');

  // ---------- tope salarial por temporada ----------
  N.capFor = s => {
    const g = Math.pow(1 + C.growth, s - N.BASE_SEASON);
    const r = x => Math.round(x * g / 10) * 10;
    return { cap: r(C.cap), tax: r(C.tax), apron1: r(C.apron1), apron2: r(C.apron2), g };
  };
  N.minSalary = (yrs, s) => {
    const k = N.capFor(s).g;
    return Math.round((C.minBase + (C.minTop - C.minBase) * Math.min(yrs, 10) / 10) * k / 10) * 10;
  };
  N.maxSalary = (yrs, s) => {
    const pct = yrs >= 10 ? C.maxPct[2] : yrs >= 7 ? C.maxPct[1] : C.maxPct[0];
    return Math.round(N.capFor(s).cap * pct / 10) * 10;
  };
  N.exceptions = s => {
    const cap = N.capFor(s).cap;
    return { nt: Math.round(cap * C.mleNT / 10) * 10, t: Math.round(cap * C.mleT / 10) * 10, room: Math.round(cap * C.mleRoom / 10) * 10 };
  };
  N.rookieScale = (pick, s) => {
    // pick 1..30 → 7% ... 1.4% del tope
    const pct = 0.014 + 0.056 * Math.pow((30 - pick) / 29, 1.6);
    return Math.round(N.capFor(s).cap * pct / 10) * 10;
  };

  // ---------- jugadores ----------
  N.calcOvr = p => {
    const w = N.OVR_W[p.pos]; let s = 0, t = 0;
    for (const k in w) { s += w[k] * p.r[k]; t += w[k]; }
    return clamp(Math.round(s / t * 5), 1, 99);
  };
  N.name = p => p.first + ' ' + p.last;
  N.short = p => p.first[0] + '. ' + p.last;

  let pidSeq = 1;
  N.setPidSeq = n => { pidSeq = n; };
  // ---------- nacionalidades y nombres (datos en js/names.js) ----------
  const NAT = N.NAT || [];
  N.NAT_BY = Object.fromEntries(NAT.map(c => [c.c, c]));
  // pesos acumulados; la raíz suaviza las frecuencias para que no haya un "Michael" de cada diez
  const cum = (w, n, pw) => { const a = []; let t = 0; for (let i = 0; i < n; i++) { t += Math.pow(w ? w[i] : 1, pw); a.push(t); } return a; };
  for (const c of NAT) { c.fc = cum(c.fw, c.f.length, 0.6); c.lc = cum(c.lw, c.l.length, 0.6); }
  const natCum = cum(NAT.map(c => c.w), NAT.length, 1);
  const pickCum = (arr, c) => { const r = Math.random() * c[c.length - 1]; let lo = 0, hi = c.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (c[m] < r) lo = m + 1; else hi = m; } return arr[lo]; };
  N.pickNat = () => NAT.length ? pickCum(NAT, natCum).c : 'USA';
  N.natName = code => (N.NAT_BY[code] || {}).n || code || '';
  N.randomName = (nat, taken) => {
    const c = N.NAT_BY[nat];
    for (let i = 0; i < 60; i++) {
      const first = c ? pickCum(c.f, c.fc) : R.pick(N.FIRST), last = c ? pickCum(c.l, c.lc) : R.pick(N.LAST);
      const full = first + ' ' + last;
      if (!N.NAME_BLOCK.has(full) && !(taken && taken.has(full))) return [first, last];
    }
    return ['Nico', 'Takeda'];
  };
  // Partidas antiguas: asigna nacionalidad según el apellido y renombra coincidencias con jugadores reales
  N.fixNames = st => {
    for (const p of st.players) {
      if (!p.nat) {
        const hit = NAT.filter(c => c.l.includes(p.last));
        p.nat = hit.length ? (hit.find(c => c.c === 'USA') || hit[0]).c : 'USA';
      }
      if (N.NAME_BLOCK.has(p.first + ' ' + p.last) || ['Antetokos', 'Siakam', 'Bamba', 'Hachimura'].includes(p.last)) [p.first, p.last] = N.randomName(p.nat);
    }
  };
  N.genPlayer = (st, q, age, pos, nat) => {
    pos = pos || R.pick(N.POS);
    const pr = N.PROFILE[pos], r = {};
    for (const [k] of N.ATTRS) r[k] = clamp(q + pr[k] + R.gauss() * 1.7, 1, 20);
    // especialistas: a veces un atributo destaca
    if (R.f() < 0.35) { const k = R.pick(N.ATTRS)[0]; r[k] = clamp(r[k] + 2 + R.f() * 2, 1, 20); }
    const h = N.HEIGHT[pos];
    const p = {
      pid: st.nextPid++, first: '', last: '', age, pos,
      hgt: R.int(h[0], h[1]), r, tid: -1, yrs: Math.max(0, age - 20 - R.int(0, 2)),
      contract: { amt: 0, exp: st.season }, bird: null, yrsTeam: 0,
      stats: N.emptyStats(), pstats: N.emptyStats(), career: [], inj: 0, draft: null, noTrade: 0, mood: 0
    };
    p.nat = nat || N.pickNat();
    [p.first, p.last] = N.randomName(p.nat, new Set(st.players.map(x => x.first + ' ' + x.last)));
    p.ovr = N.calcOvr(p);
    const room = age <= 19 ? 13 : age <= 20 ? 11 : age <= 21 ? 9 : age <= 22 ? 7 : age <= 23 ? 5 : age <= 24 ? 3 : age <= 26 ? 1 : 0;
    p.pot = Math.max(p.ovr, Math.round(p.ovr + room + R.gauss() * (room ? 4 : 0.5)));
    return p;
  };
  N.emptyStats = () => ({ gp: 0, gs: 0, min: 0, pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, orb: 0, drb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0, pm: 0 });

  N.progress = p => {
    const a = p.age; let d;
    const gap = Math.max(0, p.pot - p.ovr);
    if (a <= 21) d = gap * 0.38 + R.gauss() * 2;
    else if (a <= 25) d = gap * 0.38 + R.gauss() * 1.8;
    else if (a <= 29) d = 0.6 + R.gauss() * 1.4;
    else if (a <= 31) d = -1 + R.gauss() * 1.4;
    else if (a <= 33) d = -2.6 + R.gauss() * 1.4;
    else d = -4.2 + R.gauss() * 1.6;
    const base = d / 5;
    for (const [k] of N.ATTRS) {
      let x = base + R.gauss() * 0.45;
      if (a >= 30 && (k === 'ath' || k === 'end')) x -= 0.45;
      if (a >= 27 && k === 'iq') x += 0.25;
      p.r[k] = clamp(p.r[k] + x, 1, 20);
    }
    const old = p.ovr;
    p.ovr = N.calcOvr(p);
    if (a >= 27) p.pot = p.ovr;
    else p.pot = Math.max(p.ovr, Math.round(p.pot + R.gauss() * 1.8));
    return p.ovr - old;
  };

  // ---------- valoración ----------
  N.adjOvr = (p, mode) => {
    let adj = p.ovr;
    const yf = p.age <= 21 ? 0.6 : p.age <= 23 ? 0.42 : p.age <= 25 ? 0.2 : 0;
    adj += (p.pot - p.ovr) * yf * (mode === 'rebuild' ? 1.3 : mode === 'contend' ? 0.6 : 1);
    if (p.age >= 31) adj -= (p.age - 30) * (mode === 'rebuild' ? 2.4 : mode === 'contend' ? 0.9 : 1.5);
    return adj;
  };
  N.fairSalary = (adj, s) => {
    const cap = N.capFor(s).cap;
    const f = 0.35 * Math.pow(clamp((adj - 52) / 36, 0, 1), 1.7);
    return Math.max(N.minSalary(0, s), Math.round(cap * f / 10) * 10);
  };
  N.demand = (st, p) => {
    const s = st.season;
    let amt = N.fairSalary(N.adjOvr(p), s) * (1 + p.mood * 0.01);
    amt = clamp(amt, N.minSalary(p.yrs, s), N.maxSalary(p.yrs, s));
    const years = p.age >= 33 ? 1 : p.age >= 31 ? 2 : p.ovr >= 70 ? 4 : p.age <= 24 ? 3 : R.int(1, 3);
    return { amt: Math.round(amt / 10) * 10, years };
  };
  N.playerValue = (st, p, mode) => {
    const adj = N.adjOvr(p, mode);
    let v = Math.pow(Math.max(0, adj - 40), 2.4) / 100;
    if (p.tid >= 0 && p.contract) {
      const yl = Math.max(1, p.contract.exp - st.season + (N.offseason(st) ? 0 : 1));
      const fair = N.fairSalary(adj, st.season);
      const cap = N.capFor(st.season).cap;
      v += (fair - p.contract.amt) / cap * Math.min(yl, 4) * 28;
    }
    if (p.inj > 20) v *= 0.8;
    return v;
  };
  N.teamMode = (st, tid) => {
    const t = st.teams[tid];
    const gp = t.w + t.l;
    const pct = gp >= 15 ? t.w / gp : null;
    const str = N.teamStrength(st, tid);
    if (pct !== null) { if (pct >= 0.58) return 'contend'; if (pct <= 0.38) return 'rebuild'; }
    if (str >= 66) return 'contend';
    if (str <= 58) return 'rebuild';
    return 'mid';
  };
  N.teamStrength = (st, tid) => {
    const ovrs = N.roster(st, tid).map(p => p.ovr).sort((a, b) => b - a).slice(0, 10);
    const w = [4, 4, 4, 3.5, 3, 2, 1.5, 1, .6, .4];
    let s = 0, t = 0; ovrs.forEach((o, i) => { s += o * w[i]; t += w[i]; });
    return t ? s / t : 0;
  };
  N.pickValue = (st, pk, mode) => {
    // estima posición del pick por la fuerza actual del equipo original
    const ranks = st.teams.map(t => ({ tid: t.tid, s: N.teamStrength(st, t.tid) + (t.w + t.l > 10 ? (t.w / (t.w + t.l) - 0.5) * 30 : 0) }))
      .sort((a, b) => a.s - b.s).map(x => x.tid);
    const n = ranks.indexOf(pk.orig) + 1;
    const yearsOut = pk.season - st.season;
    let v = pk.round === 1 ? 30 * Math.exp(-(n - 1) / 8) + 1.5 : 0.6;
    if (pk.round === 1 && yearsOut >= 1) v = v * 0.55 + 6 * 0.45; // incertidumbre
    v *= Math.pow(0.92, Math.max(0, yearsOut));
    if (mode === 'rebuild') v *= 1.3; else if (mode === 'contend') v *= 0.75;
    return v;
  };

  // ---------- consultas ----------
  N.roster = (st, tid) => st.players.filter(p => p.tid === tid);
  N.offseason = st => st.phase === 'draft' || st.phase === 'resign' || st.phase === 'fa' || st.phase === 'preseason';
  N.rosterMax = st => N.offseason(st) ? C.offseasonMax : C.rosterMax;

  // Masa salarial de la temporada s: contratos vigentes + dinero muerto + derechos de jugadores pendientes (cap holds)
  N.payroll = (st, tid, s) => {
    s = s ?? st.season;
    let tot = 0;
    for (const p of st.players) {
      if (p.tid !== tid) continue;
      if (p.contract.exp >= s && !(p.contract.start > s)) tot += p.contract.amt;
      else if (p.ext && s > p.contract.exp && s <= p.ext.exp) tot += p.ext.amt;
    }
    for (const d of st.dead) if (d.tid === tid && d.from <= s && d.exp >= s) tot += d.amt;
    if (s === st.season && (st.phase === 'resign' || st.phase === 'fa')) tot += N.capHolds(st, tid);
    return tot;
  };
  N.capHolds = (st, tid) => {
    let t = 0;
    for (const p of st.players) if (p.bird === tid && p.tid !== tid && p.holdAmt) t += p.holdAmt;
    return t;
  };
  N.salaryIn = (p, s) => {
    if (p.contract.exp >= s && !(p.contract.start > s)) return p.contract.amt;
    if (p.ext && s > p.contract.exp && s <= p.ext.exp) return p.ext.amt;
    return 0;
  };

  N.taxBill = (st, tid) => {
    const c = N.capFor(st.season);
    let over = N.payroll(st, tid) - c.tax;
    if (over <= 0) return 0;
    let bill = 0, i = 0;
    while (over > 0) {
      const chunk = Math.min(5000 * c.g, over);
      const rate = i < 4 ? C.taxRates[i] : C.taxRates[3] + 0.5 * (i - 3);
      bill += chunk * rate; over -= chunk; i++;
    }
    return Math.round(bill);
  };

  N.capStatus = (st, tid, pay) => {
    const c = N.capFor(st.season);
    pay = pay ?? N.payroll(st, tid);
    if (pay > c.apron2) return { k: 'apron2', label: 'Sobre el 2º apron' };
    if (pay > c.apron1) return { k: 'apron1', label: 'Sobre el 1er apron' };
    if (pay > c.tax) return { k: 'tax', label: 'Paga impuesto de lujo' };
    if (pay > c.cap) return { k: 'over', label: 'Sobre el tope' };
    return { k: 'under', label: 'Con espacio salarial' };
  };

  // ---------- fichajes ----------
  // Devuelve {ok, via, max, msg}: vía por la que el equipo puede fichar a p por amt durante 'years'.
  N.signCheck = (st, tid, p, amt, years) => {
    const t = st.teams[tid], s = N.contractStart(st), c = N.capFor(s);
    const n = N.roster(st, tid).length;
    if (n >= N.rosterMax(st)) return { ok: false, msg: 'La plantilla está llena (' + n + '/' + N.rosterMax(st) + ').' };
    const mn = N.minSalary(p.yrs, s), mx = N.maxSalary(p.yrs, s);
    if (amt < mn) return { ok: false, msg: 'Por debajo del mínimo de su experiencia (' + N.money(mn) + ').' };
    if (amt > mx) return { ok: false, msg: 'Supera el contrato máximo (' + N.money(mx) + ').' };
    const own = p.bird === tid;
    if (years < 1 || years > (own ? 5 : 4)) return { ok: false, msg: own ? 'Con derechos Bird: de 1 a 5 años.' : 'De 1 a 4 años (5 solo con derechos Bird).' };
    let pay = N.payroll(st, tid, s);
    if (own && p.holdAmt && s === st.season) pay -= p.holdAmt;
    const after = pay + amt;
    if (t.hardCap && after > c.apron1) return { ok: false, msg: 'Tenéis hard cap en el 1er apron por usar la MLE completa.' };
    if (own) {
      if (p.birdLvl === 'full') return { ok: true, via: 'Derechos Bird' };
      const lim = p.birdLvl === 'early' ? Math.max(Math.round(p.prevAmt * 1.75), Math.round(c.cap * 0.105)) : Math.round(Math.max(p.prevAmt, mn) * 1.2);
      if (amt <= lim) return { ok: true, via: p.birdLvl === 'early' ? 'Early Bird' : 'Non-Bird' };
    }
    if (after <= c.cap) return { ok: true, via: 'Espacio salarial' };
    if (amt <= mn && years <= 2) return { ok: true, via: 'Contrato mínimo' };
    const ex = N.exceptions(s);
    const used = t.mleUsed || 0;
    if (pay <= c.cap && amt <= ex.room - used && years <= 3) return { ok: true, via: 'Room exception', mle: 'room' };
    if (after <= c.apron1 && amt <= ex.nt - used && years <= 4 && t.mleType !== 't') return { ok: true, via: 'MLE (no contribuyente)', mle: 'nt', hard: true };
    if (after <= c.apron2 && amt <= ex.t - used && years <= 2 && t.mleType !== 'nt') return { ok: true, via: 'MLE de contribuyente', mle: 't' };
    const room = c.cap - pay;
    const opts = [];
    if (room > 0) opts.push('espacio de ' + N.money(room));
    if (after <= c.apron1 && t.mleType !== 't') opts.push('MLE hasta ' + N.money(ex.nt - used));
    else if (after <= c.apron2 && t.mleType !== 'nt') opts.push('MLE de contribuyente hasta ' + N.money(ex.t - used));
    opts.push('mínimo (' + N.money(mn) + ', máx. 2 años)');
    return { ok: false, msg: 'Sin vía salarial. Podéis ofrecer: ' + opts.join(', ') + '.' };
  };
  N.contractStart = st => st.season; // en fase de renovación la temporada ya ha avanzado

  N.applySign = (st, tid, p, amt, years, chk) => {
    const t = st.teams[tid];
    const s = N.contractStart(st);
    if (chk && chk.mle) { t.mleUsed = (t.mleUsed || 0) + amt; t.mleType = chk.mle; if (chk.hard) t.hardCap = true; }
    const own = p.bird === tid;
    p.tid = tid; p.contract = { amt, exp: s + years - 1 };
    if (!own) p.yrsTeam = 0;
    p.bird = null; p.holdAmt = 0; p.birdLvl = null;
    p.noTrade = st.phase === 'regular' ? st.day + 30 : 45;
    p.noTradeSeason = s;
    p.signedDay = st.day;
  };

  // Despedir: el salario restante queda como dinero muerto (opción de estirarlo: 2×años+1)
  N.waive = (st, p, stretch) => {
    const s = st.season;
    const startS = N.offseason(st) && st.phase !== 'draft' ? s : s;
    const years = p.contract.exp - startS + 1;
    if (years > 0 && p.contract.amt > 0) {
      if (stretch && years >= 1) {
        const n = years * 2 + 1;
        st.dead.push({ tid: p.tid, amt: Math.round(p.contract.amt * years / n), from: startS, exp: startS + n - 1, name: N.name(p) });
      } else st.dead.push({ tid: p.tid, amt: p.contract.amt, from: startS, exp: p.contract.exp, name: N.name(p) });
    }
    const old = p.tid;
    p.tid = -1; p.bird = null; p.holdAmt = 0; p.yrsTeam = 0;
    p.contract = { amt: 0, exp: s };
    p.dem = N.demand(st, p);
    return old;
  };

  // ---------- traspasos ----------
  // side: {tid, pids:[], picks:[ids]}
  N.tradeSalary = (st, pids) => pids.reduce((s, id) => s + N.P(st, id).contract.amt, 0);
  N.P = (st, id) => st.pmap[id] || (st.pmap[id] = st.players.find(p => p.pid === id));

  N.tradeCheck = (st, A, B) => {
    const errs = [];
    if (st.phase === 'playoffs') errs.push('No se puede traspasar durante los playoffs.');
    if (st.phase === 'regular' && st.day > st.deadline) errs.push('Ha pasado la fecha límite de traspasos.');
    if (!A.pids.length && !A.picks.length && !B.pids.length && !B.picks.length) errs.push('El traspaso está vacío.');
    const c = N.capFor(st.season);
    const info = {};
    for (const [X, Y] of [[A, B], [B, A]]) {
      const t = st.teams[X.tid];
      const out = N.tradeSalary(st, X.pids), inn = N.tradeSalary(st, Y.pids);
      const pay = N.payroll(st, X.tid), after = pay - out + inn;
      const n = N.roster(st, X.tid).length - X.pids.length + Y.pids.length;
      let rule = '', ok = true;
      if (after <= c.cap) rule = 'Queda bajo el tope: sin límite de salario entrante.';
      else if (after > c.apron2) {
        ok = inn <= out && (X.pids.length <= 1 || inn <= Math.max(0, ...X.pids.map(id => N.P(st, id).contract.amt)));
        rule = '2º apron: no puede recibir más salario del que envía ni sumar contratos.';
      } else if (after > c.apron1) {
        ok = inn <= out; rule = '1er apron: el salario entrante no puede superar el 100% del saliente.';
      } else {
        const lim = out <= 7500 ? 2 * out + 250 : out <= 29000 ? out + 7500 : Math.round(out * 1.25) + 250;
        ok = inn <= lim; rule = 'Puede recibir hasta ' + N.money(lim) + ' (regla 200%/+7,5M/125%).';
      }
      if (t.hardCap && after > c.apron1) { ok = false; rule = 'Hard cap en el 1er apron (usó la MLE completa).'; }
      if (!ok) errs.push(t.abbr + ': ' + rule + ' Entra ' + N.money(inn) + ', sale ' + N.money(out) + '.');
      if (n > N.rosterMax(st)) errs.push(t.abbr + ' tendría ' + n + ' jugadores (máx. ' + N.rosterMax(st) + ').');
      if (!N.offseason(st) && n < 12) errs.push(t.abbr + ' se quedaría con ' + n + ' jugadores (mín. 12 tras un traspaso).');
      for (const id of X.pids) {
        const p = N.P(st, id);
        if (p.noTradeSeason === st.season && st.phase === 'regular' && st.day < p.noTrade) errs.push(N.name(p) + ' fichó hace poco: no traspasable hasta el día ' + p.noTrade + '.');
        if (p.noTradeSeason === st.season && N.offseason(st) && st.phase !== 'draft') errs.push(N.name(p) + ' acaba de firmar: no traspasable hasta mediados de diciembre.');
      }
      info[X.tid] = { out, inn, pay, after, rule, ok, n };
    }
    return { ok: !errs.length, errs, info };
  };

  N.tradeEval = (st, aiTid, give, get) => {
    // give: activos que entrega el equipo IA; get: los que recibe
    const mode = N.teamMode(st, aiTid);
    const val = s => s.pids.reduce((a, id) => a + N.playerValue(st, N.P(st, id), mode), 0) +
      s.picks.reduce((a, id) => a + N.pickValue(st, st.picks.find(k => k.id === id), mode), 0);
    const vGive = val(give), vGet = val(get);
    // penaliza recibir más jugadores de los que caben bien
    const extra = Math.max(0, get.pids.length - give.pids.length);
    const diff = vGet - vGive - extra * 0.8 - (st.difficulty || 1) * 1.5;
    return { vGive, vGet, diff, mode, ok: diff >= 0 };
  };

  N.execTrade = (st, A, B) => {
    for (const [X, Y] of [[A, B], [B, A]]) {
      for (const id of X.pids) { const p = N.P(st, id); p.tid = Y.tid; p.yrsTeam = 0; p.bird = null; p.birdLvl = null; }
      for (const id of X.picks) { const k = st.picks.find(q => q.id === id); k.tid = Y.tid; }
    }
    for (const t of [A.tid, B.tid]) {
      const tm = st.teams[t];
      tm.rotation = tm.rotation.filter(id => N.P(st, id).tid === t);
      if (t !== st.user) N.autoRotation(st, t);
      else N.fixRotation(st, t);
    }
  };

  // ---------- rotaciones ----------
  N.DEF_MIN = [35, 34, 33, 31, 29, 24, 20, 15, 11, 8, 0, 0, 0, 0, 0];
  N.autoRotation = (st, tid) => {
    const ros = N.roster(st, tid).filter(p => !p.inj).sort((a, b) => b.ovr - a.ovr);
    const inj = N.roster(st, tid).filter(p => p.inj);
    const starters = [];
    const take = f => { const i = ros.findIndex(f); if (i >= 0) starters.push(ros.splice(i, 1)[0]); };
    take(p => p.pos === 'B' || p.pos === 'E');
    take(p => p.pos === 'B' || p.pos === 'E' || p.pos === 'A');
    take(p => p.pos === 'A' || p.pos === 'AP');
    take(p => p.pos === 'AP' || p.pos === 'P');
    take(p => p.pos === 'P' || p.pos === 'AP');
    while (starters.length < 5 && ros.length) starters.push(ros.shift());
    const order = starters.concat(ros, inj);
    const t = st.teams[tid];
    t.rotation = order.map(p => p.pid);
    t.minutes = {};
    order.forEach((p, i) => { t.minutes[p.pid] = p.inj ? 0 : N.DEF_MIN[i] || 0; });
  };
  N.fixRotation = (st, tid) => {
    const t = st.teams[tid];
    const ids = N.roster(st, tid).map(p => p.pid);
    t.rotation = t.rotation.filter(id => ids.includes(id));
    for (const id of ids) if (!t.rotation.includes(id)) { t.rotation.push(id); t.minutes[id] = t.minutes[id] || 0; }
  };

  // ---------- creación de liga ----------
  N.newLeague = (userTid, difficulty) => {
    const st = {
      v: 1, season: N.BASE_SEASON, phase: 'preseason', day: 0, user: userTid, difficulty: difficulty ?? 1,
      nextPid: 1, nextPickId: 1, players: [], teams: [], picks: [], dead: [], sched: [], news: [], inbox: [],
      history: [], boxes: [], po: null, draft: null, faDay: 0, deadline: 0, pmap: {}, board: 60, view: 'home', msgSeq: 1
    };
    st.teams = N.TEAMS.map((t, i) => ({
      tid: i, city: t[0], name: t[1], abbr: t[2], conf: t[3], div: t[4], pop: t[5],
      w: 0, l: 0, hw: 0, hl: 0, strk: 0, rotation: [], minutes: {},
      strat: { pace: 'normal', three: 'normal', def: 'hombre', inside: 'normal', focus: null },
      cash: 40000 + Math.round(t[5] * 3000), rev: 0, exp: 0, ticket: 95 + Math.round(t[5] * 4), hype: 50, mleUsed: 0, mleType: null, hardCap: false
    }));
    // calidad: cada equipo recibe una "estrella" y un reparto variable
    const tiers = [15.7, 14.3, 13.6, 12.9, 12.4, 11.9, 11.3, 10.8, 10.3, 9.9, 9.5, 9.1, 8.7, 8.3];
    const strength = R.shuffle(st.teams.map((_, i) => (i - 14.5) / 14.5 * 0.9));
    for (const t of st.teams) {
      const posSeq = R.shuffle(['B', 'E', 'A', 'AP', 'P']).concat(R.shuffle(['B', 'E', 'A', 'AP', 'P']), R.shuffle(N.POS).slice(0, 4));
      tiers.forEach((q, i) => {
        const age = i === 0 ? R.int(23, 31) : R.int(20, 34);
        const p = N.genPlayer(st, q + strength[t.tid] + R.gauss() * 0.5, age, posSeq[i]);
        N.giveInitialContract(st, p, t.tid);
        st.players.push(p);
      });
      // ajusta la masa salarial a un rango realista (entre 85% del tope y el umbral del impuesto)
      const c = N.capFor(st.season), pay = N.payroll(st, t.tid);
      const target = clamp(pay, c.cap * 0.86, c.tax * (R.f() < 0.25 ? 1.06 : 0.99));
      const k = target / pay;
      for (const p of N.roster(st, t.tid)) p.contract.amt = clamp(Math.round(p.contract.amt * k / 10) * 10, N.minSalary(p.yrs, st.season), N.maxSalary(p.yrs, st.season));
    }
    // agentes libres iniciales
    for (let i = 0; i < 45; i++) {
      const p = N.genPlayer(st, 8 + R.f() * 2.6, R.int(22, 35));
      p.dem = N.demand(st, p);
      st.players.push(p);
    }
    for (let s = st.season + 1; s <= st.season + 3; s++) N.makePicks(st, s);
    N.makeDraftClass(st, st.season + 1);
    st.teams.forEach(t => N.autoRotation(st, t.tid));
    st.pmap = {};
    return st;
  };
  N.giveInitialContract = (st, p, tid) => {
    p.tid = tid;
    const fair = N.fairSalary(N.adjOvr(p), st.season);
    let amt = fair * (0.75 + R.f() * 0.6);
    if (p.yrs <= 3 && R.f() < 0.6) amt = N.rookieScale(R.int(1, 30), st.season); // contrato de rookie
    amt = clamp(Math.round(amt / 10) * 10, N.minSalary(p.yrs, st.season), N.maxSalary(p.yrs, st.season));
    p.contract = { amt, exp: st.season + R.int(0, 3) };
    p.yrsTeam = R.int(0, Math.min(5, p.yrs));
  };
  N.makePicks = (st, s) => {
    for (const t of st.teams) for (const round of [1, 2]) {
      if (!st.picks.some(k => k.season === s && k.orig === t.tid && k.round === round))
        st.picks.push({ id: st.nextPickId++, season: s, round, orig: t.tid, tid: t.tid });
    }
  };
  N.makeDraftClass = (st, s) => {
    for (let i = 0; i < 75; i++) {
      const age = R.int(19, 22);
      const q = 6.5 + R.f() * 3.6 + (R.f() < 0.1 ? 1.8 : 0);
      const p = N.genPlayer(st, q, age);
      p.tid = -2; p.draftYear = s; p.yrs = 0;
      p.pot = Math.max(p.ovr, p.pot + 3 + (R.f() < 0.15 ? R.int(4, 10) : 0));
      p.scout = { ovr: p.ovr + R.int(-4, 4), pot: p.pot + R.int(-7, 7) };
      st.players.push(p);
    }
  };
  N.pickLabel = (st, k) => {
    const t = st.teams[k.orig];
    return N.seasonLabel(k.season - 1).slice(0, 4).replace(/.*/, String(k.season)) + ' ' + (k.round === 1 ? '1ª ronda' : '2ª ronda') + (k.orig !== k.tid ? ' (de ' + t.abbr + ')' : '');
  };
})(typeof window !== 'undefined' ? window : globalThis);
