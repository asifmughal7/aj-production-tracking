(() => {
    const C = window.AJCfg;
    const STORAGE_KEY = 'aj_prod_tracking_v2087_flat_pool', SESSION_KEY = 'aj_prod_session_v2087_flat_pool';
    try { ['aj_prod_tracking_v12', 'aj_prod_session_v12', 'aj_prod_tracking_v2087', 'aj_prod_session_v2087', 'aj_prod_tracking_v2087_clean', 'aj_prod_session_v2087_clean'].forEach(k => localStorage.removeItem(k)); } catch (e) {}

    function syncUsers(list) {
        const m = new Map();
        (Array.isArray(list) ? list.filter(u => u && !C.isLegacyUser(u)) : []).forEach(u => m.set(String(u.id || u.username).trim(), { ...u }));
        const ajDef = C.INITIAL_USERS[0], ex = Array.from(m.values()).find(u => String(u.username || '').trim().toLowerCase() === 'aj');
        if (ex && String(ex.id) !== 'u_aj') m.delete(String(ex.id));
        m.set('u_aj', { ...(ex || ajDef), id: 'u_aj', username: 'aj', password: (ex && ex.password) || '2087', name: (ex && ex.name) || ajDef.name, isSuperAdmin: true, permissions: [...C.ALL_PERMS] });
        return Array.from(m.values());
    }

    const dedupeRep = list => {
        const m = new Map();
        (list || []).forEach(r => {
            if (!r) return;
            const k = `${String(r.fileNo || '').trim()}__${String(r.dateStr || '').trim()}`;
            if (!m.has(k)) m.set(k, { ...r });
            else ['cutFlat', 'cutU', 'doneSharit', 'doneSanfara', 'doneTalbees', 'doneHaluq', 'doneBarwaz', 'doneU', 'doneCheck'].forEach(f => { m.get(k)[f] = Math.max(Number(m.get(k)[f]) || 0, Number(r[f]) || 0); });
        });
        return Array.from(m.values());
    };
    const todayRep = list => dedupeRep((list || []).filter(r => r && String(r.dateStr || '').trim() === C.todayStr()));

    const state = (() => {
        try {
            const p = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
            if (p && typeof p === 'object') {
                const m = Object.assign(C.defaultData(), p);
                m.users = syncUsers(m.users); m.usersInitialized = true;
                m.report = todayRep(m.report); return m;
            }
        } catch (e) {}
        return C.defaultData();
    })();

    let lastDate = C.todayStr(), rolloverBusy = false;

    const saveLocal = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {} };
    const saveSession = u => { try { if (u && u.username) localStorage.setItem(SESSION_KEY, JSON.stringify({ username: u.username })); } catch (e) {} };
    const readSession = () => { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { return null; } };
    const clearSession = () => { try { localStorage.removeItem(SESSION_KEY); } catch (e) {} };
    const syncDoc = async (col, item) => { saveLocal(); if (typeof window.__ajSyncDoc === 'function') await window.__ajSyncDoc(col, item); };
    const removeDoc = async (col, id) => { saveLocal(); if (typeof window.__ajRemoveDoc === 'function') await window.__ajRemoveDoc(col, id); };
    const getUsers = () => (state.users = syncUsers(state.users));
    const ordDoors = o => (Number(o.flatDoors) || 0) + (Number(o.uDoors) || 0);
    const whDoors = w => Number(w.totalDoors ?? ((Number(w.flatQty) || 0) + (Number(w.uQty) || 0))) || 0;
    const readyDoorsOrd = o => {
        const tot = ordDoors(o), rst = Number(state.monthlyResetAt) || 0;
        if (tot <= 0 || (rst > 0 && (Number(o.lastReadyAt) || 0) < rst)) return 0;
        return Math.max(0, Math.min(tot, Number((Number(o.talbeesCounted) || 0).toFixed(2))));
    };
    const whMonthDoors = () => {
        const rst = Number(state.monthlyResetAt) || 0;
        return C.sumArr((state.warehouse || []).filter(w => !rst || (Number(w.createdAt) || 0) >= rst).map(whDoors));
    };
    const readyTotal = () => C.sumArr([Math.max(0, Number(state.readyBonusDoors) || 0), C.sumArr((state.production || []).map(readyDoorsOrd)), whMonthDoors()]);
    const syncMonthCfg = () => syncDoc('settings', { id: 'monthly_config', readyBonusDoors: Math.max(0, Number(state.readyBonusDoors) || 0), monthlyResetAt: Number(state.monthlyResetAt) || 0, activeMonthKey: String(state.activeMonthKey || C.curMonthKey()), updatedAt: Date.now() });

    function applyAutoMonthReset() {
        const nowKey = C.curMonthKey();
        if (!state.activeMonthKey) { state.activeMonthKey = nowKey; return false; }
        if (state.activeMonthKey === nowKey) return false;
        const stamp = Date.now();
        state.activeMonthKey = nowKey; state.monthlyResetAt = stamp; state.readyBonusDoors = 0;
        (state.production || []).forEach(o => { if ((Number(o.lastReadyAt) || 0) < stamp) o.talbeesCounted = 0; });
        return true;
    }

    async function addReadyDoors(o, addQty) {
        applyAutoMonthReset();
        const tot = ordDoors(o), rst = Number(state.monthlyResetAt) || 0;
        const prev = (rst > 0 && (Number(o.lastReadyAt) || 0) < rst) ? 0 : (Number(o.talbeesCounted) || 0);
        const allow = Math.max(0, Math.min(Number(addQty) || 0, Number((tot - prev).toFixed(2))));
        if (allow <= 0) return;
        o.talbeesCounted = Number((prev + allow).toFixed(2)); o.lastReadyAt = Date.now();
        state.readyBonusDoors = C.sumArr([state.readyBonusDoors, allow]);
        await Promise.all([syncDoc('production', o), syncMonthCfg()]);
    }

    const stageInit = (o, f) => {
        const fD = Number(o.flatDoors) || 0, uD = Number(o.uDoors) || 0, tot = fD + uD;
        return { remF: fD, remG: uD, remH: fD, remI: tot, remJ: tot, remK: C.calcHaluq(tot), remL: C.calcBarwaz(tot), remM: uD, remN: tot }[f] || 0;
    };
    const stageDone = (o, f, val) => stageInit(o, f) > 0 && (Number(val) || 0) <= 0;
    const calcStats = o => {
        const fD = Number(o.flatDoors) || 0, uD = Number(o.uDoors) || 0, tot = fD + uD;
        const pools = C.STAGE_KEYS.map(k => ({ init: stageInit(o, k), rem: Math.max(0, Number(o[k]) || 0) })).filter(x => x.init > 0);
        const totalInit = pools.reduce((s, x) => s + x.init, 0);
        const totalDone = pools.reduce((s, x) => s + Math.max(0, x.init - x.rem), 0);
        const done = tot > 0 && pools.length > 0 && pools.every(x => x.rem <= 0);
        const pct = done ? 100 : (totalInit <= 0 || totalDone <= 0 ? 0 : Math.max(1, Math.min(99, Math.round((totalDone / totalInit) * 100))));
        const daysOld = Math.floor((Date.now() - (o.createdAt || Date.now())) / 86400000);
        return { tot, pct, done, daysOld, isDelayed: !done && daysOld >= C.DELAY_DAYS && !(o.notes && String(o.notes).trim()) };
    };

    function upsertRep(o, fn) {
        const dStr = C.todayStr(), fNo = String(o.fileNo).trim(), id = `rep_${fNo}_${dStr.replace(/\//g, '-')}`, rows = todayRep(state.report);
        const match = rows.filter(r => String(r.fileNo).trim() === fNo && r.dateStr === dStr);
        const rep = Object.assign({ id, dateStr: dStr, dayName: C.dayAr(), fileNo: fNo, clientName: o.clientName, color: o.color, flatColors: o.flatColors || [], uColors: o.uColors || [], cutFlat: 0, cutU: 0, doneSharit: 0, doneSanfara: 0, doneTalbees: 0, doneHaluq: 0, doneBarwaz: 0, doneU: 0, doneCheck: 0 }, match[0] || {}, { id, clientName: o.clientName, color: o.color, flatColors: o.flatColors || [], uColors: o.uColors || [] });
        fn(rep);
        state.report = todayRep([...rows.filter(r => !(String(r.fileNo).trim() === fNo && r.dateStr === dStr)), rep]);
        return { rep, extra: match.map(r => r.id).filter(x => x && x !== id) };
    }

    function findDup(fNo, cName, ign) {
        const cf = String(fNo || '').trim().toLowerCase(), cn = C.normAr(cName), df = [], dn = [];
        [...(state.clients || []).map(x => ({ ...x, _s: 'العملاء' })), ...(state.production || []).map(x => ({ ...x, _s: 'تحت التصنيع' })), ...(state.warehouse || []).map(x => ({ ...x, _s: 'المستودع' }))].forEach(r => {
            const rf = String(r.fileNo || '').trim(); if (ign.has(rf.toLowerCase())) return;
            if (cf && rf.toLowerCase() === cf) df.push(`#${rf} (${r.clientName || ''} - ${r._s})`);
            if (cn && C.normAr(r.clientName) === cn) dn.push(`${r.clientName} (ملف #${rf} - ${r._s})`);
        });
        return { df: [...new Set(df)], dn: [...new Set(dn)] };
    }

    async function checkRollover(silent = false) {
        const cur = C.todayStr(), stale = (state.report || []).filter(r => r && String(r.dateStr || '').trim() !== cur), changed = lastDate !== cur;
        lastDate = cur;
        const monthReset = applyAutoMonthReset();
        if (!stale.length && !changed && !monthReset) return false;
        state.report = todayRep(state.report); saveLocal();
        if (monthReset) await Promise.all([syncMonthCfg(), ...(state.production || []).map(o => syncDoc('production', o))]);
        if (!stale.length) { if (!silent) window.renderAll?.(); return monthReset; }
        if (!rolloverBusy) { rolloverBusy = true; try { await Promise.all(stale.filter(r => r.id).map(r => removeDoc('report', r.id))); } finally { rolloverBusy = false; } }
        if (!silent) window.renderAll?.();
        return true;
    }

    window.AJStore = {
        state, syncUsers, dedupeRep, todayRep, saveLocal, saveSession, readSession, clearSession,
        syncDoc, removeDoc, getUsers, ordDoors, whDoors, readyDoorsOrd, whMonthDoors, readyTotal,
        syncMonthCfg, applyAutoMonthReset, addReadyDoors, stageInit, stageDone, calcStats, upsertRep, findDup, checkRollover,
        setLastDate: d => { lastDate = d; }
    };

    window.__ajApplyCloudSnapshot = (col, docs) => {
        if (!Array.isArray(docs)) return;
        if (col === 'users') { state.users = syncUsers(docs); state.usersInitialized = true; }
        else if (col === 'report') {
            lastDate = C.todayStr(); const stale = docs.filter(d => d && String(d.dateStr || '').trim() !== C.todayStr());
            state.report = todayRep(docs);
            if (stale.length && !rolloverBusy) { rolloverBusy = true; Promise.all(stale.filter(d => d.id).map(d => removeDoc('report', d.id))).finally(() => { rolloverBusy = false; }); }
        } else if (col === 'settings') {
            const cfg = docs.find(d => d.id === 'monthly_config');
            if (cfg) {
                state.monthlyResetAt = Number(cfg.monthlyResetAt) || 0;
                state.readyBonusDoors = Math.max(0, Number(cfg.readyBonusDoors) || 0);
                if (cfg.activeMonthKey) state.activeMonthKey = String(cfg.activeMonthKey);
                if (state.monthlyResetAt > 0) state.production.forEach(o => { if ((Number(o.lastReadyAt) || 0) < state.monthlyResetAt) o.talbeesCounted = 0; });
            }
        } else state[col] = docs;
        applyAutoMonthReset();
        saveLocal();
        window.onCloudUpdated?.();
    };
})();