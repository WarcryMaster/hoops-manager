// Interfaz: vistas, acciones del usuario, partido en directo y guardado.
{
  const N = window.NBA;
  const OLD_KEY = 'hoopsmgr.save.v1'; // guardado único de versiones anteriores
  let st = null, live = null;
  const ui = { sort: { k: 'ovr', d: -1 }, tr: { tid: null, a: [], b: [], pa: [], pb: [] }, teamView: null, faPos: '', faNat: '', stat: 'pts', tab: 'feed', speed: 400, timer: null, neg: null, newTeam: null, diff: 1, lastView: null };
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const M = N.money;
  const T = tid => st.teams[tid];
  const P = id => N.P(st, id);
  const nm = p => esc(N.name(p));
  const natB = p => `<span class="nat" title="${esc(N.natName(p.nat))}">${esc(p.nat || '')}</span>`;
  const plink = p => `<a href="#" class="pl" data-a="player" data-id="${p.pid}">${nm(p)}</a>`;
  const ovrB = o => `<span class="ovr ${o >= 80 ? 'e' : o >= 72 ? 'g' : o >= 62 ? 'm' : ''}">${o}</span>`;
  const ICO = {
    home: '<path d="M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    squad: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.7 3.1 2.4 3.5 5.2"/>',
    live: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l6-3.5z"/>',
    comp: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8"/>',
    market: '<path d="M4 8h15l-3.5-3.5M20 16H5l3.5 3.5"/>',
    cash: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>',
    ball: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c3 3 3 9.8 0 12.8M18.4 5.6c-3 3-3 9.8 0 12.8"/>',
    save: '<path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M7 3v5h8V3M7 21v-7h10v7"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    next: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    fast: '<path d="M4 6l7 6-7 6zM13 6l7 6-7 6z"/>'
  };
  const ico = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>`;
  const stars = v => { const x = N.clamp((v - 35) / 10, 0.5, 5); const f = Math.floor(x); return '★'.repeat(f) + (x - f >= 0.5 ? '½' : ''); };
  const pg = (S, k) => S.gp ? (S[k] / S.gp).toFixed(1) : '-';
  const reb = S => S.gp ? ((S.orb + S.drb) / S.gp).toFixed(1) : '-';
  const pct = (a, b) => b ? (a / b * 100).toFixed(1) : '-';
  const tcol = tid => `hsl(${(tid * 47) % 360} 55% 32%)`;
  const tname = t => esc(t.city + ' ' + t.name);
  const SL = s => N.seasonLabel(s);

  // ---------- guardado ----------
  // Cada partida vive en su propia ranura (ui.slot) de HoopsStore. Se guarda sola tras cada acción:
  // las escrituras se encadenan para que nunca haya dos a la vez y siempre se guarde el último estado.
  const S = window.HoopsStore;
  const replacer = (k, v) => k === 'pmap' ? undefined : v;
  const PH = { regular: 'Fase regular', playoffs: 'Playoffs', draft: 'Draft', resign: 'Renovaciones', fa: 'Agencia libre', preseason: 'Pretemporada' };
  const defName = s => s.teams[s.user].city + ' ' + s.teams[s.user].name + ' · ' + SL(s.season);
  function metaOf(id, s) {
    const t = s.teams[s.user];
    return { id, name: s.saveName || defName(s), tid: t.tid, team: t.city + ' ' + t.name, abbr: t.abbr, season: s.season, phase: s.phase, w: t.w, l: t.l, created: s.created || Date.now(), updated: Date.now() };
  }
  const saver = { dirty: false, run: null };
  function persist() {
    if (!st || !ui.slot) return;
    if (ui.stale) { toast('Esta pestaña no guarda: la partida se ha abierto en otra pestaña.'); return; }
    saver.dirty = true;
    if (!saver.run) saver.run = flush().finally(() => { saver.run = null; });
  }
  async function flush() {
    while (saver.dirty && st && ui.slot && !ui.stale) {
      saver.dirty = false;
      const id = ui.slot, json = JSON.stringify(st, replacer), meta = metaOf(id, st);
      try {
        await S.save(meta, json);
        meta.size = json.length; ui.saveErr = null; upsertMeta(meta);
        chan?.postMessage({ saved: id, by: TAB });
        if (!ui.askedPersist) { ui.askedPersist = true; S.persist(); }
      } catch (e) {
        ui.saveErr = e && e.name === 'QuotaExceededError' ? 'No queda espacio en el navegador. Borra o descarga partidas antiguas.' : (e && e.message) || 'Error desconocido';
        toast('No se ha podido guardar la partida: ' + ui.saveErr);
        return;
      }
    }
  }
  const idle = () => saver.run || Promise.resolve();
  function upsertMeta(m) { ui.saves = (ui.saves || []).filter(x => x.id !== m.id); ui.saves.unshift(m); }
  async function refreshSaves() { try { ui.saves = await S.list(); } catch (e) { ui.saves = ui.saves || []; } }
  function useState(s) { st = s; st.pmap = {}; N.fixNames(st); }
  // abre una partida en memoria y resetea el estado de interfaz que pertenece a la anterior
  function openGame(s, id) {
    useState(s); ui.slot = id; live = null; ui.stale = false; ui.saveErr = null;
    ui.tr = { tid: null, a: [], b: [], pa: [], pb: [] }; ui.teamView = null; ui.neg = null; ui.groupLast = {};
    pref('last', id);
  }
  async function loadSlot(id) {
    await idle();
    let s = null;
    try { s = await S.load(id); } catch (e) { /* abajo */ }
    if (!s || !s.teams) { toast('No se ha podido abrir esa partida.'); await refreshSaves(); render(); return; }
    closeModal(); openGame(s, id); render();
  }
  async function newSlot(s, name) {
    await idle();
    s.saveName = name || s.saveName || defName(s); s.created = Date.now();
    openGame(s, S.newId());
  }
  async function toMenu() { await idle(); st = null; live = null; ui.slot = null; pref('last', ''); closeModal(); await refreshSaves(); render(); }
  function download(json, name) {
    const slug = String(name || 'partida').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    a.download = 'hoops-' + slug + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async function importText(txt) {
    let s;
    try { s = JSON.parse(txt); } catch (e) { s = null; }
    if (!s || !s.teams || !s.players || s.user == null || !s.teams[s.user]) { toast('Ese archivo o texto no es una partida válida.'); return; }
    await newSlot(s, (s.saveName || defName(s)) + ' (importada)');
    closeModal(); after(); toast('Partida importada como nueva ranura.');
  }
  // misma partida abierta en otra pestaña: la última que guarda manda y esta deja de guardar
  const TAB = Math.random().toString(36).slice(2);
  const chan = window.BroadcastChannel ? new BroadcastChannel('hoopsmgr') : null;
  if (chan) chan.onmessage = e => {
    const d = e.data || {};
    if (d.by === TAB) return;
    if (d.saved && d.saved === ui.slot && !ui.stale) {
      ui.stale = true;
      modal(`<h2>Partida abierta en otra pestaña</h2><p>Esta partida se acaba de guardar desde otra pestaña. Para no sobrescribir esos cambios, esta pestaña ha dejado de guardar.</p><div class="row"><button class="btn or" data-a="loadslot" data-id="${esc(d.saved)}">Cargar la versión más reciente</button><button class="btn" data-a="menu">Ir al menú de partidas</button></div>`, true);
    }
    if (d.saved || d.removed) refreshSaves().then(() => { if (!st || st.view === 'save') render(); });
  };
  window.claude?.hot?.snapshot?.(() => st ? { st: JSON.parse(JSON.stringify(st, replacer)), slot: ui.slot } : {});

  // ---------- utilidades de interfaz ----------
  function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => el.hidden = true, 3600); }
  function modal(html, narrow) { const m = $('#modal'); m.innerHTML = `<div class="dlg ${narrow ? 'narrow' : ''}" role="dialog" aria-modal="true"><button class="close" data-a="close" aria-label="Cerrar">×</button>${html}</div>`; m.hidden = false; }
  function closeModal() { $('#modal').hidden = true; $('#modal').innerHTML = ''; ui.neg = null; }
  function busy(t) { const b = $('#busy'); if (t) { b.textContent = t; b.hidden = false; } else b.hidden = true; }
  function go(v) { st.view = v; render(); const m = $('#main'); if (m) m.scrollTop = 0; }
  const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem('hoopsmgr.' + k); localStorage.setItem('hoopsmgr.' + k, v); } catch (e) { return null; } };
  ui.mini = pref('nav') === 'mini';
  function after() { persist(); render(); }

  // ---------- textos de fase ----------
  const STAGE = { pi1: 'Play-in', pi2: 'Play-in (2ª jornada)', r1: 'Primera ronda', r2: 'Semifinales de conferencia', r3: 'Finales de conferencia', r4: 'Finales', done: 'Temporada terminada' };
  function phaseText() {
    if (st.phase === 'regular') return N.dateOf(st, st.day) + ' · Temporada ' + SL(st.season);
    if (st.phase === 'playoffs') return N.dateOf(st, st.day) + ' · ' + STAGE[st.po.stage];
    if (st.phase === 'draft') return 'Draft ' + (st.season + 1);
    if (st.phase === 'resign') return 'Verano ' + st.season + ' · Renovaciones';
    if (st.phase === 'fa') return 'Agencia libre · día ' + (st.faDay + 1) + ' de 30';
    return 'Pretemporada ' + SL(st.season);
  }
  function contLabel() {
    if (live && !live.done) return 'Volver al partido';
    if (st.phase === 'regular' || st.phase === 'playoffs') return N.userGameToday(st) ? 'Jugar partido' : 'Siguiente día';
    if (st.phase === 'draft') { const o = st.draft.order[st.draft.idx]; return o && o.tid === st.user ? 'Elegir en el draft' : 'Avanzar draft'; }
    if (st.phase === 'resign') return 'Abrir agencia libre';
    if (st.phase === 'fa') return 'Siguiente día';
    return 'Comenzar temporada';
  }
  function rosterOk() {
    const n = N.roster(st, st.user).length;
    if (n > 15) { toast('Tienes ' + n + ' jugadores: el máximo es 15. Despide o traspasa a alguien.'); go('squad'); return false; }
    if (n < 13) { toast('Tienes ' + n + ' jugadores: necesitas al menos 13. Ficha agentes libres (el mínimo siempre está disponible).'); go('fa'); return false; }
    return true;
  }

  // ---------- render principal ----------
  // áreas del menú lateral; cada una agrupa vistas que se muestran como subpestañas
  const GROUPS = [
    { id: 'home', label: 'Despacho', ico: 'home', views: [['home', 'Despacho']] },
    { id: 'squad', label: 'Plantilla', ico: 'squad', views: [['squad', 'Jugadores'], ['tactics', 'Rotación y tácticas']] },
    { id: 'match', label: 'Partido en directo', ico: 'live', views: [['match', 'Partido en directo']] },
    '-',
    { id: 'comp', label: 'Competición', ico: 'comp', views: [['schedule', 'Calendario'], ['standings', 'Clasificación'], ['playoffs', 'Playoffs'], ['stats', 'Estadísticas']] },
    { id: 'market', label: 'Mercado', ico: 'market', views: [['fa', 'Agentes libres'], ['trade', 'Traspasos'], ['draft', 'Draft']] },
    { id: 'money', label: 'Finanzas', ico: 'cash', views: [['finances', 'Tope salarial y finanzas']] },
    '-',
    { id: 'league', label: 'Liga', ico: 'ball', views: [['league', 'Equipos'], ['history', 'Historial'], ['rules', 'Reglamento']] }
  ];
  ui.groupLast = {};
  const viewOk = v => !((v === 'match' && !live) || (v === 'playoffs' && !st.po));
  const groupOf = v => GROUPS.find(g => g !== '-' && g.views.some(x => x[0] === v));
  function render() {
    clearTimeout(ui.timer);
    const root = $('#root');
    if (!st) { root.innerHTML = startView(); return; }
    const prevMain = $('#main'); const keep = prevMain && ui.lastView === st.view ? prevMain.scrollTop : 0;
    const u = T(st.user);
    const unread = st.inbox.filter(m => !m.read).length;
    const simOpts = [];
    if (st.phase === 'regular') simOpts.push(['week', 'Simular 7 días'], ['deadline', 'Hasta la fecha límite de traspasos'], ['regular', 'Hasta el final de la fase regular']);
    if (st.phase === 'regular' || st.phase === 'playoffs') simOpts.push(['playoffs', 'Hasta el final de los playoffs']);
    if (st.phase === 'fa') simOpts.push(['fa', 'Terminar la agencia libre']);
    if (st.phase === 'draft') simOpts.push(['draftall', 'Autoelegir todo el draft']);
    const cur = groupOf(st.view);
    if (cur) ui.groupLast[cur.id] = st.view;
    const conf = N.standings(st, u.conf), rank = conf.indexOf(u) + 1;
    const nRos = N.roster(st, st.user).length;
    const rosBad = (st.phase === 'regular' || st.phase === 'playoffs' || st.phase === 'preseason') && (nRos > 15 || nRos < 13);
    const dOrder = st.phase === 'draft' && st.draft.order[st.draft.idx];
    const pending = st.phase === 'resign' ? N.roster(st, st.user).filter(p => p.expiring).length : 0;
    const badge = {
      home: unread ? `<span class="cnt">${unread}</span>` : '',
      squad: rosBad ? '<span class="cnt alert" title="Plantilla fuera de límites">!</span>' : '',
      match: live && !live.game.over ? '<span class="live-dot" title="En juego"></span>' : '',
      market: dOrder && dOrder.tid === st.user ? '<span class="cnt" title="Te toca elegir">!</span>' : pending ? `<span class="cnt" title="Renovaciones pendientes">${pending}</span>` : ''
    };
    const navItem = g => {
      const vs = g.views.filter(x => viewOk(x[0]));
      if (!vs.length) return '';
      const tgt = vs.some(x => x[0] === ui.groupLast[g.id]) ? ui.groupLast[g.id] : vs[0][0];
      return `<a href="#" data-a="go" data-v="${tgt}" class="${cur === g ? 'on' : ''}" title="${g.label}" ${cur === g ? 'aria-current="page"' : ''}>${ico(g.ico)}<span class="lab">${g.label}</span>${badge[g.id] || ''}</a>`;
    };
    const light = document.documentElement.dataset.theme === 'light';
    const subs = cur ? cur.views.filter(x => viewOk(x[0])) : [];
    root.innerHTML = `<div class="app ${ui.mini ? 'mini' : ''}">
      <header class="top" style="--tc:${tcol(u.tid)}">
        <button class="ib navt" data-a="navtoggle" aria-label="${ui.mini ? 'Expandir' : 'Contraer'} el menú" title="${ui.mini ? 'Expandir' : 'Contraer'} el menú">${ico('menu')}</button>
        <div class="badge">${esc(u.abbr)}</div>
        <div><div class="tname">${tname(u)}</div><div class="tsub">${u.w}-${u.l} · ${rank}º ${u.conf === 'E' ? 'Este' : 'Oeste'}</div></div>
        <div class="grow"></div>
        <div class="when"><b>${esc(phaseText().split(' · ')[0])}</b>${esc(phaseText().split(' · ').slice(1).join(' · '))}</div>
        ${simOpts.length ? `<details class="menu"><summary>${ico('fast')}<span class="hide-s">Simular</span></summary><div class="pop">${simOpts.map(o => `<button data-a="sim" data-k="${o[0]}">${o[1]}</button>`).join('')}</div></details>` : ''}
        <button class="cont" data-a="continue">${contLabel()} ${ico('next')}</button>
      </header>
      <div class="shell">
        <nav class="nav" aria-label="Secciones">${GROUPS.map(g => g === '-' ? '<div class="sep"></div>' : navItem(g)).join('')}
          <div class="grow"></div><div class="sep"></div>
          <a href="#" data-a="go" data-v="save" class="${st.view === 'save' ? 'on' : ''}" title="Partidas">${ico('save')}<span class="lab">Partidas</span></a>
          <button data-a="theme" title="Cambiar a tema ${light ? 'oscuro' : 'claro'}">${ico(light ? 'moon' : 'sun')}<span class="lab">Tema ${light ? 'oscuro' : 'claro'}</span></button>
        </nav>
        <main id="main">${subs.length > 1 ? `<nav class="subnav" aria-label="${cur.label}">${subs.map(x => `<a href="#" data-a="go" data-v="${x[0]}" class="${st.view === x[0] ? 'on' : ''}">${x[1]}</a>`).join('')}</nav>` : ''}<div class="page" id="page">${(VIEWS[st.view] || VIEWS.home)()}</div></main>
      </div></div>`;
    $('#main').scrollTop = keep;
    ui.lastView = st.view;
    if (st.view === 'match' && live && !live.game.over && !live.paused) ui.timer = setTimeout(tick, ui.speed);
    if (st.view === 'match') { const f = $('#feed'); if (f) f.scrollTop = 0; }
  }

  // ---------- pantalla de inicio ----------
  const when = t => t ? new Date(t).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : '—';
  const kb = n => !n ? '—' : n >= 1073741824 ? (n / 1073741824).toFixed(1).replace('.', ',') + ' GB' : n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.round(n / 1024) + ' KB';
  function savesTable(list, cur) {
    return `<div class="scroll"><table><thead><tr><th>Partida</th><th>Equipo</th><th>Temp.</th><th class="n">Balance</th><th class="hide-s">Fase</th><th class="hide-s">Guardada</th><th class="n hide-s">Tamaño</th><th></th></tr></thead><tbody>
      ${list.map(m => `<tr class="${m.id === cur ? 'me' : ''}"><td><b>${esc(m.name)}</b>${m.id === cur ? ' <span class="tag or">Abierta</span>' : ''}</td><td class="nw"><span class="mbadge" style="background:${tcol(m.tid)}">${esc(m.abbr)}</span> <span class="hide-s">${esc(m.team)}</span></td><td class="nw">${SL(m.season)}</td><td class="n">${m.w}-${m.l}</td><td class="hide-s">${PH[m.phase] || ''}</td><td class="hide-s nw">${when(m.updated)}</td><td class="n hide-s">${kb(m.size)}</td>
        <td class="nw">${m.id === cur ? '' : `<button class="btn sm or" data-a="loadslot" data-id="${esc(m.id)}">Cargar</button> `}<button class="btn sm" data-a="dlslot" data-id="${esc(m.id)}" title="Descargar una copia en un archivo">Descargar</button> <button class="btn sm danger" data-a="askdel" data-id="${esc(m.id)}">Borrar</button></td></tr>`).join('')}
    </tbody></table></div>`;
  }
  const importCard = (open) => `<details class="card" ${open ? 'open' : ''}><summary><b>Importar una partida</b></summary>
    <p class="small mute">Desde un archivo descargado antes (.json) o pegando el texto copiado. Se añade como una partida nueva: no sustituye a ninguna.</p>
    <p><label class="btn" style="cursor:pointer">Elegir archivo…<input type="file" accept=".json,application/json,text/plain" data-a="impfile" hidden></label></p>
    <textarea id="imp" aria-label="Texto de la partida" placeholder="…o pega aquí el texto de la partida"></textarea><p><button class="btn" data-a="import">Importar texto</button></p></details>`;
  function startView() {
    const saves = ui.saves || [];
    if (!ui.preview) ui.preview = N.newLeague(0, 1);
    const L = ui.preview;
    const conf = c => L.teams.filter(t => t.conf === c).map(t => {
      const best = N.roster(L, t.tid).sort((a, b) => b.ovr - a.ovr)[0];
      const s = N.teamStrength(L, t.tid);
      return `<button class="tpick ${ui.newTeam === t.tid ? 'on' : ''}" style="--tc:${tcol(t.tid)}" data-a="pickteam" data-t="${t.tid}"><b>${tname(t)}</b>
        <span class="small mute">Nivel ${s.toFixed(0)} · Masa ${M(N.payroll(L, t.tid))}</span><br><span class="small">Estrella: ${nm(best)} (${best.ovr})</span></button>`;
    }).join('');
    return `<div class="hero"><div><h1>Hoops Manager</h1><p style="max-width:62ch;margin:0">Dirige una franquicia de una liga profesional de 30 equipos con las reglas salariales de la NBA: tope, impuesto de lujo, aprons, excepciones, derechos Bird, draft con lotería y traspasos con igualación de salarios. Todos los partidos se juegan en texto, posesión a posesión.</p></div></div>
    <div class="start">
      ${saves.length ? `<div class="card" style="margin-bottom:22px"><h2>Tus partidas (${saves.length})</h2>${savesTable(saves, null)}</div>` : ''}
      <h2>Nueva partida</h2>
      <div class="spread" style="margin-bottom:8px"><div class="row"><label for="newname">Nombre</label><input id="newname" type="text" maxlength="60" data-a="newname" value="${esc(ui.newName || '')}" placeholder="${ui.newTeam != null ? esc(ui.preview.teams[ui.newTeam].city + ' ' + ui.preview.teams[ui.newTeam].name + ' · ' + SL(ui.preview.season)) : 'Se pone solo si lo dejas vacío'}" style="width:min(320px,70vw)"></div><div class="row">
        <label for="diff">Dificultad en traspasos</label>
        <select id="diff" data-a="diff"><option value="0" ${ui.diff == 0 ? 'selected' : ''}>Fácil</option><option value="1" ${ui.diff == 1 ? 'selected' : ''}>Normal</option><option value="2.5" ${ui.diff == 2.5 ? 'selected' : ''}>Difícil</option></select>
        <button class="btn" data-a="reroll">Generar otra liga</button>
        <button class="btn or" data-a="newgame" ${ui.newTeam == null ? 'disabled' : ''}>${ui.newTeam == null ? 'Elige un equipo' : 'Empezar con ' + esc(ui.preview.teams[ui.newTeam].abbr)}</button></div></div>
      <p class="mute small">Equipos y jugadores ficticios. El nivel es la media ponderada de los 10 mejores.</p>
      <h3>Conferencia Este</h3><div class="teams">${conf('E')}</div>
      <h3 style="margin-top:18px">Conferencia Oeste</h3><div class="teams">${conf('W')}</div>
      <div style="margin-top:20px">${importCard(false)}</div>
    </div>`;
  }

  // ---------- componentes ----------
  function ladder(tid, s) {
    s = s ?? st.season;
    const c = N.capFor(s), pay = N.payroll(st, tid, s);
    const max = Math.max(c.apron2 * 1.12, pay * 1.04);
    const x = v => (v / max * 100).toFixed(2) + '%';
    const mk = [[c.cap, 'T', 't', 'Tope'], [c.tax, 'I', 'b', 'Impuesto'], [c.apron1, 'A1', 't', '1er apron'], [c.apron2, 'A2', 'b', '2º apron']];
    return `<div class="ladder"><div class="bar"><div class="fill ${pay > c.cap ? 'over' : ''}" style="width:${x(pay)}"></div></div>
      ${mk.map(m => `<div class="mk" style="left:${x(m[0])}"></div><div class="lb ${m[2]}" style="left:${x(m[0])}"><b>${m[1]}</b></div>`).join('')}</div>
      <p class="small mute" style="margin:0 0 6px">${mk.map(m => `<span class="nw"><b>${m[1]}</b> ${m[3]} ${M(m[0])}</span>`).join(' · ')}</p>
      <div class="spread small"><span>Masa salarial <b>${M(pay)}</b></span><span>${esc(N.capStatus(st, tid, pay).label)}</span><span>${pay <= c.cap ? 'Espacio: <b>' + M(c.cap - pay) + '</b>' : 'Sobre el tope: <b>' + M(pay - c.cap) + '</b>'}</span></div>`;
  }
  function contractCell(p) {
    if (p.tid < 0) return '<span class="mute">—</span>';
    if (p.expiring) return '<span class="tag or">Expira</span>';
    return `<span class="nw">${M(p.contract.amt)}</span>`;
  }
  function statusTags(p) {
    const t = [];
    if (p.inj) t.push(`<span class="tag inj">Lesión ${p.inj}p</span>`);
    if (p.contract && p.contract.rookie) t.push('<span class="tag">Rookie</span>');
    if (p.tid >= 0 && p.contract.exp === st.season && !p.ext && !N.offseason(st)) t.push('<span class="tag blue">Último año</span>');
    if (p.ext) t.push('<span class="tag">Renovado</span>');
    if (p.noTradeSeason === st.season && ((st.phase === 'regular' && st.day < p.noTrade) || (N.offseason(st) && st.phase !== 'draft'))) t.push('<span class="tag">Recién fichado</span>');
    return t.join(' ');
  }
  function rosterTable(tid, opts = {}) {
    let ros = N.roster(st, tid);
    const k = ui.sort.k, d = ui.sort.d;
    const val = p => k === 'name' ? p.last : k === 'pos' ? N.POS.indexOf(p.pos) : k === 'sal' ? p.contract.amt : k === 'exp' ? p.contract.exp : k === 'pts' ? (p.stats.gp ? p.stats.pts / p.stats.gp : -1) : k === 'reb' ? (p.stats.gp ? (p.stats.orb + p.stats.drb) / p.stats.gp : -1) : k === 'ast' ? (p.stats.gp ? p.stats.ast / p.stats.gp : -1) : k === 'min' ? (p.stats.gp ? p.stats.min / p.stats.gp : -1) : p[k];
    ros.sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * d);
    const th = (key, lab, cls = '') => `<th class="s ${cls}" data-a="sort" data-k="${key}">${lab}${ui.sort.k === key ? (d > 0 ? ' ▲' : ' ▼') : ''}</th>`;
    return `<div class="scroll"><table><thead><tr>${th('name', 'Jugador')}${th('pos', 'Pos')}${th('nat', 'Nac', 'hide-s')}${th('age', 'Edad', 'n')}${th('ovr', 'MED', 'n')}${th('pot', 'POT', 'n')}${th('sal', 'Salario', 'n')}${th('exp', 'Hasta', 'n')}${th('min', 'MIN', 'n hide-s')}${th('pts', 'PTS', 'n')}${th('reb', 'REB', 'n hide-s')}${th('ast', 'AST', 'n hide-s')}<th>Estado</th></tr></thead><tbody>
      ${ros.map(p => `<tr class="click" data-a="player" data-id="${p.pid}"><td>${plink(p)}</td><td>${p.pos}</td><td class="hide-s">${natB(p)}</td><td class="n">${p.age}</td><td class="n">${ovrB(p.ovr)}</td><td class="n"><span class="stars" title="Potencial ${p.pot}">${stars(p.pot)}</span></td><td class="n">${contractCell(p)}</td><td class="n">${p.expiring ? '—' : SL(p.contract.exp).slice(2)}</td><td class="n hide-s">${pg(p.stats, 'min')}</td><td class="n">${pg(p.stats, 'pts')}</td><td class="n hide-s">${reb(p.stats)}</td><td class="n hide-s">${pg(p.stats, 'ast')}</td><td>${statusTags(p)}</td></tr>`).join('')}
    </tbody></table></div>`;
  }

  // ---------- vistas ----------
  const VIEWS = {};

  VIEWS.home = () => {
    const u = T(st.user);
    const g = N.userGameToday(st);
    let next = '';
    if (g) {
      const H = T(g.h), A = T(g.a);
      const sr = g.series ? (g.series.best === 1 ? 'Partido único de play-in' : 'Serie: ' + T(g.series.hi).abbr + ' ' + g.series.wh + '-' + g.series.wl + ' ' + T(g.series.lo).abbr) : 'Partido ' + (u.w + u.l + 1) + ' de 82';
      next = `<div class="board" style="--h:${tcol(H.tid)};--a:${tcol(A.tid)}"><div class="side"><div class="ab">${esc(H.abbr)}</div><div class="nm">${tname(H)}</div><div class="rec">${H.w}-${H.l}</div></div>
        <div class="mid">${esc(N.dateOf(st, st.day))}<b>HOY</b>${esc(sr)}</div>
        <div class="side"><div class="ab">${esc(A.abbr)}</div><div class="nm">${tname(A)}</div><div class="rec">${A.w}-${A.l}</div></div></div>
        <div class="row" style="margin-top:10px"><button class="btn or" data-a="live">Ver en directo</button><button class="btn" data-a="quicksim">Simular resultado</button><button class="btn" data-a="go" data-v="tactics">Ajustar rotación</button></div>`;
    } else if (st.phase === 'regular') {
      let d = st.day, ng = null;
      while (d < st.sched.length && !ng) { ng = st.sched[d].find(x => x.h === st.user || x.a === st.user); if (!ng) d++; }
      next = ng ? `<div class="board" style="--h:${tcol(ng.h)};--a:${tcol(ng.a)}"><div class="side"><div class="ab">${esc(T(ng.h).abbr)}</div><div class="rec">${T(ng.h).w}-${T(ng.h).l}</div></div><div class="mid">Próximo partido<b>${esc(N.dateOf(st, d))}</b>Hoy descansamos</div><div class="side"><div class="ab">${esc(T(ng.a).abbr)}</div><div class="rec">${T(ng.a).w}-${T(ng.a).l}</div></div></div>` : '';
    } else {
      const txt = { draft: ['Draft ' + (st.season + 1), 'Ve a la sección Draft para seguir las elecciones.'], resign: ['Renovaciones', 'Decide qué jugadores con contrato terminado quieres conservar.'], fa: ['Agencia libre', 'Día ' + (st.faDay + 1) + ' de 30. Negocia con agentes libres.'], preseason: ['Pretemporada', 'Ajusta la plantilla y comienza la temporada.'], playoffs: ['Playoffs', 'Tu equipo no juega hoy.'] }[st.phase] || ['', ''];
      next = `<div class="board" style="--h:${tcol(u.tid)};--a:${tcol(u.tid)}"><div class="side"><div class="ab">${esc(u.abbr)}</div><div class="rec">${u.w}-${u.l}</div></div><div class="mid">${esc(txt[0])}<b>${esc(SL(st.season))}</b></div><div class="side"><div class="nm" style="font-size:16px">${esc(txt[1])}</div></div></div>`;
    }
    const recent = st.boxes.filter(b => b.s === st.season).slice(0, 5);
    const conf = N.standings(st, u.conf); const rank = conf.indexOf(u) + 1;
    const mails = st.inbox.slice(0, 25);
    const pay = N.payroll(st, st.user), cs = N.capStatus(st, st.user, pay), gp = u.w + u.l;
    const kpi = (lab, val, sub, cls = '') => `<div class="kpi ${cls}"><span>${lab}</span><b>${val}</b><small>${sub}</small></div>`;
    const form = recent.slice().reverse().map(b => { const home = b.h === st.user; const won = (home ? b.hs : b.as) > (home ? b.as : b.hs); return `<i class="${won ? 'v' : 'd'}" title="${won ? 'Victoria' : 'Derrota'} ${home ? 'vs' : '@'} ${esc(T(home ? b.a : b.h).abbr)}">${won ? 'V' : 'D'}</i>`; }).join('');
    const kpis = `<div class="kpis">
      ${kpi('Balance', u.w + '-' + u.l, gp ? (u.w / gp * 100).toFixed(0) + '% de victorias' : 'Sin partidos')}
      ${kpi('Conferencia', rank + 'º', u.conf === 'E' ? 'Este' : 'Oeste', !gp ? '' : rank <= 6 ? 'good' : rank <= 10 ? 'mid' : 'bad')}
      ${kpi('Forma', form ? `<span class="form">${form}</span>` : '—', u.strk > 0 ? 'Racha: ' + u.strk + ' victorias' : u.strk < 0 ? 'Racha: ' + (-u.strk) + ' derrotas' : 'Últimos 5 partidos')}
      ${kpi('Junta', st.board + '<small style="font-size:16px">/100</small>', st.expectWins ? 'Objetivo: ' + st.expectWins + ' victorias' : 'Confianza', st.board >= 60 ? 'good' : st.board >= 35 ? 'mid' : 'bad')}
      ${kpi('Masa salarial', M(pay), cs.label, pay > N.capFor(st.season).tax ? 'bad' : '')}
    </div>`;
    return `<div class="head"><div><h1>Despacho</h1><p>${tname(u)} · ${rank}º en la Conferencia ${u.conf === 'E' ? 'Este' : 'Oeste'}</p></div><button class="btn sm" data-a="readall">Marcar todo como leído</button></div>
    ${kpis}
    <div class="grid2">
      <div>${next}
        <div class="card" style="margin-top:16px"><h2>Bandeja de entrada</h2>${mails.length ? mails.map(mailHtml).join('') : '<p class="mute">Sin mensajes.</p>'}</div>
      </div>
      <div>
        <div class="card"><h3>Tope salarial ${SL(st.season)}</h3>${ladder(st.user)}</div>
        <div class="card"><div class="spread"><h3>Confianza de la junta</h3><b class="cond" style="font-size:22px">${st.board}/100</b></div><div class="meter"><i style="width:${st.board}%;background:${st.board >= 60 ? 'var(--win)' : st.board >= 35 ? 'var(--warn)' : 'var(--loss)'}"></i></div>
          <p class="small mute" style="margin:8px 0 0">${st.expectWins ? 'Objetivo: unas ' + st.expectWins + ' victorias.' : 'Los objetivos se fijan al empezar la temporada.'}</p></div>
        <div class="card"><h3>Últimos resultados</h3>${recent.length ? `<table><tbody>${recent.map(b => { const home = b.h === st.user; const my = home ? b.hs : b.as, op = home ? b.as : b.hs; return `<tr class="click" data-a="box" data-i="${st.boxes.indexOf(b)}"><td><span class="${my > op ? 'w' : 'l'}">${my > op ? 'V' : 'D'}</span></td><td>${home ? 'vs' : '@'} ${esc(T(home ? b.a : b.h).abbr)}</td><td class="n">${my}-${op}${b.ot ? ' (PR)' : ''}</td></tr>`; }).join('')}</tbody></table>` : '<p class="mute small">Aún no hay partidos.</p>'}</div>
        <div class="card"><h3>Noticias de la liga</h3><ul class="news small">${st.news.slice(0, 10).map(n => `<li>${esc(n.t)}</li>`).join('') || '<li class="mute">Sin noticias.</li>'}</ul></div>
      </div></div>`;
  };
  function mailHtml(m) {
    const K = { offer: 'Oferta de traspaso', board: 'Junta directiva', med: 'Servicios médicos', staff: 'Cuerpo técnico', news: 'Liga', neg: 'Negociación' };
    let act = '';
    if (m.k === 'offer' && m.open) act = `<div class="row"><button class="btn sm or" data-a="offer-yes" data-m="${m.id}">Aceptar</button><button class="btn sm" data-a="offer-open" data-m="${m.id}">Ver en traspasos</button><button class="btn sm" data-a="offer-no" data-m="${m.id}">Rechazar</button></div>`;
    else if (m.k === 'offer') act = '<span class="small mute">Oferta cerrada.</span>';
    return `<div class="msg ${m.read ? '' : 'unread'}" data-a="readmsg" data-m="${m.id}"><div class="kind">${K[m.k] || 'Aviso'} · ${esc(m.ph === 'regular' || m.ph === 'playoffs' ? N.dateOf({ season: m.s }, m.d) : SL(m.s))}</div><div class="t">${esc(m.t)}</div><p>${esc(m.b)}</p>${act}</div>`;
  }

  VIEWS.squad = () => {
    const ros = N.roster(st, st.user);
    const n = ros.length;
    return `<div class="head"><div><h1>Plantilla</h1><p>${n} jugadores (mín. 13, máx. ${N.rosterMax(st)}) · Masa salarial ${M(N.payroll(st, st.user))}</p></div>
      <div class="row"><button class="btn" data-a="go" data-v="tactics">Rotación</button><button class="btn" data-a="go" data-v="fa">Fichar</button></div></div>
      <div class="card">${rosterTable(st.user)}</div>
      <p class="small mute">MED: media actual (1-99). POT: potencial en estrellas. Pulsa en un jugador para ver su ficha, renovarle, despedirle o ponerle en el mercado.</p>`;
  };

  VIEWS.tactics = () => {
    const t = T(st.user);
    N.fixRotation(st, st.user);
    if (t.autoRot !== false) N.autoRotation(st, st.user);
    const ros = t.rotation.map(P);
    const tot = ros.reduce((s, p) => s + (p.inj ? 0 : (t.minutes[p.pid] || 0)), 0);
    const sel = (k, opts) => `<select id="st-${k}" data-a="strat" data-k="${k}">${opts.map(o => `<option value="${o[0]}" ${t.strat[k] === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>`;
    return `<div class="head"><div><h1>Rotación y tácticas</h1><p>Los cinco primeros salen de titulares. Los minutos son objetivos: el entrenador los adapta a la fatiga, las faltas del partido y el marcador.</p></div>
      <label class="row"><input type="checkbox" data-a="autorot" ${t.autoRot !== false ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--or)"> Rotación automática</label></div>
    <div class="grid2"><div class="card"><div class="spread"><h3>Orden de rotación</h3><b class="${Math.abs(tot - 240) <= 4 ? 'ok' : 'l'}">${tot} / 240 min</b></div>
      <div class="scroll"><table><thead><tr><th>#</th><th>Jugador</th><th>Pos</th><th class="n">MED</th><th class="n">Res</th><th class="n">Min</th><th></th></tr></thead><tbody>
      ${ros.map((p, i) => `<tr class="${i === 4 ? 'cut' : ''}"><td>${i < 5 ? '<b>' + (i + 1) + '</b>' : i + 1}</td><td>${plink(p)} ${p.inj ? '<span class="tag inj">Lesión</span>' : ''}</td><td>${p.pos}</td><td class="n">${ovrB(p.ovr)}</td><td class="n">${Math.round(p.r.end)}</td>
        <td class="n"><input type="number" min="0" max="48" value="${p.inj ? 0 : (t.minutes[p.pid] || 0)}" data-a="mins" data-id="${p.pid}" style="width:70px" aria-label="Minutos de ${nm(p)}" ${p.inj ? 'disabled' : ''}></td>
        <td class="nw"><button class="btn sm" data-a="rotup" data-i="${i}" aria-label="Subir">▲</button> <button class="btn sm" data-a="rotdn" data-i="${i}" aria-label="Bajar">▼</button></td></tr>`).join('')}
      </tbody></table></div><p class="small mute">Al tocar el orden o los minutos se desactiva la rotación automática.</p></div>
    <div><div class="card"><h3>Sistema</h3>
      <p><label for="st-pace">Ritmo</label><br>${sel('pace', N.STRAT.pace)}</p>
      <p><label for="st-three">Tiro exterior</label><br>${sel('three', N.STRAT.three)}</p>
      <p><label for="st-inside">Ataque interior</label><br>${sel('inside', N.STRAT.inside)}</p>
      <p><label for="st-def">Defensa</label><br>${sel('def', N.STRAT.def)}</p>
      <p><label for="st-focus">Jugador franquicia (más tiros)</label><br><select id="st-focus" data-a="strat" data-k="focus"><option value="">Ninguno</option>${N.roster(st, st.user).map(p => `<option value="${p.pid}" ${t.strat.focus === p.pid ? 'selected' : ''}>${nm(p)}</option>`).join('')}</select></p></div>
      <div class="card small"><h3>Cómo influye</h3><p>Ritmo rápido: más posesiones y contraataques, algo más de pérdidas. Lluvia de triples: más tiros de tres, rentable si tienes tiradores. Zona 2-3: protege la pintura pero concede triples. Presión: más robos y faltas, cansa y concede canastas fáciles si te superan.</p></div></div></div>`;
  };

  // El partido se divide en bloques: en cada jugada solo se redibujan los que han cambiado.
  // El panel de órdenes nunca se redibuja durante el partido, para no cerrar sus desplegables.
  const MATCH_PARTS = ['board', 'bar', 'left', 'court'];
  VIEWS.match = () => {
    if (!live) return `<h1>Partido en directo</h1><p class="mute">No hay ningún partido en juego.</p>`;
    const P_ = matchParts();
    ui.mcache = {}; MATCH_PARTS.forEach(k => ui.mcache[k] = P_[k]);
    return `<div id="m-board">${P_.board}</div><div id="m-bar">${P_.bar}</div>
    <div class="grid2"><div id="m-left">${P_.left}</div>
    <div><div id="m-orders">${P_.orders}</div><div id="m-court">${P_.court}</div></div></div>`;
  };
  function matchParts() {
    const g = live.game, [h, a] = g.score, H = g.T[0].t, A = g.T[1].t;
    const userSide = g.T[0].tid === st.user ? 0 : 1;
    const t = T(st.user);
    const clock = Math.floor(g.clock / 60) + ':' + String(Math.floor(g.clock % 60)).padStart(2, '0');
    const per = g.q <= 4 ? g.q + 'º cuarto' : 'Prórroga ' + (g.q - 4);
    const log = g.log.slice(-300).reverse();
    const sel = (k, opts) => `<select data-a="strat" data-k="${k}" aria-label="${k}">${opts.map(o => `<option value="${o[0]}" ${t.strat[k] === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>`;
    const qs = g.qScores.map((q, s) => q.slice(1).map((v, i) => v - q[i]).concat(g.over ? [] : [g.score[s] - q[q.length - 1]]));
    const sp = [[900, 'Lento'], [400, 'Normal'], [110, 'Rápido']];
    return {
      board: `<div class="board live" style="--h:${tcol(g.T[0].tid)};--a:${tcol(g.T[1].tid)}"><div class="side"><div class="ab">${esc(H.abbr)}</div><div class="sc">${h}</div></div>
      <div class="mid">${g.over ? 'FINAL' : esc(per)}<b>${g.over ? '' : clock}</b>${live.po ? 'Playoffs' : ''}${g.over ? '' : `<div class="small" style="margin-top:6px">Faltas: ${esc(H.abbr)} ${g.tf[0]} · ${esc(A.abbr)} ${g.tf[1]}${[g.inBonus(1) ? H.abbr : '', g.inBonus(0) ? A.abbr : ''].filter(Boolean).map(x => ' · bonus ' + esc(x)).join('')}</div>`}</div>
      <div class="side"><div class="ab">${esc(A.abbr)}</div><div class="sc">${a}</div></div></div>`,
      bar: `<div class="spread" style="margin:12px 0">
      <div class="scroll"><table class="qline" style="width:auto"><thead><tr><th></th>${qs[0].map((_, i) => `<th>${i < 4 ? i + 1 : 'PR' + (i - 3)}</th>`).join('')}<th>T</th></tr></thead><tbody>
        <tr><td><b>${esc(H.abbr)}</b></td>${qs[0].map(v => `<td>${v}</td>`).join('')}<td><b>${h}</b></td></tr><tr><td><b>${esc(A.abbr)}</b></td>${qs[1].map(v => `<td>${v}</td>`).join('')}<td><b>${a}</b></td></tr></tbody></table></div>
      <div class="row">${g.over ? `<button class="btn or" data-a="finishlive">Terminar y continuar</button>` :
        sp.map(s => `<button class="btn sm ${ui.speed === s[0] && !live.paused ? 'pri' : ''}" data-a="speed" data-s="${s[0]}">${s[1]}</button>`).join('') +
        `<button class="btn sm ${live.paused ? 'pri' : ''}" data-a="pause">${live.paused ? 'Reanudar' : 'Pausa'}</button><button class="btn sm" data-a="timeout">Tiempo muerto (${7 - (live.to || 0)})</button><button class="btn sm" data-a="tofinal">Ir al final</button>`}</div></div>`,
      left: `<div class="tabs"><button class="${ui.tab === 'feed' ? 'on' : ''}" data-a="tab" data-t="feed">Narración</button><button class="${ui.tab === 'box' ? 'on' : ''}" data-a="tab" data-t="box">Estadísticas</button></div>
      ${ui.tab === 'feed' ? `<div class="feed" id="feed">${log.map((e, i) => `<div class="ev ${e.k} ${i === 0 ? 'new' : ''} ${e.t.includes('(' + t.abbr + ')') ? 'mine' : ''}"><span class="c">${e.q <= 4 ? 'C' + e.q : 'PR'} ${e.c}</span><span class="s">${e.h}-${e.a}</span><span class="x">${esc(e.t)}</span></div>`).join('')}</div>`
        : boxTables(g.result())}`,
      orders: `<div class="card"><h3>Órdenes desde la banda</h3>
      <p>Ritmo<br>${sel('pace', N.STRAT.pace)}</p><p>Tiro exterior<br>${sel('three', N.STRAT.three)}</p><p>Ataque interior<br>${sel('inside', N.STRAT.inside)}</p><p>Defensa<br>${sel('def', N.STRAT.def)}</p></div>`,
      court: `<div class="card"><h3>En pista: ${esc(t.abbr)}</h3><table><tbody>${g.T[userSide].on.map(p => `<tr><td>${plink(p)}</td><td>${p.pos}</td><td class="n">${g.box[p.pid].pts} pts</td><td class="n ${g.box[p.pid].pf >= 4 ? 'l' : ''}" title="Faltas personales">${g.box[p.pid].pf} f</td><td class="n" title="Energía">${Math.round(g.en[p.pid] * 100)}%</td></tr>`).join('')}</tbody></table></div>`
    };
  }
  function boxTables(r) {
    return r.box.map((side, si) => {
      const tm = T(si ? r.a : r.h);
      const rows = side.filter(b => b.min > 0).sort((a, b) => b.min - a.min);
      const tot = N.emptyStats(); rows.forEach(b => { for (const k in tot) tot[k] += b[k] || 0; });
      const line = (b, nmHtml) => `<tr><td>${nmHtml}</td><td class="n">${Math.round(b.min)}</td><td class="n"><b>${b.pts}</b></td><td class="n">${b.orb + b.drb}</td><td class="n">${b.ast}</td><td class="n">${b.stl}</td><td class="n">${b.blk}</td><td class="n">${b.tov}</td><td class="n">${b.fgm}-${b.fga}</td><td class="n">${b.tpm}-${b.tpa}</td><td class="n">${b.ftm}-${b.fta}</td><td class="n">${b.pf || 0}${b.out ? '<span class="l">*</span>' : ''}</td><td class="n">${b.pm > 0 ? '+' : ''}${b.pm}</td></tr>`;
      return `<h3 style="margin-top:12px">${tname(tm)}</h3><div class="scroll"><table><thead><tr><th>Jugador</th><th class="n">MIN</th><th class="n">PTS</th><th class="n">REB</th><th class="n">AST</th><th class="n">ROB</th><th class="n">TAP</th><th class="n">PÉR</th><th class="n">TC</th><th class="n">T3</th><th class="n">TL</th><th class="n" title="Faltas personales">FP</th><th class="n">+/-</th></tr></thead><tbody>
        ${rows.map(b => { const p = P(b.pid); return line(b, p ? plink(p) + (b.gs ? ' <span class="small mute">T</span>' : '') : '—'); }).join('')}
        ${line({ ...tot, min: 240, pm: 0 }, '<b>Total</b>').replace(/<td class="n">\+?0<\/td><\/tr>$/, '<td></td></tr>')}</tbody></table></div>`;
    }).join('');
  }

  VIEWS.schedule = () => {
    if (st.phase !== 'regular' && st.phase !== 'playoffs') return `<h1>Calendario</h1><p class="mute">El calendario de ${SL(st.season)} se publica al comenzar la temporada.</p>`;
    const rows = [];
    st.sched.forEach((day, d) => day.forEach(g => { if (g.h === st.user || g.a === st.user) rows.push([d, g]); }));
    const yday = st.day - 1 >= 0 && st.sched[st.day - 1] ? st.sched[st.day - 1] : [];
    return `<div class="head"><div><h1>Calendario ${SL(st.season)}</h1><p>Fecha límite de traspasos: ${esc(N.dateOf(st, st.deadline))}</p></div></div>
    <div class="grid2"><div class="card"><div class="scroll"><table><thead><tr><th>Fecha</th><th>Rival</th><th class="n">Resultado</th></tr></thead><tbody>
      ${rows.map(([d, g]) => { const home = g.h === st.user, o = T(home ? g.a : g.h); const done = g.hs !== null; const my = home ? g.hs : g.as, op = home ? g.as : g.hs;
      const bi = done ? st.boxes.findIndex(b => b.s === st.season && b.d === d && !b.po) : -1;
      return `<tr class="${d === st.day ? 'me' : ''} ${bi >= 0 ? 'click' : ''}" ${bi >= 0 ? `data-a="box" data-i="${bi}"` : ''}><td class="nw">${esc(N.dateOf(st, d))}</td><td>${home ? 'vs' : '@'} ${tname(o)}</td><td class="n">${done ? `<span class="${my > op ? 'w' : 'l'}">${my > op ? 'V' : 'D'}</span> ${my}-${op}${g.ot ? ' PR' : ''}` : '<span class="mute">—</span>'}</td></tr>`; }).join('')}
    </tbody></table></div></div>
    <div class="card"><h3>Resultados de la última jornada</h3>${yday.length ? `<table><tbody>${yday.map(g => `<tr><td>${esc(T(g.a).abbr)} <b>${g.as ?? ''}</b></td><td>@ ${esc(T(g.h).abbr)} <b>${g.hs ?? ''}</b></td><td class="mute small">${g.ot ? 'PR' : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="mute">—</p>'}</div></div>`;
  };

  VIEWS.standings = () => {
    const tbl = conf => {
      const s = N.standings(st, conf), lead = s[0];
      return `<div class="card"><h2>Conferencia ${conf === 'E' ? 'Este' : 'Oeste'}</h2><div class="scroll"><table><thead><tr><th>#</th><th>Equipo</th><th class="n">V</th><th class="n">D</th><th class="n">%</th><th class="n">Dif</th><th class="n hide-s">Casa</th><th class="n hide-s">Racha</th></tr></thead><tbody>
      ${s.map((t, i) => `<tr class="click ${t.tid === st.user ? 'me' : ''} ${i === 5 || i === 9 ? 'cut' : ''}" data-a="team" data-t="${t.tid}"><td><span class="pos ${i < 6 ? 'q' : i < 10 ? 'pi' : ''}">${i + 1}</span></td><td>${tname(t)}</td><td class="n">${t.w}</td><td class="n">${t.l}</td><td class="n">${(t.w / Math.max(1, t.w + t.l)).toFixed(3).replace(/^0/, '')}</td><td class="n">${i ? (((lead.w - t.w) + (t.l - lead.l)) / 2).toFixed(1) : '—'}</td><td class="n hide-s">${t.hw}-${t.hl}</td><td class="n hide-s">${t.strk > 0 ? 'V' + t.strk : t.strk < 0 ? 'D' + (-t.strk) : '—'}</td></tr>`).join('')}
      </tbody></table></div><p class="small mute" style="margin:8px 0 0">1-6: playoffs directos · 7-10: play-in</p></div>`;
    };
    return `<div class="head"><div><h1>Clasificación ${SL(st.season)}</h1></div></div><div class="grid2">${tbl('E')}${tbl('W')}</div>`;
  };

  VIEWS.playoffs = () => {
    if (!st.po) return '<h1>Playoffs</h1><p class="mute">Aún no han empezado.</p>';
    const all = (st.po.history || []).concat(st.po.series);
    const groups = [['Play-in', s => s.best === 1], ['Primera ronda', s => 'abcd'.includes(s.tag) && s.tag.length === 1 && s.best === 7], ['Semifinales de conferencia', s => s.tag === 'e' || s.tag === 'f' && s.conf !== 'F'], ['Finales de conferencia', s => s.tag === 'cf'], ['Finales', s => s.conf === 'F']];
    const ser = s => `<tr class="${s.hi === st.user || s.lo === st.user ? 'me' : ''}"><td>${s.conf === 'F' ? '' : s.conf === 'E' ? 'Este' : 'Oeste'}</td><td><span class="mute small">${s.sh}</span> ${s.winner === s.hi ? '<b>' : ''}${esc(T(s.hi).abbr)}${s.winner === s.hi ? '</b>' : ''}</td><td class="n"><b>${s.wh}-${s.wl}</b></td><td><span class="mute small">${s.sl}</span> ${s.winner === s.lo ? '<b>' : ''}${esc(T(s.lo).abbr)}${s.winner === s.lo ? '</b>' : ''}</td><td class="small mute">${s.done ? 'Terminada' : 'En juego'}</td></tr>`;
    return `<div class="head"><div><h1>Playoffs ${SL(st.season)}</h1><p>${esc(STAGE[st.po.stage])}</p></div></div><div class="grid3">${groups.map(([lab, f]) => { const ss = all.filter(f); return ss.length ? `<div class="card"><h3>${lab}</h3><table><tbody>${ss.map(ser).join('')}</tbody></table></div>` : ''; }).join('')}</div>`;
  };

  // ---------- panel de estadísticas ----------
  ui.pcar = { ph: 'r', mode: 'pg' };
  ui.sx = { tab: 'leaders', ph: 'r', mode: 'pg', team: '', pos: '', qual: true, ps: { k: 'pts', d: -1 }, ts: { k: 'pts', d: -1 }, tm: 'own', page: 0 };
  const SX_PAGE = 50;
  // métricas derivadas de una línea de totales (sirven para jugadores y equipos)
  const D = {
    reb: S => S.orb + S.drb,
    fgp: S => S.fga ? S.fgm / S.fga * 100 : null,
    tpp: S => S.tpa ? S.tpm / S.tpa * 100 : null,
    ftp: S => S.fta ? S.ftm / S.fta * 100 : null,
    efg: S => S.fga ? (S.fgm + 0.5 * S.tpm) / S.fga * 100 : null,
    ts: S => S.fga + 0.44 * S.fta ? S.pts / (2 * (S.fga + 0.44 * S.fta)) * 100 : null,
    val: S => S.pts + S.orb + S.drb + S.ast + S.stl + S.blk - (S.fga - S.fgm) - (S.fta - S.ftm) - S.tov,
    poss: S => S.fga - S.orb + S.tov + 0.44 * S.fta
  };
  const raw = k => S => S[k];
  // cnt: se divide por partidos en modo «por partido»; ma: se muestra anotados-intentados; min: intentos mínimos para clasificar en porcentajes
  const SCOLS = [
    { k: 'gp', l: 'PJ', t: 'Partidos jugados', v: raw('gp'), p: 1 },
    { k: 'gs', l: 'TIT', t: 'Partidos como titular', v: raw('gs'), p: 1, hs: 1 },
    { k: 'min', l: 'MIN', t: 'Minutos', v: raw('min'), cnt: 1, p: 1 },
    { k: 'pts', l: 'PTS', t: 'Puntos', v: raw('pts'), cnt: 1 },
    { k: 'fg', l: 'TC', t: 'Tiros de campo anotados-intentados', v: raw('fgm'), cnt: 1, ma: ['fgm', 'fga'], hs: 1 },
    { k: 'fgp', l: '%TC', t: 'Porcentaje de tiros de campo', v: D.fgp, pct: 1, min: S => S.fga >= 3 * S.gp },
    { k: 'tp', l: 'T3', t: 'Triples anotados-intentados', v: raw('tpm'), cnt: 1, ma: ['tpm', 'tpa'], hs: 1 },
    { k: 'tpp', l: '%T3', t: 'Porcentaje de triples', v: D.tpp, pct: 1, min: S => S.tpa >= 1 * S.gp },
    { k: 'ft', l: 'TL', t: 'Tiros libres anotados-intentados', v: raw('ftm'), cnt: 1, ma: ['ftm', 'fta'], hs: 1 },
    { k: 'ftp', l: '%TL', t: 'Porcentaje de tiros libres', v: D.ftp, pct: 1, min: S => S.fta >= 1 * S.gp },
    { k: 'orb', l: 'RO', t: 'Rebotes ofensivos', v: raw('orb'), cnt: 1, hs: 1 },
    { k: 'drb', l: 'RD', t: 'Rebotes defensivos', v: raw('drb'), cnt: 1, hs: 1 },
    { k: 'reb', l: 'REB', t: 'Rebotes totales', v: D.reb, cnt: 1 },
    { k: 'ast', l: 'AST', t: 'Asistencias', v: raw('ast'), cnt: 1 },
    { k: 'stl', l: 'ROB', t: 'Robos', v: raw('stl'), cnt: 1 },
    { k: 'blk', l: 'TAP', t: 'Tapones', v: raw('blk'), cnt: 1 },
    { k: 'tov', l: 'PÉR', t: 'Pérdidas', v: raw('tov'), cnt: 1, low: 1 },
    { k: 'pf', l: 'FP', t: 'Faltas personales', v: raw('pf'), cnt: 1, low: 1, hs: 1 },
    { k: 'pm', l: '+/-', t: 'Más/menos: diferencia de puntos con el jugador en pista', v: raw('pm'), cnt: 1, p: 1, sign: 1 },
    { k: 'efg', l: '%eTC', t: 'Porcentaje efectivo de campo: el triple cuenta como 1,5 canastas', v: D.efg, pct: 1, min: S => S.fga >= 3 * S.gp, hs: 1 },
    { k: 'ts', l: '%TS', t: 'Porcentaje de tiro real: incluye triples y tiros libres', v: D.ts, pct: 1, min: S => S.fga >= 3 * S.gp, hs: 1 },
    { k: 'val', l: 'VAL', t: 'Valoración: puntos + rebotes + asistencias + robos + tapones − tiros fallados − pérdidas', v: D.val, cnt: 1, p: 1 }
  ];
  const TCOLS = SCOLS.filter(c => !c.p);
  const pgMode = () => ui.sx.mode === 'pg';
  function colVal(c, S) {
    let x = c.v(S);
    if (x == null) return null;
    if (c.min && ui.sx.qual && !c.min(S)) return null;
    return c.cnt && pgMode() && S.gp ? x / S.gp : x;
  }
  function colTxt(c, S) {
    const pg = pgMode() && c.cnt && S.gp;
    const one = x => pg ? (x / S.gp).toFixed(1) : String(Math.round(x));
    if (c.ma) return one(S[c.ma[0]]) + '-' + one(S[c.ma[1]]);
    const x = c.v(S);
    if (x == null) return '<span class="mute">—</span>';
    if (c.pct) return x.toFixed(1);
    const t = pg ? (x / S.gp).toFixed(1) : String(Math.round(x));
    return c.sign && x > 0 ? '+' + t : t;
  }
  function sortRows(rows, cols, sort) {
    const c = cols.find(x => x.k === sort.k) || cols[0];
    return rows.map(r => ({ r, v: c.k === 'name' ? null : colVal(c, r.S) })).sort((a, b) => {
      if (a.v == null && b.v == null) return 0; if (a.v == null) return 1; if (b.v == null) return -1;
      return (a.v - b.v) * sort.d;
    }).map(x => x.r);
  }
  const sxTh = (c, sort, act) => `<th class="n s ${c.hs ? 'hide-s' : ''} ${sort.k === c.k ? 'sc' : ''}" data-a="${act}" data-k="${c.k}" title="${esc(c.t)}${c.min ? ' (con «solo habituales», exige un mínimo de intentos)' : ''}">${c.l}${sort.k === c.k ? (sort.d > 0 ? ' ▲' : ' ▼') : ''}</th>`;
  const sxTd = (c, S, sort) => `<td class="n ${c.hs ? 'hide-s' : ''} ${sort.k === c.k ? 'sc' : ''}">${colTxt(c, S)}</td>`;
  // Fuente de datos del panel: la temporada en curso (en vivo) o una archivada.
  // Cada fila de jugador: { pid, p (jugador vivo o null), name, tid, abbr, pos, r (fase regular), po (playoffs) }
  let SXD = null;
  function sxSeasons() {
    const set = new Set([st.season, ...(st.archive || []).map(a => a.s), ...st.history.map(h => h.s)]);
    return [...set].sort((a, b) => b - a);
  }
  const addS = (A, B) => { if (B) for (const k in A) A[k] += B[k] || 0; return A; };
  const teamLabel = r => r.tid >= 0 ? esc(r.abbr) : `<span class="mute">${r.tid === -3 ? 'Ret.' : 'AL'}</span>`;
  // suma de todas las temporadas: las archivadas, las anteriores al archivo (trayectorias) y la actual
  function sxAllTime() {
    const arch = new Set((st.archive || []).map(a => a.s));
    const by = new Map();
    const add = (pid, info, r, po, s) => {
      let x = by.get(pid);
      if (!x) { x = { pid, p: P(pid) || null, name: info.name, tid: info.tid, abbr: info.abbr, pos: info.pos, r: N.emptyStats(), po: N.emptyStats(), last: -1 }; by.set(pid, x); }
      addS(x.r, r); addS(x.po, po);
      if (s > x.last) { x.last = s; x.tid = info.tid; x.abbr = info.abbr; }
    };
    for (const a of st.archive || []) for (const [pid, name, tid, abbr, pos, , r, po] of a.players) add(pid, { name, tid, abbr, pos }, N.unpackS(r), N.unpackS(po), a.s);
    for (const p of st.players) {
      for (const c of p.career) if (!arch.has(c.s)) add(p.pid, { name: N.name(p), tid: -1, abbr: c.t, pos: p.pos }, c.st, c.po, c.s);
      if (p.stats.gp || p.pstats.gp) add(p.pid, { name: N.name(p), tid: p.tid, abbr: p.tid >= 0 ? T(p.tid).abbr : 'AL', pos: p.pos }, p.stats, p.pstats, st.season);
    }
    for (const x of by.values()) if (x.p) { x.tid = x.p.tid; x.abbr = x.p.tid >= 0 ? T(x.p.tid).abbr : 'AL'; x.name = N.name(x.p); x.pos = x.p.pos; }
    const teams = st.teams.map(t => {
      const out = { tid: t.tid, abbr: t.abbr, name: t.city + ' ' + t.name, w: t.w, l: t.l, tst: null };
      const addT = (src, w, l) => {
        out.w += w; out.l += l;
        if (!src) return;
        out.tst = out.tst || {};
        for (const ph of ['r', 'p']) if (src[ph]) { const d = out.tst[ph] = out.tst[ph] || { t: N.emptyStats(), o: N.emptyStats(), w: 0 }; addS(d.t, src[ph].t); addS(d.o, src[ph].o); d.w += src[ph].w; }
      };
      out.w = 0; out.l = 0; addT(t.tst, t.w, t.l);
      for (const a of st.archive || []) { const x = a.teams.find(z => z.tid === t.tid); if (x) addT(x.tst, x.w, x.l); }
      return out;
    });
    const partial = st.history.some(h => !arch.has(h.s));
    return { s: null, all: true, partialTeams: partial, players: [...by.values()], teams };
  }
  function sxData() {
    if (ui.sx.season === 'all') return sxAllTime();
    const want = ui.sx.season === '' ? st.season : +ui.sx.season;
    if (want === st.season) return {
      s: st.season, live: true,
      players: st.players.filter(p => p.stats.gp || p.pstats.gp).map(p => ({ pid: p.pid, p, name: N.name(p), tid: p.tid, abbr: p.tid >= 0 ? T(p.tid).abbr : 'AL', pos: p.pos, r: p.stats, po: p.pstats })),
      teams: st.teams.map(t => ({ tid: t.tid, abbr: t.abbr, name: t.city + ' ' + t.name, w: t.w, l: t.l, tst: t.tst }))
    };
    const a = (st.archive || []).find(z => z.s === want);
    if (a) return {
      s: a.s,
      players: a.players.map(([pid, name, tid, abbr, pos, age, r, po]) => ({ pid, p: P(pid) || null, name, tid, abbr, pos, r: N.unpackS(r), po: N.unpackS(po) })),
      teams: a.teams
    };
    // temporadas anteriores al archivo: solo quedan las trayectorias de los jugadores que siguen en la base de datos
    const players = [];
    for (const p of st.players) for (const c of p.career) if (c.s === want) {
      const t = st.teams.find(z => z.abbr === c.t);
      players.push({ pid: p.pid, p, name: N.name(p), tid: t ? t.tid : -1, abbr: c.t === '-' ? 'AL' : c.t, pos: p.pos, r: c.st, po: c.po || N.emptyStats() });
    }
    return { s: want, partial: true, players, teams: [] };
  }
  const sxNeed = () => Math.max(1, Math.ceil(maxTeamGp() * (SXD.all ? 0.25 : 0.4)));
  const rowS = r => ui.sx.ph === 'p' ? r.po : r.r;
  const maxTeamGp = () => SXD.teams.length && (SXD.teams.some(t => t.tst) || ui.sx.ph === 'r')
    ? Math.max(1, ...SXD.teams.map(t => ui.sx.ph === 'p' ? (t.tst && t.tst.p ? t.tst.p.t.gp : 0) : t.w + t.l))
    : Math.max(1, ...SXD.players.map(r => rowS(r).gp));
  const pName = r => r.p ? plink(r.p) : `<span class="pl" title="Ya no está en la liga">${esc(r.name)}</span>`;
  const pRow = r => r.p ? `class="click ${r.tid === st.user ? 'me' : ''}" data-a="player" data-id="${r.pid}"` : `class="${r.tid === st.user ? 'me' : ''}"`;

  VIEWS.stats = () => {
    const x = ui.sx;
    SXD = sxData();
    const hasPo = SXD.players.some(r => r.po && r.po.gp);
    if (!hasPo) x.ph = 'r';
    const seasons = sxSeasons();
    const seg = (k, opts) => `<div class="tabs" role="group">${opts.map(o => `<button class="${x[k] === o[0] ? 'on' : ''}" data-a="sxset" data-k="${k}" data-v="${o[0]}" aria-pressed="${x[k] === o[0]}">${o[1]}</button>`).join('')}</div>`;
    const top = `<div class="row" style="margin-bottom:12px"><label for="sx-season">Temporada</label><select id="sx-season" data-a="sx" data-k="season"><option value="all" ${SXD.all ? 'selected' : ''}>Toda la historia</option>${seasons.map(z => `<option value="${z === st.season ? '' : z}" ${z === SXD.s ? 'selected' : ''}>${SL(z)}${z === st.season ? ' (actual)' : ''}</option>`).join('')}</select>${seg('tab', [['leaders', 'Líderes'], ['players', 'Jugadores'], ['teams', 'Equipos']])}
      ${hasPo ? seg('ph', [['r', 'Fase regular'], ['p', 'Playoffs']]) : ''}
      ${seg('mode', [['pg', 'Por partido'], ['tot', 'Totales']])}</div>`;
    const body = x.tab === 'players' ? statsPlayers() : x.tab === 'teams' ? statsTeams() : statsLeaders();
    const note = SXD.all && SXD.partialTeams ? '<p class="small mute" style="margin:-4px 0 12px">Las estadísticas de equipo de las temporadas jugadas antes de que existiera el archivo no están incluidas; los balances (V-D) sí, solo desde que hay archivo.</p>' : SXD.partial ? '<p class="small l" style="margin:-4px 0 12px">De esta temporada solo se conservan las estadísticas de los jugadores que siguen en la base de datos; no hay datos de equipos. Las temporadas que se cierren a partir de ahora se archivan completas.</p>' : '';
    return `<div class="head"><div><h1>Estadísticas ${SXD.all ? 'históricas' : SL(SXD.s)}</h1><p>${x.ph === 'p' ? 'Playoffs' : 'Fase regular'} · pulsa en una columna para ordenar; pasa el ratón por encima de la cabecera para ver qué significa.</p></div></div>${top}${note}${body}`;
  };

  function statsLeaders() {
    const cats = [['pts', 'Puntos'], ['reb', 'Rebotes'], ['ast', 'Asistencias'], ['stl', 'Robos'], ['blk', 'Tapones'], ['tp', 'Triples anotados'], ['fgp', '% de tiros de campo'], ['tpp', '% de triples'], ['ftp', '% de tiros libres'], ['ts', '% de tiro real'], ['val', 'Valoración'], ['min', 'Minutos']];
    const need = sxNeed();
    const tot = ui.sx.mode === 'tot';
    const all = SXD.players.filter(r => rowS(r).gp > 0);
    const pool = all.filter(r => rowS(r).gp >= need);
    if (!all.length) return `<p class="mute">${SXD.live ? 'Las estadísticas aparecerán cuando empiece la temporada.' : 'No hay estadísticas guardadas de esa temporada.'}</p>`;
    const keepQ = ui.sx.qual; ui.sx.qual = true;
    const html = `<p class="small mute">${tot ? 'Totales acumulados. En los porcentajes, mínimo ' + need + ' partidos jugados.' : 'Por partido, mínimo ' + need + ' partidos jugados.'}</p><div class="grid3">${cats.map(([k, lab]) => {
      const c = SCOLS.find(z => z.k === k);
      const rows = sortRows((tot && !c.pct ? all : pool).map(r => ({ ...r, S: rowS(r) })), SCOLS, { k, d: -1 }).filter(r => colVal(c, r.S) != null).slice(0, 10);
      return `<div class="card"><h3>${lab}</h3><table><tbody>${rows.map((r, i) => `<tr ${pRow(r)}><td>${i + 1}</td><td>${pName(r)} <span class="small mute">${r.tid >= 0 ? esc(r.abbr) : r.tid === -3 ? 'Ret.' : 'AL'}</span></td><td class="n"><b>${c.ma ? (tot ? Math.round(colVal(c, r.S)) : colVal(c, r.S).toFixed(1)) : colTxt(c, r.S)}</b></td></tr>`).join('')}</tbody></table></div>`;
    }).join('')}</div>`;
    ui.sx.qual = keepQ;
    return html;
  }

  function statsPlayers() {
    const x = ui.sx;
    const need = sxNeed();
    let rows = SXD.players.filter(r => rowS(r).gp > 0).map(r => ({ ...r, S: rowS(r) }));
    if (x.team === 'fa') rows = rows.filter(r => r.tid < 0);
    else if (x.team !== '') rows = rows.filter(r => r.tid === +x.team);
    if (x.pos) rows = rows.filter(r => r.pos === x.pos);
    if (x.qual) rows = rows.filter(r => r.S.gp >= need);
    rows = sortRows(rows, SCOLS, x.ps);
    const n = rows.length, pages = Math.max(1, Math.ceil(n / SX_PAGE));
    x.page = N.clamp(x.page, 0, pages - 1);
    const pg = rows.slice(x.page * SX_PAGE, (x.page + 1) * SX_PAGE);
    const filters = `<div class="row" style="margin-bottom:10px">
      <label for="sx-team">Equipo</label><select id="sx-team" data-a="sx" data-k="team"><option value="">Todos</option><option value="${st.user}" ${x.team === String(st.user) ? 'selected' : ''}>Mi equipo (${esc(T(st.user).abbr)})</option>${st.teams.filter(t => t.tid !== st.user).slice().sort((a, b) => a.city.localeCompare(b.city, 'es')).map(t => `<option value="${t.tid}" ${x.team === String(t.tid) ? 'selected' : ''}>${tname(t)}</option>`).join('')}<option value="fa" ${x.team === 'fa' ? 'selected' : ''}>Sin equipo o retirados</option></select>
      <label for="sx-pos">Posición</label><select id="sx-pos" data-a="sx" data-k="pos"><option value="">Todas</option>${N.POS.map(q => `<option value="${q}" ${x.pos === q ? 'selected' : ''}>${N.POS_NAME[q]}</option>`).join('')}</select>
      <label class="row" style="gap:6px"><input type="checkbox" data-a="sx" data-k="qual" ${x.qual ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--or)"> Solo habituales (${need}+ partidos)</label></div>`;
    const pager = pages > 1 ? `<div class="spread" style="margin-top:10px"><span class="small mute">${x.page * SX_PAGE + 1}-${Math.min(n, (x.page + 1) * SX_PAGE)} de ${n} jugadores</span><div class="row"><button class="btn sm" data-a="sxpage" data-d="-1" ${x.page ? '' : 'disabled'}>‹ Anterior</button><span class="small">Página ${x.page + 1} de ${pages}</span><button class="btn sm" data-a="sxpage" data-d="1" ${x.page < pages - 1 ? '' : 'disabled'}>Siguiente ›</button></div></div>` : `<p class="small mute" style="margin:10px 0 0">${n} jugadores</p>`;
    return `<div class="card">${filters}${n ? `<div class="scroll"><table class="stbl"><thead><tr><th class="n">#</th><th class="sticky">Jugador</th><th>Eq.</th><th class="hide-s">Pos</th>${SCOLS.map(c => sxTh(c, x.ps, 'sxsort')).join('')}</tr></thead><tbody>
      ${pg.map((r, i) => `<tr ${pRow(r)}><td class="n mute">${x.page * SX_PAGE + i + 1}</td><td class="sticky nw">${pName(r)}</td><td>${teamLabel(r)}</td><td class="hide-s">${r.pos}</td>${SCOLS.map(c => sxTd(c, r.S, x.ps)).join('')}</tr>`).join('')}
      </tbody></table></div>` : '<p class="mute">Ningún jugador cumple esos filtros.</p>'}${n ? pager : ''}</div>`;
  }

  function statsTeams() {
    const x = ui.sx, ph = x.ph;
    const rows = SXD.teams.filter(t => t.tst && t.tst[ph] && t.tst[ph].t.gp).map(t => ({ t, X: t.tst[ph], S: x.tm === 'opp' ? t.tst[ph].o : t.tst[ph].t }));
    const seg = `<div class="tabs" role="group">${[['own', 'Ataque (propias)'], ['opp', 'Defensa (de los rivales)'], ['adv', 'Avanzadas']].map(o => `<button class="${x.tm === o[0] ? 'on' : ''}" data-a="sxset" data-k="tm" data-v="${o[0]}" aria-pressed="${x.tm === o[0]}">${o[1]}</button>`).join('')}</div>`;
    if (!rows.length) return `<div class="card">${seg}<p class="mute">${!SXD.live ? 'No hay estadísticas de equipo guardadas de esa temporada.' : st.phase === 'regular' || st.phase === 'playoffs' ? 'Las estadísticas de equipo empiezan a contar a partir del próximo partido.' : 'Aparecerán cuando empiece la temporada.'}</p></div>`;
    let cols;
    if (x.tm === 'adv') {
      const per = (a, b) => b ? a / b * 100 : null;
      cols = [
        { k: 'pace', l: 'RITMO', t: 'Posesiones por partido', v: (S, r) => (D.poss(r.X.t) + D.poss(r.X.o)) / 2 / r.X.t.gp },
        { k: 'ortg', l: 'ORTG', t: 'Rating ofensivo: puntos anotados por cada 100 posesiones', v: (S, r) => per(r.X.t.pts, D.poss(r.X.t)) },
        { k: 'drtg', l: 'DRTG', t: 'Rating defensivo: puntos encajados por cada 100 posesiones (menos es mejor)', v: (S, r) => per(r.X.o.pts, D.poss(r.X.o)), low: 1 },
        { k: 'net', l: 'NETO', t: 'Rating neto: ofensivo menos defensivo', v: (S, r) => per(r.X.t.pts, D.poss(r.X.t)) - per(r.X.o.pts, D.poss(r.X.o)), sign: 1 },
        { k: 'efg', l: '%eTC', t: 'Porcentaje efectivo de campo propio', v: (S, r) => D.efg(r.X.t) },
        { k: 'oefg', l: '%eTC riv.', t: 'Porcentaje efectivo de campo de los rivales (menos es mejor)', v: (S, r) => D.efg(r.X.o), low: 1 },
        { k: 'tovp', l: '%PÉR', t: 'Pérdidas por cada 100 posesiones (menos es mejor)', v: (S, r) => per(r.X.t.tov, D.poss(r.X.t)), low: 1 },
        { k: 'otovp', l: '%PÉR riv.', t: 'Pérdidas provocadas al rival por cada 100 posesiones', v: (S, r) => per(r.X.o.tov, D.poss(r.X.o)) },
        { k: 'orbp', l: '%RO', t: 'Porcentaje de rebotes ofensivos capturados', v: (S, r) => per(r.X.t.orb, r.X.t.orb + r.X.o.drb) },
        { k: 'drbp', l: '%RD', t: 'Porcentaje de rebotes defensivos capturados', v: (S, r) => per(r.X.t.drb, r.X.t.drb + r.X.o.orb) },
        { k: 'ftr', l: 'TL/TC', t: 'Tiros libres intentados por cada 100 tiros de campo', v: (S, r) => per(r.X.t.fta, r.X.t.fga) },
        { k: 'tpr', l: 'T3/TC', t: 'Porcentaje de tiros de campo que son triples', v: (S, r) => per(r.X.t.tpa, r.X.t.fga) }
      ];
      const fmtA = (c, r) => { const v = c.v(null, r); return v == null ? '—' : (c.sign && v > 0 ? '+' : '') + v.toFixed(1); };
      const srt = SCOLS.concat(cols).some(c => c.k === x.ts.k) && cols.some(c => c.k === x.ts.k) ? x.ts : (x.ts = { k: 'net', d: -1 });
      const c0 = cols.find(c => c.k === srt.k);
      const sorted = rows.slice().sort((a, b) => ((c0.v(null, a) ?? -1e9) - (c0.v(null, b) ?? -1e9)) * srt.d);
      return `<div class="card">${seg}<div class="scroll"><table class="stbl"><thead><tr><th class="n">#</th><th class="sticky">Equipo</th><th class="n">V-D</th>${cols.map(c => `<th class="n s ${srt.k === c.k ? 'sc' : ''}" data-a="sxtsort" data-k="${c.k}" title="${esc(c.t)}">${c.l}${srt.k === c.k ? (srt.d > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead><tbody>
        ${sorted.map((r, i) => `<tr class="click ${r.t.tid === st.user ? 'me' : ''}" data-a="team" data-t="${r.t.tid}"><td class="n mute">${i + 1}</td><td class="sticky nw"><span class="mbadge" style="background:${tcol(r.t.tid)}">${esc(r.t.abbr)}</span> <span class="hide-s">${esc(r.t.name)}</span></td><td class="n">${r.X.w}-${r.X.t.gp - r.X.w}</td>${cols.map(c => `<td class="n ${srt.k === c.k ? 'sc' : ''}">${fmtA(c, r)}</td>`).join('')}</tr>`).join('')}
        </tbody></table></div><p class="small mute" style="margin:10px 0 0">Posesiones estimadas: tiros de campo − rebotes ofensivos + pérdidas + 0,44 × tiros libres.</p></div>`;
    }
    cols = TCOLS;
    const srt = cols.some(c => c.k === x.ts.k) ? x.ts : (x.ts = { k: 'pts', d: -1 });
    const dif = r => (r.X.t.pts - r.X.o.pts) / (pgMode() ? r.X.t.gp : 1);
    const sorted = sortRows(rows, cols, srt);
    return `<div class="card">${seg}<div class="scroll"><table class="stbl"><thead><tr><th class="n">#</th><th class="sticky">Equipo</th><th class="n">PJ</th><th class="n">V-D</th>${cols.map(c => sxTh(c, srt, 'sxtsort')).join('')}<th class="n" title="Diferencia de puntos">DIF</th></tr></thead><tbody>
      ${sorted.map((r, i) => `<tr class="click ${r.t.tid === st.user ? 'me' : ''}" data-a="team" data-t="${r.t.tid}"><td class="n mute">${i + 1}</td><td class="sticky nw"><span class="mbadge" style="background:${tcol(r.t.tid)}">${esc(r.t.abbr)}</span> <span class="hide-s">${esc(r.t.name)}</span></td><td class="n">${r.X.t.gp}</td><td class="n">${r.X.w}-${r.X.t.gp - r.X.w}</td>${cols.map(c => sxTd(c, r.S, srt)).join('')}<td class="n ${dif(r) > 0 ? 'w' : dif(r) < 0 ? 'l' : ''}">${dif(r) > 0 ? '+' : ''}${pgMode() ? dif(r).toFixed(1) : Math.round(dif(r))}</td></tr>`).join('')}
      </tbody></table></div>${x.tm === 'opp' ? '<p class="small mute" style="margin:10px 0 0">Lo que han hecho los rivales contra cada equipo: en puntos, porcentajes y pérdidas, cuanto menos, mejor defensa.</p>' : ''}</div>`;
  }

  function capacity() {
    const c = N.capFor(st.season), pay = N.payroll(st, st.user), t = T(st.user), ex = N.exceptions(st.season), used = t.mleUsed || 0;
    const parts = [];
    if (pay < c.cap) parts.push('Espacio salarial: <b>' + M(c.cap - pay) + '</b>');
    if (pay <= c.cap) parts.push('Room exception: ' + M(Math.max(0, ex.room - used)));
    else if (pay < c.apron1 && t.mleType !== 't') parts.push('MLE no contribuyente: <b>' + M(Math.max(0, ex.nt - used)) + '</b> (hasta 4 años, te limita al 1er apron)');
    else if (pay < c.apron2 && t.mleType !== 'nt') parts.push('MLE de contribuyente: <b>' + M(Math.max(0, ex.t - used)) + '</b> (hasta 2 años)');
    else parts.push('Sin excepción disponible (sobre el 2º apron)');
    parts.push('Contratos mínimos siempre (máx. 2 años)');
    if (t.hardCap) parts.push('<span class="l">Hard cap en el 1er apron</span>');
    return parts.join(' · ');
  }
  VIEWS.fa = () => {
    let html = `<div class="head"><div><h1>Agentes libres</h1><p>${capacity()}</p></div><div class="row"><label for="fapos">Posición</label><select id="fapos" data-a="fapos"><option value="">Todas</option>${N.POS.map(p => `<option value="${p}" ${ui.faPos === p ? 'selected' : ''}>${N.POS_NAME[p]}</option>`).join('')}</select><label for="fanat">Nacionalidad</label><select id="fanat" data-a="fanat"><option value="">Todas</option><option value="INT" ${ui.faNat === 'INT' ? 'selected' : ''}>Internacionales</option>${N.NAT.slice().sort((a, b) => a.n.localeCompare(b.n, 'es')).map(c => `<option value="${c.c}" ${ui.faNat === c.c ? 'selected' : ''}>${esc(c.n)}</option>`).join('')}</select></div></div>`;
    if (st.phase === 'resign') {
      const mine = N.roster(st, st.user).filter(p => p.expiring);
      html += `<div class="card"><h2>Tus contratos terminados</h2><p class="small mute">Puedes renovarlos con derechos Bird aunque superes el tope. Si no lo haces, al abrir la agencia libre quedarán libres y su derecho ocupará espacio (cap hold) hasta que firmen o renuncies a él.</p>
        ${mine.length ? `<div class="scroll"><table><thead><tr><th>Jugador</th><th>Pos</th><th class="n">Edad</th><th class="n">MED</th><th class="n">Salario anterior</th><th class="n">Pide</th><th>Derechos</th><th></th></tr></thead><tbody>${mine.map(p => `<tr><td>${plink(p)}</td><td>${p.pos}</td><td class="n">${p.age}</td><td class="n">${ovrB(p.ovr)}</td><td class="n">${M(p.prevAmt || 0)}</td><td class="n nw">${M(p.dem.amt)} × ${p.dem.years}</td><td>${{ full: 'Bird', early: 'Early Bird', non: 'Non-Bird' }[p.birdLvl] || ''}</td><td class="nw"><button class="btn sm or" data-a="neg" data-id="${p.pid}" data-m="resign">Renovar</button> <button class="btn sm" data-a="letgo" data-id="${p.pid}">Dejar marchar</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="mute">Ninguno.</p>'}</div>`;
    }
    const holds = st.players.filter(p => p.tid === -1 && p.bird === st.user);
    if (holds.length) html += `<div class="card"><h3>Tus derechos (cap holds)</h3><table><tbody>${holds.map(p => `<tr><td>${plink(p)}</td><td class="n">MED ${p.ovr}</td><td class="n">Hold ${M(p.holdAmt)}</td><td class="nw"><button class="btn sm or" data-a="neg" data-id="${p.pid}" data-m="sign">Negociar</button> <button class="btn sm" data-a="renounce" data-id="${p.pid}">Renunciar</button></td></tr>`).join('')}</tbody></table></div>`;
    const fas = st.players.filter(p => p.tid === -1 && (!ui.faPos || p.pos === ui.faPos) && (!ui.faNat || (ui.faNat === 'INT' ? p.nat !== 'USA' : p.nat === ui.faNat))).sort((a, b) => b.ovr - a.ovr).slice(0, 120);
    html += `<div class="card"><h2>Mercado</h2><div class="scroll"><table><thead><tr><th>Jugador</th><th>Pos</th><th class="hide-s">Nac</th><th class="n">Edad</th><th class="n">MED</th><th class="n">POT</th><th class="n">Pide</th><th class="n hide-s">Años</th><th></th></tr></thead><tbody>
      ${fas.map(p => { if (!p.dem) p.dem = N.demand(st, p); return `<tr><td>${plink(p)} ${p.inj ? '<span class="tag inj">Lesión</span>' : ''}</td><td>${p.pos}</td><td class="hide-s">${natB(p)}</td><td class="n">${p.age}</td><td class="n">${ovrB(p.ovr)}</td><td class="n"><span class="stars">${stars(p.pot)}</span></td><td class="n">${M(p.dem.amt)}</td><td class="n hide-s">${p.dem.years}</td><td><button class="btn sm" data-a="neg" data-id="${p.pid}" data-m="sign">Negociar</button></td></tr>`; }).join('') || '<tr><td colspan="9" class="mute">No hay agentes libres con esos filtros.</td></tr>'}
    </tbody></table></div></div>`;
    return html;
  };

  // ---------- traspasos ----------
  function trSides() {
    const tr = ui.tr;
    return [{ tid: st.user, pids: tr.a, picks: tr.pa }, { tid: tr.tid, pids: tr.b, picks: tr.pb }];
  }
  VIEWS.trade = () => {
    const tr = ui.tr;
    if (tr.tid == null || tr.tid === st.user) tr.tid = st.teams.find(t => t.tid !== st.user).tid;
    const [A, B] = trSides();
    const list = (tid, sel, psel, side) => {
      const ros = N.roster(st, tid).sort((a, b) => b.contract.amt - a.contract.amt);
      const picks = st.picks.filter(k => k.tid === tid).sort((a, b) => a.season - b.season || a.round - b.round);
      return ros.map(p => `<label class="chk"><input type="checkbox" data-a="trp" data-s="${side}" data-id="${p.pid}" ${sel.includes(p.pid) ? 'checked' : ''}><span class="g">${plink(p)} <span class="small mute">${p.pos} · ${p.age} años</span> ${statusTags(p)}</span><span>${ovrB(p.ovr)}</span><span class="n nw" style="width:92px;text-align:right">${p.expiring ? 'Expira' : M(p.contract.amt)}</span></label>`).join('') +
        picks.map(k => `<label class="chk"><input type="checkbox" data-a="trk" data-s="${side}" data-id="${k.id}" ${psel.includes(k.id) ? 'checked' : ''}><span class="g">Elección ${esc(N.pickName(st, k))}</span></label>`).join('');
    };
    let verdict = '';
    if (A.pids.length + A.picks.length + B.pids.length + B.picks.length) {
      const chk = N.tradeCheck(st, A, B);
      const ev = N.tradeEval(st, tr.tid, B, A);
      const ratio = N.clamp(ev.vGet / Math.max(0.5, ev.vGive + 1.5 * (st.difficulty || 1)), 0, 1.3);
      const iA = chk.info[st.user], iB = chk.info[tr.tid];
      verdict = `<div class="card"><h3>Resumen</h3><div class="scroll"><table><thead><tr><th></th><th class="n">Sale</th><th class="n">Entra</th><th class="n">Masa después</th><th class="n">Plantilla</th></tr></thead><tbody>
        <tr><td>${esc(T(st.user).abbr)}</td><td class="n">${M(iA.out)}</td><td class="n">${M(iA.inn)}</td><td class="n">${M(iA.after)}</td><td class="n">${iA.n}</td></tr>
        <tr><td>${esc(T(tr.tid).abbr)}</td><td class="n">${M(iB.out)}</td><td class="n">${M(iB.inn)}</td><td class="n">${M(iB.after)}</td><td class="n">${iB.n}</td></tr></tbody></table></div>
        <p class="small">${esc(T(st.user).abbr)}: ${esc(iA.rule)}<br>${esc(T(tr.tid).abbr)}: ${esc(iB.rule)}</p>
        ${chk.ok ? '<p class="ok">El traspaso cumple las reglas salariales.</p>' : `<ul class="errs">${chk.errs.map(e => `<li>${esc(e)}</li>`).join('')}</ul>`}
        <div class="spread"><b>Interés de ${esc(T(tr.tid).abbr)}</b><span class="${ev.ok ? 'ok' : 'l'}">${ev.ok ? 'Lo aceptarían' : ratio > 0.8 ? 'Casi: piden un poco más' : 'Lejos de lo que buscan'}</span></div>
        <div class="meter" style="margin:6px 0 4px"><i style="width:${Math.min(100, ratio / 1.3 * 100)}%;background:${ev.ok ? 'var(--win)' : 'var(--or)'}"></i></div>
        <p class="small mute">Su situación: ${ev.mode === 'rebuild' ? 'reconstrucción (valoran juventud y elecciones)' : ev.mode === 'contend' ? 'aspirante (valoran rendimiento inmediato)' : 'zona media'}.</p>
        <div class="row"><button class="btn or" data-a="propose" ${chk.ok ? '' : 'disabled'}>Proponer traspaso</button><button class="btn" data-a="askai">¿Qué pedirían?</button><button class="btn" data-a="trclear">Vaciar</button></div></div>`;
    }
    return `<div class="head"><div><h1>Traspasos</h1><p>${st.phase === 'regular' ? (st.day <= st.deadline ? 'Fecha límite: ' + esc(N.dateOf(st, st.deadline)) : 'La fecha límite ya ha pasado.') : st.phase === 'playoffs' ? 'Mercado cerrado durante los playoffs.' : 'Mercado abierto (pretemporada/verano: plantillas de hasta 21).'}</p></div>
      <div class="row"><label for="trteam">Negociar con</label><select id="trteam" data-a="trteam">${st.teams.filter(t => t.tid !== st.user).map(t => `<option value="${t.tid}" ${t.tid === tr.tid ? 'selected' : ''}>${tname(t)}</option>`).join('')}</select></div></div>
      ${verdict}
      <div class="trade" style="margin-top:16px"><div class="card"><h3>${tname(T(st.user))} envía</h3>${list(st.user, tr.a, tr.pa, 'a')}</div><div class="card"><h3>${tname(T(tr.tid))} envía</h3><p class="small mute" style="margin:0 0 6px">${esc(N.capStatus(st, tr.tid).label)} · ${M(N.payroll(st, tr.tid))}</p>${list(tr.tid, tr.b, tr.pb, 'b')}</div></div>
      <p class="small mute">Sin dinero en efectivo ni fichajes recientes. Los equipos sobre el 1er apron no pueden recibir más salario del que envían; sobre el 2º apron tampoco pueden juntar varios contratos para igualar.</p>`;
  };
  // la IA propone qué activos del usuario quiere para equilibrar
  function aiAsk() {
    const tr = ui.tr, them = tr.tid, mode = N.teamMode(st, them);
    const giveB = { tid: them, pids: tr.b.slice(), picks: tr.pb.slice() };
    const need = giveB.pids.reduce((a, id) => a + N.playerValue(st, P(id), mode), 0) + giveB.picks.reduce((a, id) => a + N.pickValue(st, st.picks.find(k => k.id === id), mode), 0) + (st.difficulty || 1) * 1.5 + 0.5;
    const assets = N.roster(st, st.user).filter(p => !(p.noTradeSeason === st.season && ((st.phase === 'regular' && st.day < p.noTrade) || (N.offseason(st) && st.phase !== 'draft')))).map(p => ({ t: 'p', id: p.pid, v: N.playerValue(st, p, mode), sal: p.contract.amt }))
      .concat(st.picks.filter(k => k.tid === st.user).map(k => ({ t: 'k', id: k.id, v: N.pickValue(st, k, mode), sal: 0 })));
    let best = null;
    for (let i = 0; i < 400; i++) {
      const pool = N.R.shuffle(assets.slice()); const pick = []; let v = 0;
      for (const a of pool) { if (v >= need) break; if (a.v <= 0 && a.t === 'k') continue; if (N.R.f() < 0.5) continue; pick.push(a); v += a.v; }
      if (v < need) continue;
      const A = { tid: st.user, pids: pick.filter(a => a.t === 'p').map(a => a.id), picks: pick.filter(a => a.t === 'k').map(a => a.id) };
      let chk = N.tradeCheck(st, A, giveB);
      if (!chk.ok) {
        // intenta añadir un salario de relleno de poco valor
        const fill = assets.filter(a => a.t === 'p' && !A.pids.includes(a.id)).sort((a, b) => a.v - b.v).slice(0, 4);
        for (const f of fill) { A.pids.push(f.id); chk = N.tradeCheck(st, A, giveB); if (chk.ok) break; A.pids.pop(); }
      }
      if (!chk.ok) continue;
      if (!N.tradeEval(st, them, giveB, A).ok) continue;
      const cost = v;
      if (!best || cost < best.cost) best = { A, cost };
    }
    if (!best) { toast(T(them).abbr + ' no encuentra una combinación válida con tu plantilla.'); return; }
    tr.a = best.A.pids; tr.pa = best.A.picks;
    toast('Propuesta de ' + T(them).abbr + ' cargada. Revísala antes de aceptar.');
    render();
  }

  VIEWS.draft = () => {
    const dy = st.season + 1;
    const myPicks = st.picks.filter(k => k.tid === st.user).sort((a, b) => a.season - b.season || a.round - b.round);
    const pool = st.players.filter(p => p.tid === -2 && p.draftYear === dy).sort((a, b) => (b.scout.pot * 0.65 + b.scout.ovr * 0.35) - (a.scout.pot * 0.65 + a.scout.ovr * 0.35));
    let board = '';
    if (st.phase === 'draft') {
      const o = st.draft.order[st.draft.idx];
      const myTurn = o && o.tid === st.user;
      board = `<div class="card"><div class="spread"><h2>${o ? (myTurn ? '¡Te toca elegir! Número ' + (o.round === 1 ? o.n : 30 + o.n) : 'En el reloj: ' + tname(T(o.tid)) + ' (nº ' + (o.round === 1 ? o.n : 30 + o.n) + ')') : 'Draft terminado'}</h2>
        <div class="row">${o && !myTurn ? '<button class="btn or" data-a="continue">Simular hasta mi turno</button>' : ''}${o ? '<button class="btn" data-a="sim" data-k="draftall">Autoelegir el resto</button>' : ''}</div></div>
        <div class="scroll" style="max-height:300px;overflow-y:auto"><table><tbody>${st.draft.order.map((x, i) => `<tr class="${x.tid === st.user ? 'me' : ''}"><td class="n">${x.round === 1 ? x.n : 30 + x.n}</td><td>${esc(T(x.tid).abbr)}${x.orig !== x.tid ? ' <span class="small mute">(de ' + esc(T(x.orig).abbr) + ')</span>' : ''}</td><td>${x.pid ? plink(P(x.pid)) + ' <span class="small mute">' + P(x.pid).pos + '</span>' : i === st.draft.idx ? '<b>Eligiendo…</b>' : ''}</td></tr>`).join('')}</tbody></table></div></div>`;
    }
    const myTurn = st.phase === 'draft' && st.draft.order[st.draft.idx] && st.draft.order[st.draft.idx].tid === st.user;
    return `<div class="head"><div><h1>Draft ${dy}</h1><p>Lotería entre los 14 equipos sin playoffs para las 4 primeras elecciones. Contratos de rookie según la escala: 4 años en 1ª ronda, 2 en 2ª.</p></div></div>
      ${board}
      <div class="grid2" style="margin-top:16px"><div class="card"><h2>Prospectos</h2><p class="small mute">Informe de los ojeadores: valoración y potencial estimados (pueden fallar).</p><div class="scroll"><table><thead><tr><th>#</th><th>Jugador</th><th>Pos</th><th>Nac</th><th class="n">Edad</th><th class="n">Alt</th><th class="n">MED est.</th><th class="n">POT est.</th><th></th></tr></thead><tbody>
        ${pool.map((p, i) => `<tr><td>${i + 1}</td><td>${plink(p)}</td><td>${p.pos}</td><td>${natB(p)}</td><td class="n">${p.age}</td><td class="n">${p.hgt}</td><td class="n">${p.scout.ovr - 3}-${p.scout.ovr + 3}</td><td class="n"><span class="stars">${stars(p.scout.pot)}</span></td><td>${myTurn ? `<button class="btn sm or" data-a="draftpick" data-id="${p.pid}">Elegir</button>` : ''}</td></tr>`).join('')}
      </tbody></table></div></div>
      <div class="card"><h3>Tus elecciones</h3>${myPicks.length ? `<ul class="news">${myPicks.map(k => `<li>${esc(N.pickName(st, k))}</li>`).join('')}</ul>` : '<p class="mute">No tienes elecciones de draft.</p>'}</div></div>`;
  };

  VIEWS.finances = () => {
    const t = T(st.user), s0 = st.season, seasons = [s0, s0 + 1, s0 + 2, s0 + 3];
    const ros = N.roster(st, st.user).sort((a, b) => b.contract.amt - a.contract.amt);
    const dead = st.dead.filter(d => d.tid === st.user);
    const holds = st.players.filter(p => p.tid === -1 && p.bird === st.user && p.holdAmt);
    const cell = v => v ? `<td class="n">${M(v)}</td>` : '<td class="n mute">—</td>';
    const tax = N.taxBill(st, st.user);
    const ex = N.exceptions(s0);
    return `<div class="head"><div><h1>Tope salarial y finanzas</h1><p>${esc(N.capStatus(st, st.user).label)} · Impuesto previsto: ${tax ? '<b class="l">' + M(tax) + '</b>' : 'ninguno'}</p></div></div>
    <div class="card"><h3>Temporada ${SL(s0)}</h3>${ladder(st.user)}</div>
    <div class="card"><h2>Hoja salarial</h2><div class="scroll"><table><thead><tr><th>Jugador</th><th class="n">MED</th>${seasons.map(s => `<th class="n">${SL(s)}</th>`).join('')}</tr></thead><tbody>
      ${ros.map(p => `<tr><td>${plink(p)} ${p.expiring ? '<span class="tag or">Expira</span>' : ''}</td><td class="n">${p.ovr}</td>${seasons.map(s => cell(N.salaryIn(p, s))).join('')}</tr>`).join('')}
      ${holds.map(p => `<tr><td>Cap hold: ${plink(p)}</td><td></td>${cell(p.holdAmt)}<td colspan="3"></td></tr>`).join('')}
      ${dead.map(d => `<tr><td class="mute">Dinero muerto: ${esc(d.name)}</td><td></td>${seasons.map(s => cell(d.from <= s && d.exp >= s ? d.amt : 0)).join('')}</tr>`).join('')}
      <tr><td><b>Total</b></td><td></td>${seasons.map(s => `<td class="n"><b>${M(N.payroll(st, st.user, s))}</b></td>`).join('')}</tr>
      <tr><td class="mute">Tope</td><td></td>${seasons.map(s => `<td class="n mute">${M(N.capFor(s).cap)}</td>`).join('')}</tr>
      <tr><td class="mute">Umbral del impuesto</td><td></td>${seasons.map(s => `<td class="n mute">${M(N.capFor(s).tax)}</td>`).join('')}</tr>
    </tbody></table></div></div>
    <div class="grid2" style="margin-top:16px"><div class="card"><h3>Excepciones ${SL(s0)}</h3><table><tbody>
      <tr><td>MLE no contribuyente</td><td class="n">${M(ex.nt)}</td></tr><tr><td>MLE de contribuyente</td><td class="n">${M(ex.t)}</td></tr><tr><td>Room exception</td><td class="n">${M(ex.room)}</td></tr>
      <tr><td>Usado esta temporada</td><td class="n">${M(t.mleUsed || 0)}</td></tr><tr><td>Mínimo (rookie / 10+ años)</td><td class="n">${M(N.minSalary(0, s0))} / ${M(N.minSalary(10, s0))}</td></tr>
      <tr><td>Máximo (0-6 / 7-9 / 10+ años)</td><td class="n">${M(N.maxSalary(0, s0))} / ${M(N.maxSalary(7, s0))} / ${M(N.maxSalary(10, s0))}</td></tr></tbody></table></div>
    <div class="card"><h3>Cuentas del club</h3><table><tbody><tr><td>Ingresos de la temporada</td><td class="n w">${M(t.rev)}</td></tr><tr><td>Gastos (salarios e impuesto)</td><td class="n l">${M(t.exp)}</td></tr><tr><td>Balance</td><td class="n"><b>${M(t.rev - t.exp)}</b></td></tr><tr><td>Caja</td><td class="n">${M(t.cash)}</td></tr><tr><td>Ambiente de la afición</td><td class="n">${Math.round(t.hype)}/100</td></tr></tbody></table>
      <p class="row" style="margin-top:10px"><label for="ticket">Precio medio de la entrada ($)</label><input id="ticket" type="number" min="30" max="400" step="5" value="${t.ticket}" data-a="ticket" style="width:110px"></p>
      <p class="small mute">Subir precios aumenta la recaudación por espectador pero vacía asientos.</p></div></div>`;
  };

  VIEWS.league = () => {
    if (ui.teamView == null || ui.teamView === st.user) ui.teamView = st.teams.find(t => t.tid !== st.user).tid;
    const t = T(ui.teamView);
    return `<div class="head"><div><h1>${tname(t)}</h1><p>${t.w}-${t.l} · Conferencia ${t.conf === 'E' ? 'Este' : 'Oeste'}, división ${esc(t.div)} · ${esc(N.capStatus(st, t.tid).label)} · Masa ${M(N.payroll(st, t.tid))} · Situación: ${{ rebuild: 'reconstrucción', contend: 'aspirante', mid: 'zona media' }[N.teamMode(st, t.tid)]}</p></div>
      <div class="row"><select data-a="teamsel" aria-label="Equipo">${st.teams.filter(x => x.tid !== st.user).map(x => `<option value="${x.tid}" ${x.tid === t.tid ? 'selected' : ''}>${tname(x)}</option>`).join('')}</select><button class="btn or" data-a="tradewith" data-t="${t.tid}">Negociar traspaso</button></div></div>
      <div class="card">${rosterTable(t.tid)}</div>
      <div class="card"><h3>Elecciones de draft</h3><p>${st.picks.filter(k => k.tid === t.tid).map(k => esc(N.pickName(st, k))).join(' · ') || 'Ninguna'}</p></div>`;
  };

  VIEWS.history = () => {
    const arc = s => (st.archive || []).find(a => a.s === s);
    const rows = sxSeasons().filter(s => s !== st.season).map(s => ({ s, h: st.history.find(x => x.s === s), a: arc(s) }));
    const mine = r => { if (!r.a) return '<span class="mute">—</span>'; const t = r.a.teams[r.a.user]; return `${esc(t.abbr)} <b>${t.w}-${t.l}</b>`; };
    const best = r => { if (!r.a) return '—'; const t = r.a.teams.slice().sort((x, y) => y.w - x.w)[0]; return `${esc(t.abbr)} ${t.w}-${t.l}`; };
    return `<div class="head"><div><h1>Historial</h1><p>Campeones, premios y estadísticas de cada temporada terminada. Pulsa en una temporada para ver todas sus estadísticas.</p></div></div>
    ${rows.length ? `<div class="card"><div class="scroll"><table><thead><tr><th>Temporada</th><th>Campeón</th><th>Finalista</th><th class="n">Serie</th><th class="hide-s">Mejor balance</th><th>MVP</th><th class="hide-s">Rookie del año</th><th class="hide-s">Mejor defensor</th><th>Tu equipo</th></tr></thead><tbody>${rows.map(({ s, h, a }) => `<tr class="${h && h.champ === (a ? a.user : st.user) ? 'me' : ''}"><td class="nw"><a href="#" class="pl" data-a="histstats" data-s="${s}" title="Ver las estadísticas de esa temporada"><b>${SL(s)}</b> ›</a></td><td>${h ? `<b>${tname(T(h.champ))}</b>` : '—'}</td><td>${h ? esc(T(h.runner).abbr) : '—'}</td><td class="n">${h ? h.score : '—'}</td><td class="hide-s nw">${best({ a })}</td><td>${h && h.mvp ? esc(h.mvp.n + ' (' + h.mvp.t + ')') : '—'}</td><td class="hide-s">${h && h.roy ? esc(h.roy.n + ' (' + h.roy.t + ')') : '—'}</td><td class="hide-s">${h && h.dpoy ? esc(h.dpoy.n + ' (' + h.dpoy.t + ')') : '—'}</td><td class="nw">${mine({ a })}</td></tr>`).join('')}</tbody></table></div></div>` : '<p class="mute">Todavía no se ha completado ninguna temporada.</p>'}`;
  };

  VIEWS.rules = () => {
    const c = N.capFor(st.season), ex = N.exceptions(st.season);
    return `<div class="head"><div><h1>Reglamento</h1><p>Versión simplificada del convenio colectivo de la NBA (2023), con cifras aproximadas de ${SL(st.season)}. Crecen un 6% cada temporada.</p></div></div>
    <div class="grid3">
      <div class="card"><h3>Tope salarial (soft cap)</h3><p>Tope ${M(c.cap)}. Por debajo puedes fichar a cualquiera con tu espacio. Por encima solo puedes fichar con excepciones, contratos mínimos o renovando a tus propios jugadores con derechos Bird. Suelo salarial: 90% del tope; si no llegas, pagas la diferencia.</p></div>
      <div class="card"><h3>Impuesto de lujo y aprons</h3><p>Umbral ${M(c.tax)}: pagas 1,50 $ por cada dólar en los primeros 5M, 1,75 en los siguientes, 2,50, 3,25 y +0,50 por cada tramo extra. 1er apron ${M(c.apron1)}: no puedes recibir más salario del que envías en un traspaso ni usar la MLE completa. 2º apron ${M(c.apron2)}: además no puedes juntar contratos para igualar salarios.</p></div>
      <div class="card"><h3>Excepciones</h3><p>MLE no contribuyente ${M(ex.nt)} (hasta 4 años; usarla te pone hard cap en el 1er apron). MLE de contribuyente ${M(ex.t)} (2 años). Room exception ${M(ex.room)} para equipos que usan su espacio. Contrato mínimo: siempre disponible, máximo 2 años.</p></div>
      <div class="card"><h3>Derechos Bird</h3><p>Tras 3 temporadas en tu equipo (o un contrato de rookie de 1ª ronda) puedes renovarle hasta el máximo superando el tope y hasta 5 años. Early Bird (2 años): hasta el 175% de su salario. Non-Bird: hasta el 120%. Mientras esté libre, su cap hold cuenta en tu masa salarial hasta que firme o renuncies.</p></div>
      <div class="card"><h3>Traspasos</h3><p>Equipos bajo el tope tras el traspaso: sin límite. Por encima: puedes recibir el 200% + 250 mil si envías hasta 7,5M; lo enviado + 7,5M hasta 29M; y el 125% + 250 mil por encima. Los recién fichados no se pueden traspasar hasta mediados de diciembre (o 30 días si fichan en temporada). Fecha límite al 60% del calendario. Sin traspasos en playoffs.</p></div>
      <div class="card"><h3>Contratos</h3><p>Máximo: 25% del tope (0-6 años de experiencia), 30% (7-9) o 35% (10+). Mínimo según experiencia: de ${M(N.minSalary(0, st.season))} a ${M(N.minSalary(10, st.season))}. Despedir a un jugador deja su salario como dinero muerto; con la cláusula stretch se reparte en 2×años + 1 temporadas. Plantilla: 13-15 jugadores en temporada, hasta 21 en verano.</p></div>
      <div class="card"><h3>Temporada</h3><p>82 partidos: 4 contra 10 rivales de conferencia, 3 contra otros 4 y 2 contra cada equipo de la otra conferencia. Del 1 al 6 entran directos a playoffs; del 7 al 10 juegan el play-in. Eliminatorias al mejor de 7 con formato 2-2-1-1-1.</p></div>
      <div class="card"><h3>Draft</h3><p>Dos rondas. Los 14 equipos sin playoffs sortean las 4 primeras elecciones (14% de opciones para los tres peores). La 1ª ronda firma la escala de rookie (4 años); la 2ª, el mínimo por 2 años.</p></div>
      <div class="card"><h3>Partidos</h3><p>Cuartos de 12 minutos y prórrogas de 5. Cada jugador se elimina con 6 faltas personales. Un equipo entra en bonus (dos tiros libres por cualquier falta) desde su 5ª falta del cuarto (4ª en la prórroga) o a partir de su 2ª falta en los dos últimos minutos de un periodo. Las faltas en ataque no cuentan como falta de equipo. El equipo local juega con una pequeña ventaja. En los finales ajustados hay faltas intencionadas, posesiones largas del que gana y tiros rápidos o triples del que pierde.</p></div>
      <div class="card"><h3>Simplificaciones</h3><p>Salarios planos (sin subidas anuales), sin contratos two-way ni G League, sin dinero en efectivo en traspasos, sin opciones de jugador o de equipo, sin impuesto de reincidente.</p></div>
    </div>`;
  };

  VIEWS.save = () => {
    const saves = ui.saves || [];
    const cur = saves.find(m => m.id === ui.slot), others = saves.filter(m => m.id !== ui.slot);
    if (!ui.usageAt || Date.now() - ui.usageAt > 5000) { ui.usageAt = Date.now(); S.usage().then(x => { ui.usage = x; if (st && st.view === 'save') render(); }); }
    const us = ui.usage || {};
    const status = ui.stale ? '<span class="l">No se guarda: esta partida se ha abierto en otra pestaña.</span>'
      : ui.saveErr ? `<span class="l">Error al guardar: ${esc(ui.saveErr)}</span>`
      : cur ? `<span class="ok">Guardada automáticamente · ${when(cur.updated)}</span>` : '<span class="mute">Guardando…</span>';
    return `<div class="head"><div><h1>Partidas</h1><p>Cada partida se guarda sola en este navegador después de cada acción. Puedes tener tantas como quieras.</p></div>
      <div class="row"><button class="btn or" data-a="menu">Nueva partida o cambiar de partida</button></div></div>
    <div class="grid2"><div class="card"><h3>Partida actual</h3>
      <p class="row"><label for="savename">Nombre</label><input id="savename" type="text" maxlength="60" value="${esc(st.saveName || defName(st))}" style="flex:1;min-width:180px"><button class="btn" data-a="rename">Renombrar</button></p>
      <table><tbody>
        <tr><td class="mute">Equipo</td><td>${tname(T(st.user))} · ${T(st.user).w}-${T(st.user).l}</td></tr>
        <tr><td class="mute">Momento</td><td>${esc(phaseText())}</td></tr>
        <tr><td class="mute">Creada</td><td>${when(st.created)}</td></tr>
        <tr><td class="mute">Estado</td><td>${status}</td></tr>
        <tr><td class="mute">Tamaño</td><td>${kb(cur && cur.size)}</td></tr></tbody></table>
      <div class="row" style="margin-top:12px"><button class="btn" data-a="dlslot" data-id="${esc(ui.slot)}">Descargar copia (.json)</button><button class="btn" data-a="dup">Guardar una copia aparte</button><button class="btn" data-a="export">Copiar como texto</button></div>
      <p class="small mute">«Guardar una copia aparte» crea otra partida con el estado actual, útil antes de un traspaso arriesgado o del draft. Sigues jugando en esta.</p>
      <div class="row"><button class="btn danger" data-a="askdel" data-id="${esc(ui.slot)}">Borrar esta partida</button></div></div>
    <div>${importCard(true)}
      <div class="card"><h3>Almacenamiento del navegador</h3><table><tbody>
        <tr><td class="mute">Dónde</td><td>${S.kind === 'idb' ? 'IndexedDB' : 'localStorage (espacio limitado a unos 5 MB)'}</td></tr>
        ${us.used != null ? `<tr><td class="mute">Ocupado</td><td>${kb(us.used)}${us.quota ? ' de ' + kb(us.quota) + ' disponibles' : ''}</td></tr>` : ''}
        <tr><td class="mute">Persistente</td><td>${us.persisted ? '<span class="ok">Sí</span>: el navegador no borrará las partidas aunque le falte espacio' : 'No: si al navegador le falta espacio podría borrar datos de este sitio'}</td></tr></tbody></table>
        ${us.persisted ? '' : '<p class="row" style="margin-top:10px"><button class="btn" data-a="askpersist">Pedir almacenamiento persistente</button></p>'}
        <p class="small mute">Borrar los datos de navegación de este sitio borra también las partidas. Para no perder nada, descarga copias de vez en cuando.</p></div></div></div>
    <div class="card" style="margin-top:16px"><h3>Otras partidas en este navegador</h3>${others.length ? savesTable(others, ui.slot) : '<p class="mute">No hay más partidas. Usa «Nueva partida o cambiar de partida» para empezar otra sin perder esta.</p>'}</div>`;
  };

  // ---------- modales ----------
  function playerModal(id) {
    const p = P(id); if (!p) return;
    const own = p.tid === st.user;
    const av = v => { v = Math.round(v); return `<span class="av ${v >= 18 ? 'v5' : v >= 15 ? 'v4' : v >= 11 ? 'v3' : v >= 6 ? 'v2' : 'v1'}">${v}</span>`; };
    const S = p.stats;
    const team = p.tid >= 0 ? tname(T(p.tid)) : p.tid === -1 ? 'Agente libre' : p.tid === -2 ? 'Prospecto del draft ' + p.draftYear : 'Retirado';
    let contract = '';
    if (p.tid >= 0) contract = `${M(p.contract.amt)} por temporada hasta ${SL(p.contract.exp)}${p.contract.rookie ? ' (contrato de rookie)' : ''}${p.ext ? `. Renovado: ${M(p.ext.amt)} hasta ${SL(p.ext.exp)}` : ''}.`;
    else if (p.tid === -1) contract = `Pide ${M(p.dem ? p.dem.amt : 0)} durante ${p.dem ? p.dem.years : 1} año(s).${p.bird === st.user ? ' Tienes sus derechos Bird.' : ''}`;
    const acts = [];
    if (own) {
      if ((st.phase === 'regular' || st.phase === 'preseason') && p.contract.exp === st.season && !p.ext) acts.push(`<button class="btn or" data-a="neg" data-id="${p.pid}" data-m="ext">Ofrecer renovación</button>`);
      if (p.expiring) acts.push(`<button class="btn or" data-a="neg" data-id="${p.pid}" data-m="resign">Renovar</button>`);
      if (st.phase !== 'playoffs') acts.push(`<button class="btn" data-a="totrade" data-id="${p.pid}">Ofrecer en traspaso</button>`);
      acts.push(`<button class="btn danger" data-a="askwaive" data-id="${p.pid}">Despedir</button>`);
    } else if (p.tid >= 0 && st.phase !== 'playoffs') acts.push(`<button class="btn or" data-a="totrade" data-id="${p.pid}">Pedir en traspaso</button>`);
    else if (p.tid === -1) acts.push(`<button class="btn or" data-a="neg" data-id="${p.pid}" data-m="sign">Negociar contrato</button>`);
    if (p.tid === -2 && st.phase === 'draft' && st.draft.order[st.draft.idx] && st.draft.order[st.draft.idx].tid === st.user) acts.push(`<button class="btn or" data-a="draftpick" data-id="${p.pid}">Elegir en el draft</button>`);
    const scouted = p.tid === -2;
    const car = p.career.slice().reverse();
    modal(`<div class="phead"><div><h1>${nm(p)}</h1><p class="mute" style="margin:0">${N.POS_NAME[p.pos]} · ${esc(N.natName(p.nat))} · ${p.age} años · ${p.hgt} cm · ${team}${p.draft ? ' · Draft ' + p.draft.s + ' nº ' + p.draft.n : ''}</p></div>
      <div class="row"><div class="cond pnum"><div class="mute">MED</div><div style="font-size:40px;line-height:1">${scouted ? '~' + p.scout.ovr : p.ovr}</div></div><div class="cond pnum"><div class="mute">POT</div><div class="stars" style="font-size:22px;line-height:40px">${stars(scouted ? p.scout.pot : p.pot)}</div></div></div></div>
      ${p.inj ? `<p class="l">${esc(p.injName || 'Lesionado')}: ${p.inj} partidos de baja.</p>` : ''}
      ${p.awards ? `<p><b>Palmarés:</b> ${esc(p.awards.join(', '))}</p>` : ''}
      <div class="attrs">${N.ATTR_GROUPS.map(([g, ks]) => `<div><h4>${g}</h4>${ks.map(k => `<div class="at"><span>${N.ATTR_NAME[k]}</span>${scouted ? av(N.clamp(p.r[k] + (p.pid % 3) - 1, 1, 20)) : av(p.r[k])}</div>`).join('')}</div>`).join('')}</div>
      <div class="legend"><span>${av(19)}Élite</span><span>${av(16)}Muy bueno</span><span>${av(12)}Correcto</span><span>${av(8)}Flojo</span><span>${av(3)}Muy flojo</span></div>
      ${scouted ? '<p class="small mute">Atributos según el informe de los ojeadores: pueden no ser exactos.</p>' : ''}
      <h3 style="margin-top:16px">Contrato</h3><p>${contract || '—'} ${statusTags(p)}</p>
      <div class="row">${acts.join('')}</div>
      ${careerHtml(p)}`);
  }

  // trayectoria: una fila por temporada (incluida la actual) y la suma de la carrera
  const CAR_COLS = ['gp', 'gs', 'min', 'pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'fgp', 'tpp', 'ftp', 'ts'];
  function careerHtml(p) {
    const ph = ui.pcar.ph, mode = ui.pcar.mode;
    const rows = p.career.map(c => ({ s: c.s, t: c.t, S: ph === 'p' ? c.po : c.st })).filter(r => r.S && r.S.gp);
    const cur = ph === 'p' ? p.pstats : p.stats;
    if (cur && cur.gp) rows.push({ s: st.season, t: p.tid >= 0 ? T(p.tid).abbr : '-', S: cur, now: true });
    const hasPo = p.career.some(c => c.po && c.po.gp) || (p.pstats && p.pstats.gp);
    if (!rows.length && !hasPo) return '';
    const cols = CAR_COLS.map(k => SCOLS.find(c => c.k === k));
    const tot = rows.reduce((A, r) => addS(A, r.S), N.emptyStats());
    const keep = ui.sx.mode; ui.sx.mode = mode;
    const line = (lab, t, S, cls = '') => `<tr class="${cls}"><td class="nw">${lab}</td><td>${esc(t)}</td>${cols.map(c => `<td class="n ${c.hs ? 'hide-s' : ''}">${colTxt(c, S)}</td>`).join('')}</tr>`;
    const seg = (k, opts) => `<div class="tabs" role="group">${opts.map(o => `<button class="${ui.pcar[k] === o[0] ? 'on' : ''}" data-a="pcar" data-id="${p.pid}" data-k="${k}" data-v="${o[0]}" aria-pressed="${ui.pcar[k] === o[0]}">${o[1]}</button>`).join('')}</div>`;
    const html = `<div class="spread" style="margin-top:18px"><h3 style="margin:0">Trayectoria</h3><div class="row">${hasPo ? seg('ph', [['r', 'Fase regular'], ['p', 'Playoffs']]) : ''}${seg('mode', [['pg', 'Por partido'], ['tot', 'Totales']])}</div></div>
      ${rows.length ? `<div class="scroll"><table><thead><tr><th>Temp.</th><th>Eq.</th>${cols.map(c => `<th class="n ${c.hs ? 'hide-s' : ''}" title="${esc(c.t)}">${c.l}</th>`).join('')}</tr></thead><tbody>
        ${rows.map(r => line(SL(r.s) + (r.now ? ' <span class="tag">en curso</span>' : ''), r.t === '-' ? 'AL' : r.t, r.S)).join('')}
        ${rows.length > 1 ? line('<b>Carrera</b>', rows.length + ' temp.', tot, 'cut-top') : ''}</tbody></table></div>
        <p class="small mute" style="margin:6px 0 0">Carrera: <b>${Math.round(tot.pts)}</b> puntos, <b>${Math.round(tot.orb + tot.drb)}</b> rebotes, <b>${Math.round(tot.ast)}</b> asistencias, <b>${Math.round(tot.stl)}</b> robos y <b>${Math.round(tot.blk)}</b> tapones en <b>${tot.gp}</b> partidos${ph === 'p' ? ' de playoffs' : ''}.</p>`
      : '<p class="mute">Sin partidos de playoffs.</p>'}`;
    ui.sx.mode = keep;
    return html;
  }

  function negModal(id, mode, msg) {
    const p = P(id);
    if (!p.dem || (mode === 'ext' && p.demS !== st.season)) { p.dem = N.demand(st, p); p.demS = st.season; }
    if (!ui.neg || ui.neg.pid !== id) ui.neg = { pid: id, mode, amt: p.dem.amt, years: p.dem.years };
    const n = ui.neg;
    const sNext = mode === 'ext' ? st.season + 1 : st.season;
    let chk;
    if (mode === 'sign') chk = N.signCheck(st, st.user, p, n.amt, n.years);
    else {
      const mn = N.minSalary(p.yrs, sNext), mx = N.maxSalary(p.yrs, sNext);
      chk = n.amt < mn || n.amt > mx ? { ok: false, msg: 'El salario debe estar entre ' + M(mn) + ' y ' + M(mx) + '.' } : n.years < 1 || n.years > (mode === 'ext' ? 4 : 5) ? { ok: false, msg: 'Duración no válida.' } : { ok: true, via: mode === 'ext' ? 'Renovación (empieza en ' + SL(sNext) + ')' : 'Derechos Bird' };
    }
    const angry = mode === 'sign' && p.talks >= 4;
    const title = mode === 'ext' ? 'Renovación' : mode === 'resign' ? 'Renovación de contrato' : 'Negociación';
    modal(`<h2>${title}: ${nm(p)}</h2><p class="mute">${N.POS_NAME[p.pos]} · ${esc(N.natName(p.nat))} · ${p.age} años · MED ${p.ovr} · POT ${stars(p.pot)}</p>
      <p>Su agente pide <b>${M(p.dem.amt)}</b> por temporada durante <b>${p.dem.years}</b> año${p.dem.years > 1 ? 's' : ''}.</p>
      <div class="row"><label for="negamt">Salario anual (millones)</label><input id="negamt" type="number" step="0.05" min="0" value="${(n.amt / 1000).toFixed(2)}" data-a="negamt" style="width:120px">
        <label for="negyrs">Años</label><select id="negyrs" data-a="negyrs">${[1, 2, 3, 4, 5].map(y => `<option ${y === n.years ? 'selected' : ''}>${y}</option>`).join('')}</select></div>
      <p class="${chk.ok ? 'ok' : 'l'}">${chk.ok ? 'Vía: ' + esc(chk.via) : esc(chk.msg)}</p>
      ${msg ? `<p class="card">${esc(msg)}</p>` : ''}
      <div class="row"><button class="btn or" data-a="offer" ${chk.ok && !angry ? '' : 'disabled'}>Enviar oferta</button><button class="btn" data-a="offerask">Poner lo que pide</button><button class="btn" data-a="close">Cerrar</button></div>
      ${angry ? '<p class="l small">Ha cortado las negociaciones por hoy. Vuelve a intentarlo mañana.</p>' : ''}`, true);
  }

  function boxModal(i) {
    const b = st.boxes[i]; if (!b) return;
    const H = T(b.h), A = T(b.a);
    const per = b.per || [[], []];
    modal(`<h2>${tname(A)} ${b.as} @ ${tname(H)} ${b.hs}${b.ot ? ' (PR)' : ''}</h2><p class="mute">${b.po ? 'Playoffs · ' : ''}${esc(N.dateOf({ season: b.s }, b.d))}${b.att ? ' · ' + b.att.toLocaleString('es-ES') + ' espectadores' : ''}</p>
      <div class="scroll"><table class="qline" style="width:auto"><tbody><tr><td><b>${esc(A.abbr)}</b></td>${per[1].map(v => `<td>${v}</td>`).join('')}<td><b>${b.as}</b></td></tr><tr><td><b>${esc(H.abbr)}</b></td>${per[0].map(v => `<td>${v}</td>`).join('')}<td><b>${b.hs}</b></td></tr></tbody></table></div>
      ${boxTables(b)}
      ${b.log ? `<details style="margin-top:14px"><summary><b>Narración completa</b></summary><div class="feed" style="margin-top:8px">${b.log.slice().reverse().map(e => `<div class="ev ${e.k}"><span class="c">${e.q <= 4 ? 'C' + e.q : 'PR'} ${e.c}</span><span class="s">${e.h}-${e.a}</span><span class="x">${esc(e.t)}</span></div>`).join('')}</div></details>` : ''}`);
  }

  function waiveModal(id) {
    const p = P(id);
    const yrs = p.expiring ? 0 : p.contract.exp - st.season + 1;
    const total = p.contract.amt * yrs;
    modal(`<h2>Despedir a ${nm(p)}</h2>
      <p>Le quedan ${yrs} temporada${yrs === 1 ? '' : 's'} de contrato (${M(total)} en total). Ese dinero seguirá contando en tu masa salarial como dinero muerto.</p>
      ${yrs > 0 ? `<p>Con la cláusula <b>stretch</b> se reparte en ${2 * yrs + 1} temporadas: ${M(Math.round(total / (2 * yrs + 1)))} por temporada.</p>` : ''}
      <div class="row"><button class="btn danger" data-a="waive" data-id="${id}" data-s="0">Despedir${yrs ? ' (' + M(p.contract.amt) + '/año)' : ''}</button>${yrs > 0 ? `<button class="btn" data-a="waive" data-id="${id}" data-s="1">Despedir con stretch</button>` : ''}<button class="btn" data-a="close">Cancelar</button></div>`, true);
  }

  // ---------- partido en directo ----------
  function tick() {
    clearTimeout(ui.timer);
    if (!live || live.paused || st.view !== 'match') return;
    const g = live.game;
    if (!g.over) g.step();
    renderMatchOnly();
    if (!g.over) ui.timer = setTimeout(tick, ui.speed);
  }
  function renderMatchOnly() {
    const m = $('#page'); if (!m || st.view !== 'match') return;
    if (!live || !$('#m-board')) { m.innerHTML = VIEWS.match(); return; }
    const parts = matchParts();
    for (const k of MATCH_PARTS) {
      if (ui.mcache[k] === parts[k]) continue;
      const el = $('#m-' + k), fs = k === 'left' && $('#feed') ? $('#feed').scrollTop : 0;
      el.innerHTML = parts[k]; ui.mcache[k] = parts[k];
      if (k === 'left') { const f = $('#feed'); if (f) f.scrollTop = fs; }
    }
  }
  function startLive(g) {
    closeModal();
    live = { game: new N.Game(st, g.h, g.a, { log: true }), po: st.phase === 'playoffs', paused: false, to: 0 };
    ui.tab = 'feed';
    go('match');
  }
  function finishLive() {
    const g = live.game;
    if (!g.over) g.run();
    const res = g.result();
    const my = res.h === st.user ? res.hs : res.as, op = res.h === st.user ? res.as : res.hs;
    N.simDay(st, { res, game: g });
    live = null;
    toast((my > op ? 'Victoria ' : 'Derrota ') + my + '-' + op + '.');
    st.view = 'home';
    after();
  }

  // ---------- simulación de varios días ----------
  async function simUntil(kind) {
    document.querySelectorAll('details.menu').forEach(d => d.open = false);
    if (kind === 'draftall') { N.draftUntilUser(st, true); N.startResign(st); go('fa'); persist(); return; }
    const start = st.day;
    const stop = {
      week: () => st.phase !== 'regular' || st.day >= start + 7,
      deadline: () => st.phase !== 'regular' || st.day >= st.deadline,
      regular: () => st.phase !== 'regular',
      playoffs: () => st.phase !== 'regular' && st.phase !== 'playoffs',
      fa: () => st.phase !== 'fa'
    }[kind];
    if (!stop) return;
    let n = 0;
    busy('Simulando…');
    while (!stop()) {
      if ((st.phase === 'regular' || st.phase === 'playoffs') && N.roster(st, st.user).length > 15) break;
      if ((st.phase === 'regular' || st.phase === 'playoffs') && N.roster(st, st.user).length < 13) break;
      N.simDay(st);
      if (++n % 2 === 0) { busy('Simulando… ' + (st.phase === 'fa' ? 'agencia libre, día ' + st.faDay : N.dateOf(st, st.day))); await new Promise(r => setTimeout(r, 0)); }
      if (n > 400) break;
    }
    busy(false);
    if ((st.phase === 'regular' || st.phase === 'playoffs') && !stop()) rosterOk();
    after();
  }

  function doContinue() {
    if (st.fired) return firedModal();
    if (live) { go('match'); return; }
    const ph = st.phase;
    if (ph === 'regular' || ph === 'playoffs') {
      if (!rosterOk()) return;
      const g = N.userGameToday(st);
      if (g) {
        const H = T(g.h), A = T(g.a);
        modal(`<h2>Día de partido</h2><p>${tname(A)} (${A.w}-${A.l}) visita a ${tname(H)} (${H.w}-${H.l}).</p><div class="row"><button class="btn or" data-a="live">Ver en directo</button><button class="btn" data-a="quicksim">Simular resultado</button><button class="btn" data-a="go" data-v="tactics">Ajustar rotación</button></div>`, true);
        return;
      }
      N.simDay(st); after(); return;
    }
    if (ph === 'draft') {
      const o = st.draft.order[st.draft.idx];
      if (o && o.tid === st.user) { go('draft'); toast('Te toca elegir en el draft.'); return; }
      N.advance(st);
      if (st.phase === 'draft') { toast('Te toca elegir en el draft.'); st.view = 'draft'; }
      else { toast('Draft terminado. Empieza el periodo de renovaciones.'); st.view = 'fa'; }
      after(); return;
    }
    if (ph === 'resign') {
      const left = N.roster(st, st.user).filter(p => p.expiring);
      if (left.length) { modal(`<h2>¿Abrir la agencia libre?</h2><p>Quedan sin renovar: ${left.map(nm).join(', ')}. Pasarán a ser agentes libres; conservarás sus derechos Bird (con cap hold) mientras no firmen con otro equipo.</p><div class="row"><button class="btn or" data-a="dofa">Abrir agencia libre</button><button class="btn" data-a="close">Volver</button></div>`, true); return; }
      N.startFA(st); st.view = 'fa'; after(); return;
    }
    if (ph === 'fa') { N.simDay(st); after(); return; }
    if (ph === 'preseason') {
      if (!rosterOk()) return;
      N.startRegular(st); st.view = 'home'; after(); return;
    }
  }
  function firedModal() {
    modal(`<h2>Has sido destituido</h2><p>La junta de ${tname(T(st.user))} ha perdido la confianza. Otros equipos buscan general manager:</p>
      <div class="teams">${N.standings(st).slice(-8).filter(t => t.tid !== st.user).map(t => `<button class="tpick" data-a="hire" data-t="${t.tid}"><b>${tname(t)}</b><span class="small mute">${t.w}-${t.l}</span></button>`).join('')}</div>
      <p class="small mute" style="margin-top:12px">O sigue en el mismo club ignorando a la junta:</p><button class="btn" data-a="hire" data-t="${st.user}">Seguir en ${esc(T(st.user).abbr)}</button>`);
  }

  // ---------- acciones ----------
  const ACT = {
    go: el => { closeModal(); if (el.dataset.v === 'trade' && st.phase === 'playoffs') toast('Mercado cerrado durante los playoffs.'); go(el.dataset.v); },
    close: () => closeModal(),
    histstats: el => { ui.sx.season = el.dataset.s; ui.sx.tab = 'leaders'; ui.sx.ph = 'r'; ui.sx.team = ''; ui.sx.page = 0; go('stats'); },
    pcar: el => { const d = $('.dlg'), y = d ? d.scrollTop : 0; ui.pcar[el.dataset.k] = el.dataset.v; playerModal(+el.dataset.id); const d2 = $('.dlg'); if (d2) d2.scrollTop = y; },
    sxset: el => { const k = el.dataset.k; ui.sx[k] = el.dataset.v; ui.sx.page = 0; render(); },
    sxsort: el => { const k = el.dataset.k, c = SCOLS.find(z => z.k === k); ui.sx.ps = { k, d: ui.sx.ps.k === k ? -ui.sx.ps.d : (c && c.low ? 1 : -1) }; ui.sx.page = 0; render(); },
    sxtsort: el => { const k = el.dataset.k; ui.sx.ts = { k, d: ui.sx.ts.k === k ? -ui.sx.ts.d : (['drtg', 'oefg', 'tovp', 'tov', 'pf'].includes(k) ? 1 : -1) }; render(); },
    sxpage: el => { ui.sx.page += +el.dataset.d; render(); const t = $('.stbl'); if (t) t.scrollIntoView({ block: 'nearest' }); },
    navtoggle: () => { ui.mini = !ui.mini; pref('nav', ui.mini ? 'mini' : 'full'); render(); },
    theme: () => { const r = document.documentElement; const n = r.dataset.theme === 'light' ? 'dark' : 'light'; r.dataset.theme = n; pref('theme', n); render(); },
    continue: () => doContinue(),
    sim: el => simUntil(el.dataset.k),
    pickteam: el => { ui.newTeam = +el.dataset.t; render(); },
    reroll: () => { ui.preview = N.newLeague(0, 1); ui.newTeam = null; render(); },
    newgame: async () => {
      const L = ui.preview; if (!L || ui.newTeam == null) return;
      const nb = $('#newname'); if (nb) ui.newName = nb.value;
      L.user = ui.newTeam; L.difficulty = +ui.diff;
      await newSlot(L, (ui.newName || '').trim()); ui.preview = null; ui.newName = ''; ui.newTeam = null;
      N.mail(st, { k: 'board', t: 'Bienvenido a ' + T(st.user).city, b: 'La junta te da el control deportivo de ' + T(st.user).city + ' ' + T(st.user).name + '. Revisa la plantilla, la hoja salarial y el mercado. Cuando quieras, comienza la temporada con el botón Continuar.' });
      st.view = 'home'; after();
    },
    import: () => importText($('#imp').value),
    export: async () => { try { await navigator.clipboard.writeText(JSON.stringify(st, replacer)); toast('Partida copiada al portapapeles.'); } catch (e) { modal(`<h2>Copia este texto</h2><textarea readonly style="min-height:300px">${esc(JSON.stringify(st, replacer))}</textarea>`); } },
    loadslot: el => loadSlot(el.dataset.id),
    menu: () => {
      if (live && !live.game.over) return modal(`<h2>¿Salir del partido?</h2><p>Hay un partido en directo sin terminar. Si sales al menú de partidas, ese partido se perderá (el resto de la partida está guardado).</p><div class="row"><button class="btn danger" data-a="menu-yes">Salir igualmente</button><button class="btn" data-a="close">Volver</button></div>`, true);
      toMenu();
    },
    'menu-yes': () => toMenu(),
    dlslot: async el => {
      const id = el.dataset.id;
      if (id === ui.slot && st) return download(JSON.stringify(st, replacer), st.saveName || defName(st));
      try { const raw = await S.loadRaw(id); const m = (ui.saves || []).find(x => x.id === id); if (!raw) throw 0; download(raw, m ? m.name : 'partida'); } catch (e) { toast('No se ha podido leer esa partida.'); }
    },
    askdel: el => {
      const id = el.dataset.id, m = (ui.saves || []).find(x => x.id === id);
      modal(`<h2>¿Borrar «${esc(m ? m.name : 'esta partida')}»?</h2><p>Se borrará de este navegador y <b>no se puede deshacer</b>. Si quieres conservarla, descárgala antes en un archivo.</p>
        <div class="row"><button class="btn" data-a="dlslot" data-id="${esc(id)}">Descargar antes</button><button class="btn danger" data-a="delslot" data-id="${esc(id)}">Borrar definitivamente</button><button class="btn" data-a="close">Cancelar</button></div>`, true);
    },
    delslot: async el => {
      const id = el.dataset.id;
      await idle();
      try { await S.remove(id); } catch (e) { toast('No se ha podido borrar: ' + ((e && e.message) || 'error')); return; }
      chan?.postMessage({ removed: id, by: TAB });
      if (id === ui.slot) { st = null; live = null; ui.slot = null; pref('last', ''); }
      await refreshSaves(); closeModal(); render(); toast('Partida borrada.');
    },
    dup: async () => {
      await idle();
      const copy = JSON.parse(JSON.stringify(st, replacer));
      copy.saveName = (st.saveName || defName(st)) + ' (copia)'; copy.created = Date.now();
      const json = JSON.stringify(copy), m = metaOf(S.newId(), copy);
      try { await S.save(m, json); m.size = json.length; await refreshSaves(); render(); toast('Copia guardada como «' + copy.saveName + '». Sigues en la partida original.'); }
      catch (e) { toast('No se ha podido guardar la copia: ' + ((e && e.message) || 'error')); }
    },
    rename: () => { const v = ($('#savename').value || '').trim().slice(0, 60); st.saveName = v || defName(st); after(); toast('Partida renombrada.'); },
    askpersist: async () => { const ok = await S.persist(); ui.usageAt = 0; toast(ok ? 'El navegador conservará las partidas aunque le falte espacio.' : 'El navegador no lo ha concedido. Descarga copias de seguridad de vez en cuando.'); render(); },
    player: el => playerModal(+el.dataset.id),
    team: el => { ui.teamView = +el.dataset.t; if (ui.teamView === st.user) go('squad'); else go('league'); },
    teamsel: el => { ui.teamView = +el.value; render(); },
    sort: el => { const k = el.dataset.k; ui.sort = { k, d: ui.sort.k === k ? -ui.sort.d : (k === 'name' || k === 'pos' ? 1 : -1) }; render(); },
    readall: () => { st.inbox.forEach(m => m.read = true); after(); },
    readmsg: el => { const m = st.inbox.find(x => x.id === +el.dataset.m); if (m && !m.read) { m.read = true; persist(); el.classList.remove('unread'); } },
    live: () => { const g = N.userGameToday(st); if (g && rosterOk()) startLive(g); },
    quicksim: () => { closeModal(); if (!rosterOk()) return; N.simDay(st); const b = st.boxes[0]; if (b) { const home = b.h === st.user; const my = home ? b.hs : b.as, op = home ? b.as : b.hs; toast((my > op ? 'Victoria ' : 'Derrota ') + my + '-' + op + ' contra ' + T(home ? b.a : b.h).abbr + '.'); } after(); },
    box: el => boxModal(+el.dataset.i),
    speed: el => { ui.speed = +el.dataset.s; live.paused = false; renderMatchOnly(); tick(); },
    pause: () => { live.paused = !live.paused; renderMatchOnly(); if (!live.paused) tick(); },
    tofinal: () => { live.game.run(); renderMatchOnly(); },
    timeout: () => {
      if ((live.to || 0) >= 7 || live.game.over) return;
      live.to = (live.to || 0) + 1;
      const g = live.game; for (const S of g.T) for (const p of S.on) g.en[p.pid] = Math.min(1, g.en[p.pid] + 0.08);
      g.say('Tiempo muerto de ' + T(st.user).abbr + '.', 'info'); g.subs(); renderMatchOnly();
    },
    finishlive: () => finishLive(),
    tab: el => { ui.tab = el.dataset.t; renderMatchOnly(); },
    rotup: el => moveRot(+el.dataset.i, -1),
    rotdn: el => moveRot(+el.dataset.i, 1),
    offer: () => sendOffer(),
    offerask: () => { const p = P(ui.neg.pid); ui.neg.amt = p.dem.amt; ui.neg.years = p.dem.years; negModal(p.pid, ui.neg.mode); },
    neg: el => { ui.neg = null; negModal(+el.dataset.id, el.dataset.m); },
    letgo: el => { const p = P(+el.dataset.id); N.toFreeAgent(st, p); N.fixRotation(st, st.user); toast(N.name(p) + ' será agente libre. Conservas sus derechos Bird por ahora.'); after(); },
    renounce: el => { const p = P(+el.dataset.id); p.bird = null; p.holdAmt = 0; toast('Renuncias a los derechos de ' + N.name(p) + '.'); after(); },
    dofa: () => { closeModal(); N.startFA(st); st.view = 'fa'; after(); },
    askwaive: el => waiveModal(+el.dataset.id),
    waive: el => { const p = P(+el.dataset.id); N.waive(st, p, el.dataset.s === '1'); N.fixRotation(st, st.user); if (T(st.user).strat.focus === p.pid) T(st.user).strat.focus = null; closeModal(); toast(N.name(p) + ' ha sido despedido.'); N.news(st, T(st.user).abbr + ' despide a ' + N.name(p) + '.', st.user); after(); },
    totrade: el => { const p = P(+el.dataset.id); closeModal(); if (p.tid === st.user) { if (!ui.tr.a.includes(p.pid)) ui.tr.a.push(p.pid); } else { if (ui.tr.tid !== p.tid) ui.tr = { tid: p.tid, a: ui.tr.a, b: [], pa: ui.tr.pa, pb: [] }; if (!ui.tr.b.includes(p.pid)) ui.tr.b.push(p.pid); } go('trade'); },
    tradewith: el => { ui.tr = { tid: +el.dataset.t, a: [], b: [], pa: [], pb: [] }; go('trade'); },
    trclear: () => { ui.tr = { tid: ui.tr.tid, a: [], b: [], pa: [], pb: [] }; render(); },
    askai: () => aiAsk(),
    propose: () => {
      const [A, B] = trSides();
      const chk = N.tradeCheck(st, A, B);
      if (!chk.ok) return toast(chk.errs[0]);
      const ev = N.tradeEval(st, B.tid, B, A);
      if (!ev.ok) return toast(T(B.tid).abbr + ' rechaza la propuesta.');
      const desc = s => s.pids.map(id => N.name(P(id))).concat(s.picks.map(id => N.pickName(st, st.picks.find(k => k.id === id)))).join(', ') || 'nada';
      N.news(st, 'Traspaso: ' + T(A.tid).abbr + ' envía ' + desc(A) + ' a ' + T(B.tid).abbr + ' por ' + desc(B) + '.', A.tid);
      N.mail(st, { k: 'news', t: 'Traspaso cerrado con ' + T(B.tid).abbr, b: 'Llegan: ' + desc(B) + '. Salen: ' + desc(A) + '.' });
      N.execTrade(st, A, B);
      ui.tr = { tid: B.tid, a: [], b: [], pa: [], pb: [] };
      toast('¡Traspaso cerrado!'); after();
    },
    'offer-yes': el => {
      const m = st.inbox.find(x => x.id === +el.dataset.m); if (!m) return;
      const give = m.give, get = m.get;
      if (give.pids.some(id => !P(id) || P(id).tid !== give.tid) || get.pids.some(id => !P(id) || P(id).tid !== get.tid) || give.picks.some(id => !st.picks.find(k => k.id === id && k.tid === give.tid))) { m.open = false; toast('La oferta ya no es válida.'); return after(); }
      const chk = N.tradeCheck(st, get, give);
      if (!chk.ok) { toast(chk.errs[0]); return; }
      N.execTrade(st, get, give); m.open = false; m.read = true;
      N.news(st, 'Traspaso: ' + T(get.tid).abbr + ' acepta la oferta de ' + T(give.tid).abbr + '.', st.user);
      toast('Traspaso aceptado.'); after();
    },
    'offer-no': el => { const m = st.inbox.find(x => x.id === +el.dataset.m); if (m) { m.open = false; m.read = true; } after(); },
    'offer-open': el => { const m = st.inbox.find(x => x.id === +el.dataset.m); if (!m) return; ui.tr = { tid: m.give.tid, a: m.get.pids.slice(), b: m.give.pids.slice(), pa: m.get.picks.slice(), pb: m.give.picks.slice() }; m.read = true; go('trade'); },
    draftpick: el => {
      const o = st.draft.order[st.draft.idx];
      if (!o || o.tid !== st.user) return;
      N.draftPlayer(st, +el.dataset.id); closeModal();
      if (N.draftUntilUser(st, false)) { N.startResign(st); toast('Draft terminado. Empieza el periodo de renovaciones.'); st.view = 'fa'; }
      after();
    },
    hire: el => { const t = +el.dataset.t; st.fired = false; st.board = 50; if (t !== st.user) { st.user = t; ui.tr = { tid: null, a: [], b: [], pa: [], pb: [] }; N.mail(st, { k: 'board', t: 'Nuevo cargo en ' + T(t).city, b: 'Te incorporas como general manager de ' + T(t).city + ' ' + T(t).name + '.' }); } closeModal(); st.view = 'home'; after(); }
  };
  function moveRot(i, d) {
    const t = T(st.user); const r = t.rotation; const j = i + d;
    if (j < 0 || j >= r.length) return;
    [r[i], r[j]] = [r[j], r[i]];
    const mi = t.minutes[r[i]], mj = t.minutes[r[j]]; t.minutes[r[i]] = mj; t.minutes[r[j]] = mi; // el puesto conserva sus minutos
    t.autoRot = false; after();
  }
  function sendOffer() {
    const n = ui.neg, p = P(n.pid);
    if (n.mode === 'sign') { const chk = N.signCheck(st, st.user, p, n.amt, n.years); if (!chk.ok) return negModal(p.pid, n.mode, chk.msg); }
    const r = N.playerResponse(st, p, st.user, n.amt, n.years);
    if (r.ok) {
      if (n.mode === 'sign') { const chk = N.signCheck(st, st.user, p, n.amt, n.years); N.applySign(st, st.user, p, n.amt, n.years, chk); N.fixRotation(st, st.user); N.news(st, T(st.user).abbr + ' ficha a ' + N.name(p) + ' (' + n.years + ' años, ' + M(n.amt) + '/año, ' + chk.via + ').', st.user); }
      else if (n.mode === 'resign') { p.contract = { amt: n.amt, exp: st.season + n.years - 1 }; p.expiring = false; p.bird = null; p.birdLvl = null; p.holdAmt = 0; N.news(st, T(st.user).abbr + ' renueva a ' + N.name(p) + '.', st.user); }
      else { p.ext = { amt: n.amt, exp: st.season + n.years }; N.news(st, T(st.user).abbr + ' renueva a ' + N.name(p) + ' hasta ' + SL(p.ext.exp) + '.', st.user); }
      p.talks = 0;
      closeModal(); toast(r.txt); after(); return;
    }
    if (r.angry && n.mode !== 'sign') { p.talks = 0; p.dem.amt = Math.min(N.maxSalary(p.yrs, st.season), Math.round(p.dem.amt * 1.05 / 10) * 10); r.txt = 'Su agente endurece su postura: ahora pide ' + M(p.dem.amt) + '.'; }
    persist(); negModal(p.pid, n.mode, r.txt);
  }

  // ---------- eventos ----------
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-a]');
    if (!el) { if (e.target.id === 'modal') closeModal(); return; }
    const a = el.dataset.a;
    if (['strat', 'mins', 'negamt', 'negyrs', 'fapos', 'fanat', 'trteam', 'teamsel', 'diff', 'ticket', 'autorot', 'trp', 'trk', 'newname', 'impfile', 'sx'].includes(a)) return; // los gestiona 'change'
    if (el.tagName === 'A' || el.tagName === 'BUTTON') e.preventDefault();
    if (a === 'player' && e.target.closest('input')) return;
    if (el.tagName === 'TR' && e.target.closest('a,button,input')) { if (e.target.closest('[data-a]') !== el) return; }
    if (ACT[a]) ACT[a](el);
  });
  document.addEventListener('change', e => {
    const el = e.target, a = el.dataset.a;
    if (!a) return;
    const t = st && T(st.user);
    if (a === 'strat') { t.strat[el.dataset.k] = el.dataset.k === 'focus' ? (el.value ? +el.value : null) : el.value; persist(); if (st.view !== 'match') render(); return; }
    if (a === 'mins') { t.minutes[+el.dataset.id] = N.clamp(Math.round(+el.value || 0), 0, 48); t.autoRot = false; after(); return; }
    if (a === 'autorot') { t.autoRot = el.checked; if (el.checked) N.autoRotation(st, st.user); after(); return; }
    if (a === 'negamt') { ui.neg.amt = Math.round(Math.max(0, +el.value || 0) * 100) * 10; negModal(ui.neg.pid, ui.neg.mode); return; }
    if (a === 'negyrs') { ui.neg.years = +el.value; negModal(ui.neg.pid, ui.neg.mode); return; }
    if (a === 'fapos') { ui.faPos = el.value; render(); return; }
    if (a === 'fanat') { ui.faNat = el.value; render(); return; }
    if (a === 'trteam') { ui.tr = { tid: +el.value, a: ui.tr.a, b: [], pa: ui.tr.pa, pb: [] }; render(); return; }
    if (a === 'teamsel') { ui.teamView = +el.value; render(); return; }
    if (a === 'diff') { ui.diff = +el.value; return; }
    if (a === 'newname') { ui.newName = el.value; return; }
    if (a === 'sx') { ui.sx[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value; ui.sx.page = 0; render(); return; }
    if (a === 'impfile') { const f = el.files && el.files[0]; if (f) f.text().then(importText, () => toast('No se ha podido leer el archivo.')); el.value = ''; return; }
    if (a === 'ticket') { t.ticket = N.clamp(Math.round(+el.value || 100), 30, 400); after(); return; }
    if (a === 'trp' || a === 'trk') {
      const id = +el.dataset.id, side = el.dataset.s;
      const key = a === 'trp' ? side : 'p' + side;
      const arr = ui.tr[key];
      const i = arr.indexOf(id);
      if (el.checked && i < 0) arr.push(id); else if (!el.checked && i >= 0) arr.splice(i, 1);
      render(); return;
    }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });

  // ---------- arranque ----------
  // pasa el guardado único de versiones anteriores a una ranura; si falla, la clave antigua se conserva
  async function migrateOld() {
    let raw = null;
    try { raw = localStorage.getItem(OLD_KEY); } catch (e) { return; }
    if (!raw) return;
    let s;
    try { s = JSON.parse(raw); } catch (e) { return; }
    if (!s || !s.teams) return;
    const id = S.newId();
    s.saveName = s.saveName || defName(s); s.created = s.created || Date.now();
    try {
      await S.save(metaOf(id, s), JSON.stringify(s));
      localStorage.removeItem(OLD_KEY);
      if (!pref('last')) pref('last', id);
    } catch (e) { /* sin espacio: se reintenta en la próxima carga */ }
  }
  async function start(data) {
    busy('Cargando partidas…');
    await S.init();
    await migrateOld();
    await refreshSaves();
    if (data && data.st) { openGame(data.st, data.slot || S.newId()); if (!data.slot) persist(); }
    else {
      const last = pref('last');
      if (last && ui.saves.some(m => m.id === last)) { try { const s = await S.load(last); if (s && s.teams) openGame(s, last); } catch (e) { /* menú */ } }
    }
    busy(false);
    render();
  }
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
