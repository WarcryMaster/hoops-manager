// Temporada: calendario, jornadas, playoffs, draft, renovaciones, agencia libre e IA de los despachos.
(function (G) {
  const N = G.NBA, R = N.R, C = N.CBA, clamp = N.clamp;

  N.news = (st, text, tid) => { st.news.unshift({ s: st.season, d: st.day, ph: st.phase, t: text, tid: tid ?? null }); if (st.news.length > 300) st.news.length = 300; };
  N.mail = (st, m) => { m.id = st.msgSeq++; m.s = st.season; m.d = st.day; m.ph = st.phase; m.read = false; st.inbox.unshift(m); if (st.inbox.length > 120) st.inbox.length = 120; };

  N.dateOf = (st, day) => {
    const d = new Date(st.season, 9, 21 + day);
    return d.getDate() + ' ' + ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][d.getMonth()] + ' ' + d.getFullYear();
  };

  // ---------- calendario: 82 partidos (4 vs 10 rivales de conferencia, 3 vs 4, 2 vs la otra conferencia) ----------
  N.makeSchedule = st => {
    const games = [];
    const conf = c => st.teams.filter(t => t.conf === c).map(t => t.tid);
    for (const c of ['E', 'W']) {
      const ids = R.shuffle(conf(c));
      for (let i = 0; i < 15; i++) for (let j = i + 1; j < 15; j++) {
        const dist = Math.min(j - i, 15 - (j - i));
        const n = dist <= 2 ? 3 : 4;
        for (let k = 0; k < n; k++) games.push(k % 2 ? [ids[i], ids[j]] : [ids[j], ids[i]]);
        if (n === 3 && R.f() < 0.5) { const g = games[games.length - 1]; games[games.length - 1] = [g[1], g[0]]; }
      }
    }
    for (const e of conf('E')) for (const w of conf('W')) { games.push([e, w]); games.push([w, e]); }
    R.shuffle(games);
    const days = []; const busy = [];
    for (const g of games) {
      let d = 0;
      while (true) {
        if (!days[d]) { days[d] = []; busy[d] = new Set(); }
        const prev = busy[d - 1];
        if (days[d].length < 8 && !busy[d].has(g[0]) && !busy[d].has(g[1]) && !(prev && prev.has(g[0]) && prev.has(g[1]) && R.f() < 0.7)) break;
        d++;
      }
      days[d].push({ h: g[0], a: g[1], hs: null, as: null });
      busy[d].add(g[0]); busy[d].add(g[1]);
    }
    st.sched = days;
    st.deadline = Math.round(days.length * C.tradeDeadlinePct);
  };

  // ---------- jugar partidos ----------
  N.recordGame = (st, res, playoff, game) => {
    const H = st.teams[res.h], A = st.teams[res.a];
    const hw = res.hs > res.as;
    if (!playoff) {
      if (hw) { H.w++; H.hw++; A.l++; } else { A.w++; H.l++; H.hl++; }
      H.strk = hw ? Math.max(1, H.strk + 1) : Math.min(-1, H.strk - 1);
      A.strk = !hw ? Math.max(1, A.strk + 1) : Math.min(-1, A.strk - 1);
    }
    res.box.forEach((side, si) => {
      const tid = si ? res.a : res.h;
      for (const b of side) {
        const p = N.P(st, b.pid);
        if (!p) continue;
        const S = playoff ? p.pstats : p.stats;
        if (b.min > 0) { S.gp++; if (b.gs) S.gs++; }
        for (const k of ['min', 'pts', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'orb', 'drb', 'ast', 'stl', 'blk', 'tov', 'pf', 'pm']) S[k] = (S[k] || 0) + (b[k] || 0);
        // lesiones
        if (b.min > 0 && R.f() < 0.0042 * (1 + b.min / 40) * (p.age > 31 ? 1.3 : 1)) {
          const g = R.f() < 0.6 ? R.int(1, 5) : R.f() < 0.8 ? R.int(6, 15) : R.int(16, 45);
          p.inj = g;
          p.injName = R.pick(g <= 5 ? ['Esguince de tobillo', 'Molestias en la espalda', 'Contusión en la rodilla', 'Gripe'] : g <= 15 ? ['Distensión en el isquiotibial', 'Esguince de rodilla', 'Fractura de dedo'] : ['Rotura de menisco', 'Fractura en el pie', 'Lesión de ligamento']);
          N.news(st, N.name(p) + ' (' + st.teams[tid].abbr + ') se lesiona: ' + p.injName.toLowerCase() + ', ' + g + ' partido' + (g > 1 ? 's' : '') + ' de baja.', tid);
          if (tid === st.user) N.mail(st, { k: 'med', t: 'Parte médico: ' + N.name(p), b: p.injName + '. Baja estimada: ' + g + ' partidos.' });
        }
      }
    });
    // totales por equipo, propios (t) y del rival (o), separados en fase regular (r) y playoffs (p)
    const tot = res.box.map(side => { const s = N.emptyStats(); for (const b of side) for (const k in s) s[k] += b[k] || 0; s.gp = 1; s.gs = 0; s.pm = 0; return s; });
    [H, A].forEach((t, si) => {
      const ph = playoff ? 'p' : 'r';
      if (!t.tst) t.tst = {};
      if (!t.tst[ph]) t.tst[ph] = { t: N.emptyStats(), o: N.emptyStats(), w: 0 };
      const T = t.tst[ph];
      for (const k in T.t) { T.t[k] += tot[si][k] || 0; T.o[k] += tot[1 - si][k] || 0; }
      if (tot[si].pts > tot[1 - si].pts) T.w++;
    });
    // finanzas: ingresos de taquilla del local
    if (!playoff || true) {
      const priceF = clamp(1 - (H.ticket - (95 + Math.round(H.pop * 4))) * 0.004, 0.55, 1.1);
      const att = Math.round(clamp((14500 + H.pop * 350 + (H.hype - 50) * 60 + R.gauss() * 500) * priceF, 9000, 20500));
      const gate = Math.round(att * H.ticket * (playoff ? 1.6 : 1) / 1000);
      const extra = Math.round((900 + H.pop * 120) * (playoff ? 1.5 : 1));
      H.rev += gate + extra; H.cash += gate + extra;
      res.att = att;
    }
    for (const t of [H, A]) {
      t.hype = clamp(t.hype + ((t === H) === hw ? 0.35 : -0.3), 0, 100);
      for (const p of N.roster(st, t.tid)) if (p.inj > 0) { p.inj--; if (!p.inj && t.tid === st.user) N.mail(st, { k: 'med', t: N.name(p) + ' recibe el alta', b: 'Ya está disponible para jugar.' }); }
    }
    if (res.h === st.user || res.a === st.user) {
      st.boxes.unshift({ s: st.season, d: st.day, po: !!playoff, ...res, log: game && game.log ? game.log : null });
      if (st.boxes.length > 12) st.boxes.length = 12;
      st.boxes.forEach((b, i) => { if (i > 2) b.log = null; });
    }
  };

  N.playGame = (st, h, a, playoff) => {
    const g = new N.Game(st, h, a, {}).run();
    const r = g.result();
    N.recordGame(st, r, playoff, null);
    return r;
  };

  // Avanza un día. live: resultado de partido del usuario ya jugado en directo (opcional)
  N.simDay = (st, liveRes) => {
    if (st.phase === 'regular') {
      const games = st.sched[st.day] || [];
      for (const g of games) {
        if (g.hs !== null) continue;
        let r;
        if (liveRes && (g.h === st.user || g.a === st.user)) { r = liveRes.res; N.recordGame(st, r, false, liveRes.game); }
        else r = N.playGame(st, g.h, g.a, false);
        g.hs = r.hs; g.as = r.as; g.ot = r.ot;
      }
      // salarios del día
      const days = st.sched.length;
      for (const t of st.teams) { const c = Math.round(N.payroll(st, t.tid) / days); t.exp += c; t.cash -= c; const tv = Math.round(C.tvMoney * N.capFor(st.season).g / days); t.rev += tv; t.cash += tv; }
      N.aiDaily(st);
      st.day++;
      if (st.day === st.deadline) N.news(st, 'Hoy es el último día para hacer traspasos.');
      if (st.day >= st.sched.length) N.endRegularSeason(st);
    } else if (st.phase === 'playoffs') {
      N.playoffDay(st, liveRes);
    } else if (st.phase === 'fa') {
      N.faDay(st);
    }
  };

  N.userGameToday = st => {
    if (st.phase === 'regular') return (st.sched[st.day] || []).find(g => (g.h === st.user || g.a === st.user) && g.hs === null) || null;
    if (st.phase === 'playoffs' && st.po) {
      const s = st.po.series.find(x => !x.done && (x.hi === st.user || x.lo === st.user));
      if (s) { const h = N.seriesHome(s); return { h, a: h === s.hi ? s.lo : s.hi, series: s }; }
    }
    return null;
  };

  // ---------- IA diaria ----------
  N.aiDaily = st => {
    for (const t of st.teams) {
      if (t.tid === st.user) continue;
      const ros = N.roster(st, t.tid);
      const healthy = ros.filter(p => !p.inj).length;
      if (ros.length < 13 || (healthy < 10 && ros.length < 15)) N.aiSignCheap(st, t.tid);
      while (N.roster(st, t.tid).length > 15) N.aiCut(st, t.tid);
      N.autoRotation(st, t.tid);
    }
    for (const p of st.players) if (p.tid === -1 && p.dem) p.dem.amt = Math.max(N.minSalary(p.yrs, st.season), Math.round(p.dem.amt * 0.99 / 10) * 10);
    if (st.phase === 'regular' && st.day < st.deadline) {
      if (R.f() < 0.12) N.aiAiTrade(st);
      if (R.f() < 0.06) N.aiOfferToUser(st);
    }
  };
  N.aiSignCheap = (st, tid) => {
    const fas = st.players.filter(p => p.tid === -1).sort((a, b) => b.ovr - a.ovr);
    for (const p of fas) {
      const amt = N.minSalary(p.yrs, st.season);
      const chk = N.signCheck(st, tid, p, amt, 1);
      if (chk.ok) { N.applySign(st, tid, p, amt, 1, chk); N.news(st, st.teams[tid].abbr + ' firma a ' + N.name(p) + ' con un contrato mínimo.', tid); return true; }
    }
    return false;
  };
  N.aiCut = (st, tid) => {
    const ros = N.roster(st, tid).sort((a, b) => N.playerValue(st, a) - N.playerValue(st, b));
    const p = ros.find(x => x.contract.amt <= N.minSalary(10, st.season) * 1.5) || ros[0];
    N.waive(st, p, false);
    N.news(st, st.teams[tid].abbr + ' corta a ' + N.name(p) + '.', tid);
  };

  // traspaso entre dos equipos de la IA: intercambio 1x1 o 2x1 de salario compatible
  N.aiAiTrade = st => {
    const ai = st.teams.filter(t => t.tid !== st.user);
    for (let tries = 0; tries < 30; tries++) {
      const A = R.pick(ai), B = R.pick(ai);
      if (A === B) continue;
      const ra = N.roster(st, A.tid).filter(p => !p.inj), rb = N.roster(st, B.tid).filter(p => !p.inj);
      const pa = R.pick(ra), pb = R.pick(rb);
      if (!pa || !pb) continue;
      const sa = { tid: A.tid, pids: [pa.pid], picks: [] }, sb = { tid: B.tid, pids: [pb.pid], picks: [] };
      if (R.f() < 0.4) { const k = st.picks.find(x => x.tid === B.tid && x.round === 2); if (k) sb.picks.push(k.id); }
      const chk = N.tradeCheck(st, sa, sb);
      if (!chk.ok) continue;
      const ea = N.tradeEval(st, A.tid, sa, sb), eb = N.tradeEval(st, B.tid, sb, sa);
      if (ea.diff > -1 && eb.diff > -1) {
        N.execTrade(st, sa, sb);
        N.news(st, 'Traspaso: ' + A.abbr + ' envía a ' + N.name(pa) + ' a ' + B.abbr + ' a cambio de ' + N.name(pb) + (sb.picks.length ? ' y una 2ª ronda' : '') + '.', A.tid);
        return true;
      }
    }
    return false;
  };

  // un equipo de la IA ofrece un traspaso al usuario
  N.aiOfferToUser = st => {
    const mine = N.roster(st, st.user).filter(p => !p.inj && !(p.noTradeSeason === st.season && st.day < p.noTrade));
    if (!mine.length) return;
    for (let tries = 0; tries < 40; tries++) {
      const target = R.wpick(mine, p => N.playerValue(st, p) + 2);
      const T = R.pick(st.teams.filter(t => t.tid !== st.user));
      const mode = N.teamMode(st, T.tid);
      const theirs = R.shuffle(N.roster(st, T.tid).filter(p => !(p.noTradeSeason === st.season && st.day < p.noTrade)));
      const give = { tid: T.tid, pids: [], picks: [] };
      const get = { tid: st.user, pids: [target.pid], picks: [] };
      const want = N.playerValue(st, target, N.teamMode(st, st.user));
      let val = 0;
      for (const p of theirs) {
        if (give.pids.length >= 3) break;
        const v = N.playerValue(st, p, mode);
        if (val + v > want * 1.25) continue;
        give.pids.push(p.pid); val += v;
        if (val >= want * 0.9) break;
      }
      if (val < want * 0.8) {
        const k = st.picks.find(x => x.tid === T.tid && x.round === 1 && !give.picks.includes(x.id));
        if (k) give.picks.push(k.id);
      }
      if (!give.pids.length) continue;
      const chk = N.tradeCheck(st, give, get);
      if (!chk.ok) continue;
      const ev = N.tradeEval(st, T.tid, give, get);
      if (ev.diff < -2) continue;
      const desc = give.pids.map(id => N.name(N.P(st, id))).concat(give.picks.map(id => N.pickName(st, st.picks.find(k => k.id === id))));
      N.mail(st, { k: 'offer', t: T.city + ' ' + T.name + ' pregunta por ' + N.name(target), b: 'Ofrecen ' + desc.join(', ') + ' a cambio de ' + N.name(target) + '.', give, get, open: true });
      return true;
    }
  };
  N.pickName = (st, k) => k.season + ' ' + (k.round === 1 ? '1ª ronda' : '2ª ronda') + ' de ' + st.teams[k.orig].abbr;

  // ---------- fin de liga regular y playoffs ----------
  N.standings = (st, conf) => st.teams.filter(t => !conf || t.conf === conf).slice()
    .sort((a, b) => (b.w / Math.max(1, b.w + b.l)) - (a.w / Math.max(1, a.w + a.l)) || b.w - a.w || N.teamStrength(st, b.tid) - N.teamStrength(st, a.tid));

  N.endRegularSeason = st => {
    // impuesto de lujo y suelo salarial
    const c = N.capFor(st.season);
    for (const t of st.teams) {
      const tax = N.taxBill(st, t.tid);
      if (tax) { t.cash -= tax; t.exp += tax; t.taxPaid = tax; N.news(st, t.abbr + ' paga ' + N.money(tax) + ' de impuesto de lujo.', t.tid); }
      const floor = c.cap * C.minFloor, pay = N.payroll(st, t.tid);
      if (pay < floor) { t.cash -= floor - pay; t.exp += floor - pay; }
    }
    st.phase = 'playoffs';
    st.po = { stage: 'pi1', series: [], seeds: {}, round: 0 };
    for (const conf of ['E', 'W']) {
      const s = N.standings(st, conf);
      st.po.seeds[conf] = s.map(t => t.tid);
      st.po.series.push(N.mkSeries(conf, s[6].tid, s[7].tid, 7, 8, 1, 'pi78'), N.mkSeries(conf, s[8].tid, s[9].tid, 9, 10, 1, 'pi910'));
    }
    N.awards(st);
    N.news(st, 'Termina la fase regular. Comienza el play-in.');
    const u = st.teams[st.user];
    const rank = st.po.seeds[u.conf].indexOf(st.user) + 1;
    N.mail(st, { k: 'board', t: 'Fin de la fase regular', b: 'Terminamos ' + u.w + '-' + u.l + ', ' + rank + 'º de la conferencia ' + (u.conf === 'E' ? 'Este' : 'Oeste') + '. ' + (rank <= 6 ? 'Estamos en playoffs.' : rank <= 10 ? 'Jugaremos el play-in.' : 'No hemos llegado a la postemporada.') });
  };
  N.mkSeries = (conf, hi, lo, sh, sl, best, tag) => ({ conf, hi, lo, sh, sl, wh: 0, wl: 0, best, tag, done: false, winner: null, games: [] });
  N.seriesHome = s => { const g = s.wh + s.wl; return s.best === 1 ? s.hi : [0, 1, 4, 6].includes(g) ? s.hi : s.lo; };

  N.playoffDay = (st, liveRes) => {
    const po = st.po;
    for (const s of po.series) {
      if (s.done) continue;
      const h = N.seriesHome(s), a = h === s.hi ? s.lo : s.hi;
      let r;
      if (liveRes && (h === st.user || a === st.user)) { r = liveRes.res; N.recordGame(st, r, true, liveRes.game); }
      else r = N.playGame(st, h, a, true);
      const w = r.hs > r.as ? h : a;
      if (w === s.hi) s.wh++; else s.wl++;
      s.games.push([h, r.hs, a, r.as]);
      const need = Math.ceil(s.best / 2);
      if (s.wh >= need || s.wl >= need) {
        s.done = true; s.winner = s.wh >= need ? s.hi : s.lo; s.loser = s.winner === s.hi ? s.lo : s.hi;
        const W = st.teams[s.winner], L = st.teams[s.loser];
        N.news(st, s.best === 1 ? 'Play-in: ' + W.abbr + ' vence a ' + L.abbr + '.' : W.city + ' ' + W.name + ' elimina a ' + L.abbr + ' (' + Math.max(s.wh, s.wl) + '-' + Math.min(s.wh, s.wl) + ').', s.winner);
      }
    }
    for (const t of st.teams) for (const p of N.roster(st, t.tid)) if (p.inj > 0 && !po.series.some(s => !s.done && (s.hi === t.tid || s.lo === t.tid))) p.inj = Math.max(0, p.inj - 1);
    st.day++;
    if (po.series.every(s => s.done)) N.nextStage(st);
  };
  N.nextStage = st => {
    const po = st.po, prev = po.series;
    if (!po.history) po.history = [];
    po.history.push(...prev);
    const by = (conf, tag) => prev.find(s => s.conf === conf && s.tag === tag);
    po.series = [];
    if (po.stage === 'pi1') {
      for (const conf of ['E', 'W']) {
        const a = by(conf, 'pi78'), b = by(conf, 'pi910');
        po.seeds[conf + '7'] = a.winner;
        po.series.push(N.mkSeries(conf, a.loser, b.winner, 8, 9, 1, 'pi8'));
      }
      po.stage = 'pi2';
    } else if (po.stage === 'pi2') {
      for (const conf of ['E', 'W']) {
        const s = po.seeds[conf], seven = po.seeds[conf + '7'], eight = by(conf, 'pi8').winner;
        const seed = [null, s[0], s[1], s[2], s[3], s[4], s[5], seven, eight];
        po.bracket = po.bracket || {};
        po.bracket[conf] = seed;
        po.series.push(N.mkSeries(conf, seed[1], seed[8], 1, 8, 7, 'a'), N.mkSeries(conf, seed[4], seed[5], 4, 5, 7, 'b'), N.mkSeries(conf, seed[3], seed[6], 3, 6, 7, 'c'), N.mkSeries(conf, seed[2], seed[7], 2, 7, 7, 'd'));
      }
      po.stage = 'r1';
      N.news(st, 'Arrancan los playoffs.');
    } else if (po.stage === 'r1') {
      for (const conf of ['E', 'W']) {
        const m = (x, y, tag) => { const A = by(conf, x), B = by(conf, y); const [hi, lo] = A.winner === A.hi ? [A, B] : [A, B]; const sa = A.winner === A.hi ? A.sh : A.sl, sb = B.winner === B.hi ? B.sh : B.sl; return sa < sb ? N.mkSeries(conf, A.winner, B.winner, sa, sb, 7, tag) : N.mkSeries(conf, B.winner, A.winner, sb, sa, 7, tag); };
        po.series.push(m('a', 'b', 'e'), m('c', 'd', 'f'));
      }
      po.stage = 'r2';
    } else if (po.stage === 'r2') {
      for (const conf of ['E', 'W']) {
        const A = by(conf, 'e'), B = by(conf, 'f');
        const sa = A.winner === A.hi ? A.sh : A.sl, sb = B.winner === B.hi ? B.sh : B.sl;
        po.series.push(sa <= sb ? N.mkSeries(conf, A.winner, B.winner, sa, sb, 7, 'cf') : N.mkSeries(conf, B.winner, A.winner, sb, sa, 7, 'cf'));
      }
      po.stage = 'r3';
    } else if (po.stage === 'r3') {
      const e = by('E', 'cf').winner, w = by('W', 'cf').winner;
      const pct = t => st.teams[t].w;
      po.series.push(pct(e) >= pct(w) ? N.mkSeries('F', e, w, 1, 1, 7, 'f') : N.mkSeries('F', w, e, 1, 1, 7, 'f'));
      po.stage = 'r4';
      N.news(st, 'Las Finales: ' + st.teams[e].abbr + ' contra ' + st.teams[w].abbr + '.');
    } else if (po.stage === 'r4') {
      const f = prev[0];
      const champ = st.teams[f.winner];
      st.history.unshift({ s: st.season, champ: f.winner, runner: f.loser, score: Math.max(f.wh, f.wl) + '-' + Math.min(f.wh, f.wl), ...(st.awardsNow || {}) });
      N.news(st, '¡' + champ.city + ' ' + champ.name + ' son campeones ' + N.seasonLabel(st.season) + '!', champ.tid);
      N.mail(st, { k: f.winner === st.user ? 'board' : 'news', t: f.winner === st.user ? '¡Somos campeones!' : 'Campeón: ' + champ.city + ' ' + champ.name, b: f.winner === st.user ? 'La junta directiva está eufórica. Gran temporada.' : 'Vencieron a ' + st.teams[f.loser].abbr + ' por ' + st.history[0].score + ' en las Finales.' });
      po.stage = 'done';
      N.endSeasonReview(st);
      N.startDraft(st);
    }
    if (po.stage !== 'done') {
      for (const s of po.series) if (s.hi === st.user || s.lo === st.user) {
        const opp = st.teams[s.hi === st.user ? s.lo : s.hi];
        N.mail(st, { k: 'news', t: (s.best === 1 ? 'Play-in' : 'Playoffs') + ': nos medimos a ' + opp.city + ' ' + opp.name, b: s.best === 1 ? 'Partido único.' : 'Serie al mejor de 7. ' + (s.hi === st.user ? 'Tenemos el factor cancha.' : 'Empezamos fuera de casa.') });
      }
    }
  };

  N.perGame = (S, k) => S.gp ? S[k] / S.gp : 0;
  N.awards = st => {
    const elig = st.players.filter(p => p.tid >= 0 && p.stats.gp >= 50);
    const wp = p => { const t = st.teams[p.tid]; return t.w / Math.max(1, t.w + t.l); };
    const score = p => { const s = p.stats, g = s.gp; return (s.pts + 0.9 * (s.orb + s.drb) + 1.3 * s.ast + 2 * (s.stl + s.blk) - 1.2 * s.tov) / g + wp(p) * 14; };
    const mvp = elig.slice().sort((a, b) => score(b) - score(a))[0];
    const rookies = st.players.filter(p => p.tid >= 0 && p.stats.gp >= 40 && p.draft && p.draft.s === st.season);
    const roy = rookies.sort((a, b) => score(b) - score(a))[0];
    const dpoy = elig.slice().sort((a, b) => (b.stats.stl * 1.2 + b.stats.blk * 1.5 + b.stats.drb * 0.25) / b.stats.gp + wp(b) * 3 - ((a.stats.stl * 1.2 + a.stats.blk * 1.5 + a.stats.drb * 0.25) / a.stats.gp + wp(a) * 3))[0];
    const a = {};
    if (mvp) { a.mvp = { pid: mvp.pid, n: N.name(mvp), t: st.teams[mvp.tid].abbr }; N.news(st, 'MVP de la temporada: ' + N.name(mvp) + ' (' + st.teams[mvp.tid].abbr + ').', mvp.tid); }
    if (roy) { a.roy = { pid: roy.pid, n: N.name(roy), t: st.teams[roy.tid].abbr }; N.news(st, 'Rookie del año: ' + N.name(roy) + '.', roy.tid); }
    if (dpoy) { a.dpoy = { pid: dpoy.pid, n: N.name(dpoy), t: st.teams[dpoy.tid].abbr }; }
    for (const x of [mvp, roy, dpoy]) if (x) { x.awards = x.awards || []; x.awards.push((x === mvp ? 'MVP ' : x === roy ? 'Rookie del año ' : 'Mejor defensor ') + N.seasonLabel(st.season)); }
    st.awardsNow = a;
  };

  N.endSeasonReview = st => {
    const u = st.teams[st.user];
    const exp = st.expectWins ?? 41;
    let delta = (u.w - exp) * 1.1;
    const po = st.po.history || [];
    const rounds = po.filter(s => s.best === 7 && (s.hi === st.user || s.lo === st.user)).length;
    delta += rounds * 4 + (st.history[0] && st.history[0].champ === st.user ? 12 : 0);
    const profit = u.rev - u.exp;
    delta += clamp(profit / 10000, -6, 6);
    st.board = clamp(Math.round(st.board + delta), 0, 100);
    N.mail(st, { k: 'board', t: 'Valoración de la junta directiva', b: 'Objetivo: unas ' + exp + ' victorias. Logrado: ' + u.w + '. Balance económico: ' + N.money(profit) + '. Confianza de la junta: ' + st.board + '/100.' + (st.board < 15 ? ' La junta ha decidido prescindir de ti.' : st.board < 35 ? ' Tu puesto está en peligro.' : '') });
    if (st.board < 15) st.fired = true;
  };

  // ---------- draft ----------
  N.startDraft = st => {
    st.phase = 'draft';
    const ds = st.season + 1;
    const po = st.po;
    const playoffTeams = new Set();
    for (const conf of ['E', 'W']) (po.bracket[conf] || []).forEach(t => t != null && playoffTeams.add(t));
    const rec = st.teams.slice().sort((a, b) => a.w - b.w || R.f() - 0.5);
    const lottery = rec.filter(t => !playoffTeams.has(t.tid));
    const rest = rec.filter(t => playoffTeams.has(t.tid));
    // sorteo: las 4 primeras posiciones
    const pool = lottery.map((t, i) => ({ t, w: C.lottery[i] || 1 }));
    const top = [];
    for (let i = 0; i < 4; i++) {
      const x = R.wpick(pool.filter(q => !top.includes(q.t)), q => q.w);
      top.push(x.t);
    }
    const order1 = top.concat(lottery.filter(t => !top.includes(t)), rest);
    const order2 = rec;
    st.draft = { idx: 0, order: [] };
    const mk = (list, round) => list.forEach((t, i) => {
      const k = st.picks.find(q => q.season === ds && q.round === round && q.orig === t.tid);
      st.draft.order.push({ n: i + 1, round, orig: t.tid, tid: k ? k.tid : t.tid, pick: k ? k.id : null, pid: null });
    });
    mk(order1, 1); mk(order2, 2);
    const jump = top.map((t, i) => (i + 1) + 'º ' + t.abbr + ' (era ' + (lottery.indexOf(t) + 1) + 'º)').join(', ');
    N.news(st, 'Lotería del draft: ' + jump + '.');
    const mine = st.draft.order.filter(o => o.tid === st.user).map(o => (o.round === 1 ? o.n : 30 + o.n) + 'º');
    N.mail(st, { k: 'news', t: 'Resultado de la lotería del draft', b: jump + '. Nuestras elecciones: ' + (mine.join(', ') || 'ninguna') + '.' });
  };
  N.draftPool = st => st.players.filter(p => p.tid === -2 && p.draftYear === st.season + 1);
  N.draftPlayer = (st, pid) => {
    const o = st.draft.order[st.draft.idx];
    const p = N.P(st, pid);
    p.tid = o.tid; p.yrs = 0;
    const s1 = st.season + 1;
    p.draft = { s: s1, n: o.round === 1 ? o.n : 30 + o.n, t: st.teams[o.tid].abbr };
    const amt = o.round === 1 ? N.rookieScale(o.n, s1) : N.minSalary(0, s1);
    p.contract = { amt, exp: s1 + (o.round === 1 ? 3 : 1), rookie: true, start: s1 };
    p.yrsTeam = 0;
    o.pid = pid;
    if (o.pick) st.picks = st.picks.filter(k => k.id !== o.pick);
    st.draft.idx++;
    N.news(st, 'Draft: ' + st.teams[o.tid].abbr + ' elige a ' + N.name(p) + ' (' + p.pos + ') con el número ' + p.draft.n + '.', o.tid);
  };
  N.aiDraftPick = st => {
    const pool = N.draftPool(st);
    const best = pool.sort((a, b) => (b.scout.pot * 0.65 + b.scout.ovr * 0.35 + R.gauss()) - (a.scout.pot * 0.65 + a.scout.ovr * 0.35 + R.gauss()))[0];
    N.draftPlayer(st, best.pid);
  };
  N.draftUntilUser = (st, all) => {
    while (st.draft.idx < st.draft.order.length) {
      const o = st.draft.order[st.draft.idx];
      if (o.tid === st.user && !all) return false;
      if (o.tid === st.user) { N.aiDraftPick(st); continue; }
      N.aiDraftPick(st);
    }
    return true;
  };

  // ---------- cambio de temporada y renovaciones ----------
  // ---------- archivo de temporadas ----------
  // Al cerrar cada temporada se guarda una foto compacta de las estadísticas de todos los jugadores
  // y equipos, para consultarlas después aunque esos jugadores se retiren o desaparezcan de la liga.
  N.STAT_KEYS = ['gp', 'gs', 'min', 'pts', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'orb', 'drb', 'ast', 'stl', 'blk', 'tov', 'pf', 'pm'];
  const packS = S => S && S.gp ? N.STAT_KEYS.map(k => Math.round((S[k] || 0) * 10) / 10) : 0;
  N.unpackS = a => { const S = N.emptyStats(); if (a) N.STAT_KEYS.forEach((k, i) => S[k] = a[i]); return S; };
  N.archiveSeason = st => {
    if (!st.archive) st.archive = [];
    if (st.archive.some(a => a.s === st.season)) return;
    st.archive.unshift({
      s: st.season, user: st.user,
      teams: st.teams.map(t => ({ tid: t.tid, abbr: t.abbr, name: t.city + ' ' + t.name, conf: t.conf, w: t.w, l: t.l, tst: t.tst || null })),
      players: st.players.filter(p => (p.stats && p.stats.gp) || (p.pstats && p.pstats.gp)).map(p => [p.pid, N.name(p), p.tid, p.tid >= 0 ? st.teams[p.tid].abbr : 'AL', p.pos, p.age, packS(p.stats), packS(p.pstats)])
    });
  };

  N.newSeasonRollover = st => {
    const old = st.season;
    N.archiveSeason(st);
    // guardar estadísticas
    for (const p of st.players) {
      if (p.ext) { p.contract = { amt: p.ext.amt, exp: p.ext.exp }; p.ext = null; }
      if (p.stats.gp || p.pstats.gp) p.career.push({ s: old, t: p.tid >= 0 ? st.teams[p.tid].abbr : '-', st: p.stats, po: p.pstats.gp ? p.pstats : null });
      p.stats = N.emptyStats(); p.pstats = N.emptyStats();
    }
    st.season = old + 1;
    st.day = 0; st.sched = []; st.boxes = st.boxes.slice(0, 3);
    // envejecer y progresar
    const changes = [];
    for (const p of st.players) {
      if (p.tid === -3) continue;
      p.age++;
      if (p.tid >= -1) { if (p.tid >= 0 || p.tid === -1) p.yrs += p.draft && p.draft.s === st.season ? 0 : 1; }
      const d = N.progress(p);
      if (p.tid === st.user) changes.push([p, d]);
      p.inj = Math.max(0, p.inj - 20);
      if (p.tid >= 0) p.yrsTeam++;
    }
    // retiradas
    for (const p of st.players) {
      if (p.tid === -3 || p.tid === -2) continue;
      if ((p.age >= 35 && R.f() < 0.35 + (p.age - 35) * 0.2 && p.ovr < 72) || (p.tid === -1 && p.age >= 31 && p.ovr < 50) || p.age >= 41) {
        if (p.tid >= 0 && p.contract.exp >= st.season) continue; // con contrato vigente, sigue
        p.tid = -3; p.retired = st.season;
        if (p.ovr >= 65 || p.awards) N.news(st, N.name(p) + ' anuncia su retirada a los ' + p.age + ' años.');
      }
    }
    // limpiar
    st.players = st.players.filter(p => !(p.tid === -3 && !p.awards && p.career.length < 3) && !(p.tid === -1 && p.bird == null && (p.ovr < 46 || (p.age >= 32 && p.ovr < 56))));
    st.pmap = {};
    st.dead = st.dead.filter(d => d.exp >= st.season);
    st.picks = st.picks.filter(k => k.season > old);
    N.makePicks(st, st.season + 3);
    for (const p of st.players) if (p.tid === -2 && p.draftYear <= old + 1) { p.tid = -1; p.dem = N.demand(st, p); } // no elegidos → agentes libres
    N.makeDraftClass(st, st.season + 1);
    for (const t of st.teams) { t.w = t.l = t.hw = t.hl = t.strk = 0; t.tst = null; t.mleUsed = 0; t.mleType = null; t.hardCap = false; t.rev = 0; t.exp = 0; t.taxPaid = 0; }
    st.po = null; st.draft = null; st.awardsNow = null;
    if (changes.length) {
      const up = changes.filter(c => c[1] >= 3).map(c => N.name(c[0]) + ' (+' + c[1] + ')');
      const dn = changes.filter(c => c[1] <= -3).map(c => N.name(c[0]) + ' (' + c[1] + ')');
      N.mail(st, { k: 'staff', t: 'Informe del cuerpo técnico: evolución en verano', b: (up.length ? 'Mejoran: ' + up.join(', ') + '. ' : '') + (dn.length ? 'Bajan: ' + dn.join(', ') + '.' : '') || 'Sin cambios importantes.' });
    }
  };

  N.startResign = st => {
    N.newSeasonRollover(st);
    st.phase = 'resign';
    const prev = st.season - 1;
    for (const p of st.players) {
      if (p.tid < 0 || p.contract.exp !== prev) continue;
      p.dem = N.demand(st, p);
      p.prevAmt = p.contract.amt;
      p.birdLvl = p.yrsTeam >= 3 ? 'full' : p.yrsTeam >= 2 ? 'early' : 'non';
      if (p.contract.rookie && p.draft && p.draft.n <= 30) p.birdLvl = 'full';
      p.expiring = true;
      if (p.tid !== st.user) {
        // IA decide
        const val = N.fairSalary(N.adjOvr(p, N.teamMode(st, p.tid)), st.season);
        const want = val >= p.dem.amt * 0.92 && p.age <= 33 && N.payroll(st, p.tid) + p.dem.amt < N.capFor(st.season).apron2 && R.f() < 0.8;
        if (want) {
          p.bird = p.tid; const tid = p.tid;
          p.contract = { amt: p.dem.amt, exp: st.season + p.dem.years - 1 };
          p.expiring = false; p.bird = null; p.birdLvl = null;
          N.news(st, st.teams[tid].abbr + ' renueva a ' + N.name(p) + ': ' + p.dem.years + ' años, ' + N.money(p.dem.amt) + '/año.', tid);
        } else { N.toFreeAgent(st, p); }
      }
    }
    const mine = N.roster(st, st.user).filter(p => p.expiring);
    N.mail(st, { k: 'staff', t: 'Periodo de renovaciones', b: mine.length ? 'Tienes ' + mine.length + ' jugador' + (mine.length > 1 ? 'es' : '') + ' con contrato terminado: ' + mine.map(N.name).join(', ') + '. Renuévalos o déjalos marchar antes de la agencia libre.' : 'No tienes contratos que terminen este verano.' });
  };
  N.toFreeAgent = (st, p) => {
    const tid = p.tid;
    p.bird = tid; p.holdAmt = Math.min(N.maxSalary(p.yrs, st.season), Math.round(Math.max(p.prevAmt || p.contract.amt, N.minSalary(p.yrs, st.season)) * (p.birdLvl === 'full' ? 1.5 : p.birdLvl === 'early' ? 1.3 : 1.2)));
    p.tid = -1; p.expiring = false; p.yrsTeam = p.yrsTeam || 0;
    p.contract = { amt: 0, exp: st.season - 1 };
    if (!p.dem) p.dem = N.demand(st, p);
    if (tid !== st.user) { p.holdAmt = 0; p.bird = null; }
  };
  N.resignCheck = (st, p, amt, years) => {
    const own = p.tid === st.user || p.bird === st.user;
    if (!own) return { ok: false, msg: 'No es tu jugador.' };
    const s = st.season, mn = N.minSalary(p.yrs, s), mx = N.maxSalary(p.yrs, s);
    if (amt < mn || amt > mx) return { ok: false, msg: 'El salario debe estar entre ' + N.money(mn) + ' y ' + N.money(mx) + '.' };
    if (years < 1 || years > 5) return { ok: false, msg: 'De 1 a 5 años.' };
    return { ok: true, via: 'Derechos Bird' };
  };
  // respuesta del jugador a una oferta
  N.playerResponse = (st, p, tid, amt, years) => {
    const t = st.teams[tid];
    const winPct = (t.w + t.l) ? t.w / (t.w + t.l) : N.teamStrength(st, tid) / 140;
    const mood = clamp(1 + (winPct - 0.5) * 0.2 + (t.pop - 4) * 0.008 + (p.bird === tid || p.tid === tid ? 0.04 : 0), 0.9, 1.12);
    const d = p.dem;
    const yearsOk = Math.abs(years - d.years) <= 1 || (p.age >= 30 && years >= d.years);
    const score = amt * mood;
    if (score >= d.amt * 0.99 && yearsOk) return { ok: true, txt: N.name(p) + ' acepta tu oferta.' };
    p.talks = (p.talks || 0) + 1;
    if (p.talks >= 4) return { ok: false, angry: true, txt: N.name(p) + ' se cansa de negociar y no responderá más ofertas por ahora.' };
    if (!yearsOk) return { ok: false, txt: 'Quiere un contrato de unos ' + d.years + ' año' + (d.years > 1 ? 's' : '') + '.' };
    return { ok: false, txt: 'Considera la oferta insuficiente. Pide alrededor de ' + N.money(Math.round(d.amt / mood / 10) * 10) + ' por temporada.' };
  };

  N.startFA = st => {
    for (const p of N.roster(st, st.user).filter(p => p.expiring)) N.toFreeAgent(st, p);
    st.phase = 'fa'; st.faDay = 0;
    for (const p of st.players) if (p.tid === -1) { p.talks = 0; if (!p.dem) p.dem = N.demand(st, p); }
    N.news(st, 'Se abre el mercado de agentes libres.');
    N.mail(st, { k: 'staff', t: 'Se abre la agencia libre', b: 'Durante 30 días los agentes libres escucharán ofertas. Cada día que pasa, otros equipos firman jugadores y las peticiones de los que quedan bajan.' });
  };
  N.faDay = st => {
    st.faDay++;
    const fas = st.players.filter(p => p.tid === -1).sort((a, b) => N.playerValue(st, b) - N.playerValue(st, a));
    const ai = R.shuffle(st.teams.filter(t => t.tid !== st.user));
    for (const p of fas.slice(0, 40)) {
      if (R.f() > 0.35 + st.faDay * 0.03) continue;
      let best = null;
      for (const t of ai) {
        if (N.roster(st, t.tid).length >= 15) continue;
        const mode = N.teamMode(st, t.tid);
        const worth = N.fairSalary(N.adjOvr(p, mode), st.season);
        if (worth < p.dem.amt * 0.9) continue;
        const chk = N.signCheck(st, t.tid, p, p.dem.amt, p.dem.years);
        if (!chk.ok) continue;
        const sc = N.teamStrength(st, t.tid) + R.f() * 6 + t.pop * 0.3;
        if (!best || sc > best.sc) best = { t, chk, sc };
      }
      if (best) {
        N.applySign(st, best.t.tid, p, p.dem.amt, p.dem.years, best.chk);
        if (p.ovr >= 60) N.news(st, best.t.abbr + ' ficha a ' + N.name(p) + ' (' + p.dem.years + ' años, ' + N.money(p.dem.amt) + '/año, ' + best.chk.via + ').', best.t.tid);
      }
    }
    for (const p of st.players) if (p.tid === -1 && p.dem) {
      p.talks = 0;
      if (st.faDay > 3) p.dem.amt = Math.max(N.minSalary(p.yrs, st.season), Math.round(p.dem.amt * 0.965 / 10) * 10);
    }
    if (st.faDay >= 30) N.startPreseason(st);
  };
  N.startPreseason = st => {
    st.phase = 'preseason';
    for (const p of st.players) if (p.bird != null && p.tid === -1) { p.bird = null; p.holdAmt = 0; }
    for (const t of st.teams) {
      if (t.tid === st.user) continue;
      let guard = 0;
      while (N.roster(st, t.tid).length < 14 && guard++ < 10) if (!N.aiSignCheap(st, t.tid)) break;
      while (N.roster(st, t.tid).length > 15) N.aiCut(st, t.tid);
      N.autoRotation(st, t.tid);
    }
    N.mail(st, { k: 'staff', t: 'Pretemporada', b: 'Prepara la plantilla (entre 13 y 15 jugadores) y la rotación. Cuando estés listo, comienza la temporada.' });
  };
  N.startRegular = st => {
    N.makeSchedule(st);
    st.phase = 'regular'; st.day = 0;
    for (const t of st.teams) N.fixRotation(st, t.tid);
    // expectativa de la junta según la fuerza del equipo
    const ranks = st.teams.map(t => [t.tid, N.teamStrength(st, t.tid)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const r = ranks.indexOf(st.user);
    st.expectWins = Math.round(58 - r * 1.15);
    N.mail(st, { k: 'board', t: 'Objetivos de la junta para ' + N.seasonLabel(st.season), b: 'La junta espera unas ' + st.expectWins + ' victorias' + (st.expectWins >= 50 ? ' y luchar por el anillo.' : st.expectWins >= 42 ? ' y entrar en playoffs.' : ' y seguir desarrollando al equipo joven.') + ' Confianza actual: ' + st.board + '/100.' });
  };

  // Avance genérico según la fase (botón Continuar)
  N.advance = st => {
    if (st.phase === 'draft') {
      if (N.draftUntilUser(st, false)) { N.startResign(st); }
      return;
    }
    if (st.phase === 'resign') return N.startFA(st);
    if (st.phase === 'preseason') return N.startRegular(st);
    N.simDay(st);
  };
})(typeof window !== 'undefined' ? window : globalThis);
