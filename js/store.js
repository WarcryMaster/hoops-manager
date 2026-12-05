// Almacenamiento de partidas: varias ranuras por navegador.
// Usa IndexedDB (sin el límite de ~5 MB de localStorage) y, si no está disponible, localStorage.
// Cada partida se guarda en dos piezas: un resumen ligero (meta) para listarlas sin cargarlas
// y el estado completo serializado (data).
{
  const DB = 'hoopsmgr', VER = 1;
  const LS_INDEX = 'hoopsmgr.saves', LS_SLOT = 'hoopsmgr.slot.';
  let db = null, kind = null;

  const req = r => new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  const done = tx => new Promise((ok, ko) => { tx.oncomplete = () => ok(); tx.onerror = () => ko(tx.error); tx.onabort = () => ko(tx.error || new Error('Transacción cancelada')); });

  function openIdb() {
    return new Promise((ok, ko) => {
      if (!window.indexedDB) return ko(new Error('Sin IndexedDB'));
      let r;
      try { r = indexedDB.open(DB, VER); } catch (e) { return ko(e); }
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('data')) d.createObjectStore('data', { keyPath: 'id' });
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
      r.onblocked = () => ko(new Error('IndexedDB bloqueada por otra pestaña'));
    });
  }

  // ---------- respaldo en localStorage ----------
  const lsIndex = () => { try { return JSON.parse(localStorage.getItem(LS_INDEX)) || []; } catch (e) { return []; } };
  const LS = {
    list: async () => lsIndex(),
    loadRaw: async id => localStorage.getItem(LS_SLOT + id),
    save: async (meta, json) => {
      localStorage.setItem(LS_SLOT + meta.id, json);
      const idx = lsIndex().filter(m => m.id !== meta.id); idx.push(meta);
      localStorage.setItem(LS_INDEX, JSON.stringify(idx));
    },
    remove: async id => {
      localStorage.removeItem(LS_SLOT + id);
      localStorage.setItem(LS_INDEX, JSON.stringify(lsIndex().filter(m => m.id !== id)));
    }
  };

  // ---------- IndexedDB ----------
  const IDB = {
    list: async () => req(db.transaction('meta').objectStore('meta').getAll()),
    loadRaw: async id => { const r = await req(db.transaction('data').objectStore('data').get(id)); return r ? r.json : null; },
    save: async (meta, json) => {
      const tx = db.transaction(['meta', 'data'], 'readwrite');
      tx.objectStore('data').put({ id: meta.id, json });
      tx.objectStore('meta').put(meta);
      await done(tx);
    },
    remove: async id => {
      const tx = db.transaction(['meta', 'data'], 'readwrite');
      tx.objectStore('data').delete(id); tx.objectStore('meta').delete(id);
      await done(tx);
    }
  };

  const B = () => kind === 'idb' ? IDB : LS;
  window.HoopsStore = {
    async init() {
      if (kind) return kind;
      try { db = await openIdb(); kind = 'idb'; } catch (e) { kind = 'ls'; }
      return kind;
    },
    get kind() { return kind; },
    newId: () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    async list() { const l = await B().list(); return l.sort((a, b) => (b.updated || 0) - (a.updated || 0)); },
    loadRaw: id => B().loadRaw(id),
    async load(id) { const j = await B().loadRaw(id); return j ? JSON.parse(j) : null; },
    save: (meta, json) => B().save({ ...meta, size: json.length }, json),
    remove: id => B().remove(id),
    // cuánto ocupa y si el navegador puede borrar los datos por falta de espacio
    async usage() {
      const out = { kind };
      try { if (navigator.storage?.estimate) { const e = await navigator.storage.estimate(); out.used = e.usage; out.quota = e.quota; } } catch (e) { /* sin datos */ }
      try { if (navigator.storage?.persisted) out.persisted = await navigator.storage.persisted(); } catch (e) { /* sin datos */ }
      return out;
    },
    async persist() { try { return navigator.storage?.persist ? await navigator.storage.persist() : false; } catch (e) { return false; } }
  };
}
