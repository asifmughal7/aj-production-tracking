(() => {
    const AJ = window.AJ;

    AJ.dedupeReportList = function (list) {
        const map = new Map();
        (list || []).forEach(r => {
            if (!r) return;
            const key = `${String(r.fileNo || '').trim()}__${String(r.dateStr || '').trim()}`;
            if (!map.has(key)) {
                map.set(key, { ...r });
            } else {
                const prev = map.get(key);
                map.set(key, {
                    ...prev,
                    cutFlat: Math.max(Number(prev.cutFlat) || 0, Number(r.cutFlat) || 0),
                    cutU: Math.max(Number(prev.cutU) || 0, Number(r.cutU) || 0),
                    doneSharit: Math.max(Number(prev.doneSharit) || 0, Number(r.doneSharit) || 0),
                    doneSanfara: Math.max(Number(prev.doneSanfara) || 0, Number(r.doneSanfara) || 0),
                    doneTalbees: Math.max(Number(prev.doneTalbees) || 0, Number(r.doneTalbees) || 0),
                    doneHaluq: Math.max(Number(prev.doneHaluq) || 0, Number(r.doneHaluq) || 0),
                    doneBarwaz: Math.max(Number(prev.doneBarwaz) || 0, Number(r.doneBarwaz) || 0),
                    doneU: Math.max(Number(prev.doneU) || 0, Number(r.doneU) || 0),
                    doneCheck: Math.max(Number(prev.doneCheck) || 0, Number(r.doneCheck) || 0)
                });
            }
        });
        return Array.from(map.values());
    };

    AJ.getTodayOnlyReport = function (list) {
        const curDate = AJ.todayStr();
        return AJ.dedupeReportList((list || []).filter(r => r && String(r.dateStr || '').trim() === curDate));
    };

    AJ.syncCoreUsers = function (list) {
        const arr = Array.isArray(list) ? list.filter(u => u && !AJ.isLegacyRemovedUser(u)) : [];
        const byId = new Map();
        arr.forEach(u => {
            const key = String(u.id || u.username).trim();
            byId.set(key, { ...u });
        });

        const ajDef = AJ.INITIAL_USERS[0];
        const existingAj = Array.from(byId.values()).find(u => String(u.username || '').trim().toLowerCase() === 'aj');
        if (existingAj) {
            byId.set(String(existingAj.id), {
                ...existingAj,
                id: 'u_aj',
                username: 'aj',
                password: existingAj.password || '2087',
                name: existingAj.name || ajDef.name,
                isSuperAdmin: true,
                permissions: [...AJ.ALL_PERMS]
            });
            if (String(existingAj.id) !== 'u_aj') {
                byId.delete(String(existingAj.id));
            }
        } else {
            byId.set('u_aj', { ...ajDef, permissions: [...AJ.ALL_PERMS] });
        }

        return Array.from(byId.values());
    };

    AJ.state = (() => {
        try {
            const raw = localStorage.getItem(AJ.STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    const merged = Object.assign(AJ.defaultData(), parsed);
                    merged.users = AJ.syncCoreUsers(merged.users);
                    merged.usersInitialized = true;
                    if (Array.isArray(merged.production)) {
                        merged.production.forEach(AJ.ensureOrderColorMaps);
                    }
                    merged.report = AJ.getTodayOnlyReport(merged.report);
                    return merged;
                }
            }
        } catch (e) {}
        return AJ.defaultData();
    })();

    AJ.currentUser = null;
    AJ.activeTab = 'production';
    AJ.layouts = { production: 'cards', clients: 'cards', report: 'cards', warehouse: 'cards' };
    AJ.openStageBox = null;
    AJ.openNoteBox = null;
    AJ.pendingStepValues = {};
    AJ.modalFlatColors = [];
    AJ.modalUColors = [];
    AJ.activeTableModalContext = null;
    AJ.lastObservedDateStr = AJ.todayStr();
    AJ.isDailyRolloverRunning = false;

    AJ.saveLocal = function () {
        try {
            localStorage.setItem(AJ.STORAGE_KEY, JSON.stringify(AJ.state));
        } catch (e) {}
    };

    AJ.saveSession = function (userObj) {
        try {
            if (userObj && userObj.username) {
                localStorage.setItem(AJ.SESSION_KEY, JSON.stringify({ username: userObj.username }));
            }
        } catch (e) {}
    };

    AJ.clearSession = function () {
        try {
            localStorage.removeItem(AJ.SESSION_KEY);
        } catch (e) {}
    };

    AJ.syncDoc = async function (colName, item) {
        AJ.saveLocal();
        if (typeof window.__ajSyncDoc === 'function') {
            await window.__ajSyncDoc(colName, item);
        }
    };

    AJ.removeDoc = async function (colName, id) {
        AJ.saveLocal();
        if (typeof window.__ajRemoveDoc === 'function') {
            await window.__ajRemoveDoc(colName, id);
        }
    };

    AJ.enforceDailyReportRollover = async function (silent = false) {
        const curDate = AJ.todayStr();
        const staleRows = (Array.isArray(AJ.state.report) ? AJ.state.report : []).filter(
            r => r && String(r.dateStr || '').trim() !== curDate
        );
        const dateChanged = AJ.lastObservedDateStr !== curDate;
        AJ.lastObservedDateStr = curDate;

        if (!staleRows.length && !dateChanged) return false;

        AJ.state.report = AJ.getTodayOnlyReport(AJ.state.report);
        AJ.saveLocal();

        if (!staleRows.length) return false;

        if (!AJ.isDailyRolloverRunning) {
            AJ.isDailyRolloverRunning = true;
            try {
                await Promise.all(
                    staleRows
                        .filter(r => r && r.id)
                        .map(r => AJ.removeDoc('report', r.id))
                );
            } finally {
                AJ.isDailyRolloverRunning = false;
            }
        }

        if (!silent && typeof AJ.renderAll === 'function') {
            AJ.renderAll();
        }
        return true;
    };

    AJ.getUsersList = function () {
        AJ.state.users = AJ.syncCoreUsers(AJ.state.users);
        return AJ.state.users;
    };

    AJ.getOrderTotalDoors = function (o) {
        return (Number(o.flatDoors) || 0) + (Number(o.uDoors) || 0);
    };

    AJ.getReadyDoorsForOrder = function (o) {
        const tot = AJ.getOrderTotalDoors(o);
        if (tot <= 0) return 0;
        const resetAt = Number(AJ.state.monthlyResetAt) || 0;
        if (resetAt > 0 && (Number(o.lastReadyAt) || 0) < resetAt) return 0;
        const counted = Number(o.talbeesCounted) || 0;
        return Math.max(0, Math.min(tot, Number(counted.toFixed(2))));
    };

    AJ.syncReadyCounter = async function () {
        await AJ.syncDoc('settings', {
            id: 'monthly_config',
            readyBonusDoors: Math.max(0, Number(AJ.state.readyBonusDoors) || 0),
            monthlyResetAt: Number(AJ.state.monthlyResetAt) || 0,
            updatedAt: Date.now()
        });
    };

    AJ.addDoorsToReadyCounter = async function (o, doorsToAdd) {
        const tot = AJ.getOrderTotalDoors(o);
        const resetAt = Number(AJ.state.monthlyResetAt) || 0;
        const prevCounted = (resetAt > 0 && (Number(o.lastReadyAt) || 0) < resetAt) ? 0 : (Number(o.talbeesCounted) || 0);
        const allowedAdd = Math.max(0, Math.min(Number(doorsToAdd) || 0, Number((tot - prevCounted).toFixed(2))));
        if (allowedAdd <= 0) return;

        o.talbeesCounted = Number((prevCounted + allowedAdd).toFixed(2));
        o.lastReadyAt = Date.now();
        AJ.state.readyBonusDoors = Math.max(0, Number(((Number(AJ.state.readyBonusDoors) || 0) + allowedAdd).toFixed(2)));
        await Promise.all([AJ.syncDoc('production', o), AJ.syncReadyCounter()]);
    };

    AJ.hasPerm = key => Boolean(AJ.currentUser && (AJ.currentUser.isSuperAdmin === true || (Array.isArray(AJ.currentUser.permissions) && AJ.currentUser.permissions.includes(key))));
    AJ.canManageOrders = () => Boolean(AJ.currentUser && (AJ.currentUser.isSuperAdmin === true || AJ.hasPerm('manage_orders')));

    AJ.calcOrderStats = function (o) {
        const tot = AJ.getOrderTotalDoors(o);
        const remWork =
            (Number(o.remF) || 0) +
            (Number(o.remG) || 0) +
            (Number(o.remH) || 0) +
            (Number(o.remI) || 0) +
            (Number(o.remJ) || 0) +
            (Number(o.remM) || 0) +
            (Number(o.remN) || 0) +
            (Number(o.remK) || 0) +
            (Number(o.remL) || 0);
        const totWork =
            (Number(o.flatDoors) || 0) +
            ((Number(o.uDoors) || 0) * 3) +
            (Number(o.flatDoors) || 0) +
            (tot * 2) +
            (tot * 2.5) +
            (tot * 5);
        const done =
            (Number(o.remF) || 0) <= 0 &&
            (Number(o.remG) || 0) <= 0 &&
            (Number(o.remH) || 0) <= 0 &&
            (Number(o.remI) || 0) <= 0 &&
            (Number(o.remJ) || 0) <= 0 &&
            (Number(o.remK) || 0) <= 0 &&
            (Number(o.remL) || 0) <= 0 &&
            (Number(o.remM) || 0) <= 0 &&
            (Number(o.remN) || 0) <= 0;
        let pct = done ? 100 : (totWork > 0 ? Math.round(((totWork - remWork) / totWork) * 100) : 0);
        if (pct < 0) pct = 0;
        if (!done && pct >= 100) pct = 99;
        const daysOld = Math.floor((Date.now() - (o.createdAt || Date.now())) / 86400000);
        const isDelayed = !done && daysOld >= AJ.DELAY_DAYS_THRESHOLD && !(o.notes && String(o.notes).trim());
        return { tot, pct, done, daysOld, isDelayed };
    };

    AJ.getTotalDoorsCount = function () {
        const prodDoors = AJ.state.production.reduce((s, o) => s + AJ.getOrderTotalDoors(o), 0);
        const whDoors = AJ.state.warehouse.reduce((s, w) => s + (Number(w.totalDoors) || ((Number(w.flatQty) || 0) + (Number(w.uQty) || 0))), 0);
        return prodDoors + whDoors;
    };

    AJ.getReadyDoorsTotal = function () {
        return Math.max(0, Number(AJ.state.readyBonusDoors) || 0);
    };

    AJ.normalizeArabicText = function (str) {
        return String(str || '')
            .trim()
            .toLowerCase()
            .replace(/\s+/g, ' ')
            .replace(/[أإآ]/g, 'ا')
            .replace(/ة/g, 'ه')
            .replace(/ى/g, 'ي');
    };

    AJ.findDuplicateOrderConflicts = function (fileNo, clientName, ignoreFileNos = new Set()) {
        const cleanFile = String(fileNo || '').trim().toLowerCase();
        const normName = AJ.normalizeArabicText(clientName);
        const dupFiles = [];
        const dupNames = [];

        const allRecords = [
            ...(Array.isArray(AJ.state.clients) ? AJ.state.clients : []).map(x => ({ ...x, _src: 'العملاء' })),
            ...(Array.isArray(AJ.state.production) ? AJ.state.production : []).map(x => ({ ...x, _src: 'تحت التصنيع' })),
            ...(Array.isArray(AJ.state.warehouse) ? AJ.state.warehouse : []).map(x => ({ ...x, _src: 'المستودع' }))
        ];

        allRecords.forEach(rec => {
            const recFile = String(rec.fileNo || '').trim();
            if (ignoreFileNos.has(recFile.toLowerCase())) return;
            const recName = String(rec.clientName || '').trim();
            if (cleanFile && recFile.toLowerCase() === cleanFile) {
                dupFiles.push(`#${recFile} (${recName || 'بدون اسم'} - ${rec._src})`);
            }
            if (normName && AJ.normalizeArabicText(recName) === normName) {
                dupNames.push(`${recName} (ملف #${recFile} - ${rec._src})`);
            }
        });

        return {
            dupFiles: Array.from(new Set(dupFiles)),
            dupNames: Array.from(new Set(dupNames))
        };
    };

    AJ.distributeQtyAcrossFlatColors = function (o, qty) {
        const fallbackColor = String(o.color || 'عام').trim() || 'عام';
        const flatRows = AJ.normalizeColorRows(o.flatColors, o.flatDoors, fallbackColor).filter(r => (Number(r.qty) || 0) > 0);
        if (!flatRows.length) return [{ color: fallbackColor, qty }];
        if (flatRows.length === 1) return [{ color: flatRows[0].color || fallbackColor, qty }];

        const totF = flatRows.reduce((s, r) => s + (Number(r.qty) || 0), 0);
        const sc = AJ.ensureOrderColorMaps(o);
        let remToAssign = qty;
        const out = [];

        flatRows.forEach((r, idx) => {
            const c = String(r.color || fallbackColor).trim() || fallbackColor;
            if (idx === flatRows.length - 1) {
                if (remToAssign > 0) out.push({ color: c, qty: Number(remToAssign.toFixed(2)) });
            } else {
                const alreadyInH = Number(sc.remH[c]) || 0;
                const maxForColor = Math.max(0, Number(((Number(r.qty) || 0) - alreadyInH).toFixed(2)));
                const prop = Number(((qty * (Number(r.qty) || 0)) / totF).toFixed(2));
                const take = Math.min(remToAssign, maxForColor > 0 ? Math.min(maxForColor, prop || remToAssign) : prop);
                if (take > 0) {
                    out.push({ color: c, qty: Number(take.toFixed(2)) });
                    remToAssign = Number((remToAssign - take).toFixed(2));
                }
            }
        });
        return out.length ? out : [{ color: flatRows[0].color || fallbackColor, qty }];
    };

    AJ.distributeQtyAcrossUColors = function (o, qty) {
        const fallbackColor = String(o.color || 'عام').trim() || 'عام';
        const uRows = AJ.normalizeColorRows(o.uColors, o.uDoors, fallbackColor).filter(r => (Number(r.qty) || 0) > 0);
        if (!uRows.length) return [{ color: fallbackColor, qty }];
        if (uRows.length === 1) return [{ color: uRows[0].color || fallbackColor, qty }];

        const totU = uRows.reduce((s, r) => s + (Number(r.qty) || 0), 0);
        let remToAssign = qty;
        const out = [];

        uRows.forEach((r, idx) => {
            const c = String(r.color || fallbackColor).trim() || fallbackColor;
            if (idx === uRows.length - 1) {
                if (remToAssign > 0) out.push({ color: c, qty: Number(remToAssign.toFixed(2)) });
            } else {
                const take = Math.min(remToAssign, Number(((qty * (Number(r.qty) || 0)) / totU).toFixed(2)));
                if (take > 0) {
                    out.push({ color: c, qty: Number(take.toFixed(2)) });
                    remToAssign = Number((remToAssign - take).toFixed(2));
                }
            }
        });
        return out.length ? out : [{ color: uRows[0].color || fallbackColor, qty }];
    };

    AJ.distributeQtyAcrossAllColors = function (o, qty) {
        const fallbackColor = String(o.color || 'عام').trim() || 'عام';
        const allRows = [
            ...AJ.normalizeColorRows(o.flatColors, o.flatDoors, fallbackColor),
            ...AJ.normalizeColorRows(o.uColors, o.uDoors, fallbackColor)
        ].filter(r => (Number(r.qty) || 0) > 0);
        if (!allRows.length) return [{ color: fallbackColor, qty }];

        const map = new Map();
        allRows.forEach(r => {
            const c = String(r.color || fallbackColor).trim() || fallbackColor;
            map.set(c, Number(((map.get(c) || 0) + (Number(r.qty) || 0)).toFixed(2)));
        });
        const entries = Array.from(map.entries());
        if (entries.length === 1) return [{ color: entries[0][0], qty }];

        const totAll = entries.reduce((s, [, v]) => s + v, 0);
        let remToAssign = qty;
        const out = [];
        entries.forEach(([c, w], idx) => {
            if (idx === entries.length - 1) {
                if (remToAssign > 0) out.push({ color: c, qty: Number(remToAssign.toFixed(2)) });
            } else {
                const take = Math.min(remToAssign, Number(((qty * w) / totAll).toFixed(2)));
                if (take > 0) {
                    out.push({ color: c, qty: Number(take.toFixed(2)) });
                    remToAssign = Number((remToAssign - take).toFixed(2));
                }
            }
        });
        return out.length ? out : [{ color: entries[0][0], qty }];
    };

    window.__ajApplyCloudSnapshot = function (colName, docs) {
        if (!Array.isArray(docs)) return;
        if (colName === 'users') {
            AJ.state.users = AJ.syncCoreUsers(docs);
            AJ.state.usersInitialized = true;
        } else if (colName === 'report') {
            const curDate = AJ.todayStr();
            AJ.lastObservedDateStr = curDate;
            const staleDocs = docs.filter(d => d && String(d.dateStr || '').trim() !== curDate);
            AJ.state.report = AJ.getTodayOnlyReport(docs);
            if (staleDocs.length > 0 && !AJ.isDailyRolloverRunning) {
                AJ.isDailyRolloverRunning = true;
                Promise.all(
                    staleDocs.filter(d => d && d.id).map(d => AJ.removeDoc('report', d.id))
                ).finally(() => {
                    AJ.isDailyRolloverRunning = false;
                });
            }
        } else if (colName === 'production') {
            docs.forEach(AJ.ensureOrderColorMaps);
            AJ.state.production = docs;
        } else if (colName === 'settings') {
            const cfg = docs.find(d => d.id === 'monthly_config');
            if (cfg) {
                const cloudResetAt = Number(cfg.monthlyResetAt) || 0;
                const cloudBonus = Math.max(0, Number(cfg.readyBonusDoors) || 0);
                AJ.state.monthlyResetAt = cloudResetAt;
                AJ.state.readyBonusDoors = cloudBonus;
                if (cloudResetAt > 0 && Array.isArray(AJ.state.production)) {
                    AJ.state.production.forEach(o => {
                        if ((Number(o.lastReadyAt) || 0) < cloudResetAt) {
                            o.talbeesCounted = 0;
                        }
                    });
                }
            }
        } else {
            AJ.state[colName] = docs;
        }
        AJ.saveLocal();
        if (AJ.currentUser && AJ.currentUser.username) {
            const refreshed = AJ.getUsersList().find(u => String(u.username).trim().toLowerCase() === String(AJ.currentUser.username).trim().toLowerCase());
            if (refreshed && typeof AJ.activateUserSession === 'function') {
                AJ.activateUserSession(refreshed, true);
                return;
            }
        }
        if (typeof AJ.renderAll === 'function') AJ.renderAll();
    };

    window.__ajSetSyncStatus = function (connected, text) {
        const tick = document.getElementById('sync-tick');
        if (!tick) return;
        tick.title = text || '';
        if (connected) {
            tick.className = 'w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[10px] shadow';
            tick.innerHTML = '<i class="fa-solid fa-check"></i>';
        } else {
            tick.className = 'w-4 h-4 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center text-[10px]';
            tick.innerHTML = '<i class="fa-solid fa-exclamation"></i>';
        }
    };
})();