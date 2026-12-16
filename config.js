(() => {
    const AJ = window.AJ = window.AJ || {};

    AJ.MAX_COLORS_PER_TYPE = 5;
    AJ.DELAY_DAYS_THRESHOLD = 3;
    AJ.STAGE_KEYS = ['remF', 'remG', 'remH', 'remI', 'remJ', 'remK', 'remL', 'remM', 'remN'];
    AJ.COLOR_STAGES = new Set(['remH', 'remJ', 'remK', 'remL']);
    AJ.STAGES = {
        remF: { title: 'منشار فلات', next: 'شريط' },
        remG: { title: 'منشار U', next: 'صنفرة' },
        remH: { title: 'شريط', next: 'صنفرة' },
        remI: { title: 'صنفرة', next: 'تلبيس' },
        remJ: { title: 'تلبيس', next: 'مولدينج U / تشييك' },
        remK: { title: 'حلق', next: 'جاهز' },
        remL: { title: 'برواز', next: 'جاهز' },
        remM: { title: 'مولدينج U', next: 'تشييك' },
        remN: { title: 'تشييك', next: 'جاهز' }
    };
    AJ.PERM_GROUPS = [
        {
            title: 'مراحل الإنتاج',
            items: [
                { key: 'remF', label: 'منشار فلات' },
                { key: 'remG', label: 'منشار U' },
                { key: 'remH', label: 'شريط' },
                { key: 'remI', label: 'صنفرة' },
                { key: 'remJ', label: 'تلبيس' },
                { key: 'remK', label: 'حلق' },
                { key: 'remL', label: 'برواز' },
                { key: 'remM', label: 'مولدينج U' },
                { key: 'remN', label: 'تشييك' }
            ]
        },
        {
            title: 'الأقسام والإدارة',
            items: [
                { key: 'tab_clients', label: 'العملاء' },
                { key: 'tab_report', label: 'تقرير الإنتاج' },
                { key: 'tab_warehouse', label: 'المستودع' },
                { key: 'manage_orders', label: 'إضافة وتعديل الطلبات' },
                { key: 'notes_actions', label: 'ملاحظات وإرسال (عاجل/تم)' },
                { key: 'canChangePassword', label: 'تغيير كلمة المرور' }
            ]
        }
    ];
    AJ.PERM_LABELS = {};
    AJ.PERM_GROUPS.forEach(g => g.items.forEach(it => { AJ.PERM_LABELS[it.key] = it.label; }));
    AJ.ALL_PERMS = ['tab_production', ...AJ.PERM_GROUPS.flatMap(g => g.items.map(i => i.key))];

    AJ.INITIAL_USERS = [
        { id: 'u_aj', name: 'AJ (المدير العام)', username: 'aj', password: '2087', isSuperAdmin: true, permissions: [...AJ.ALL_PERMS] }
    ];
    AJ.LEGACY_REMOVED_USER_IDS = new Set(['u_legacy_1', 'u_legacy_2']);
    AJ.LEGACY_REMOVED_USERNAMES = new Set(['guest', 'demo', 'test']);

    AJ.isLegacyRemovedUser = function (u) {
        if (!u) return true;
        const id = String(u.id || '').trim().toLowerCase();
        const uname = String(u.username || '').trim().toLowerCase();
        const pwd = String(u.password || '').trim();
        if (AJ.LEGACY_REMOVED_USER_IDS.has(id) || AJ.LEGACY_REMOVED_USERNAMES.has(uname)) return true;
        if (pwd === '2010' && uname !== 'aj') return true;
        return false;
    };

    AJ.formatDateFromTs = (ts) => {
        const d = new Date(Number(ts) || Date.now());
        return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    };
    AJ.todayStr = () => AJ.formatDateFromTs(Date.now());
    AJ.dayNameAr = (d = new Date()) => ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'][d.getDay()];

    AJ.playWarningBeep = function () {
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(520, ctx.currentTime);
            osc.frequency.setValueAtTime(380, ctx.currentTime + 0.15);
            gain.gain.setValueAtTime(0.18, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.36);
        } catch (e) {}
    };

    AJ.normalizeColorRows = function (rows, fallbackQty, fallbackColor) {
        const clean = (Array.isArray(rows) ? rows : [])
            .map(r => ({
                color: String(r && r.color ? r.color : fallbackColor || '').trim(),
                qty: Math.max(0, Number(r && r.qty) || 0)
            }))
            .filter(r => r.color || r.qty > 0)
            .slice(0, AJ.MAX_COLORS_PER_TYPE);

        if (clean.length) return clean;
        const q = Math.max(0, Number(fallbackQty) || 0);
        if (q > 0 || fallbackColor) {
            return [{ color: String(fallbackColor || '').trim(), qty: q }];
        }
        return [{ color: '', qty: 0 }];
    };

    AJ.buildInitialStageColorMap = function (item) {
        const fallbackColor = String(item.color || 'عام').trim() || 'عام';
        const flatRows = AJ.normalizeColorRows(item.flatColors, item.flatDoors, fallbackColor);
        const uRows = AJ.normalizeColorRows(item.uColors, item.uDoors, fallbackColor);

        const doorsByColor = {};
        flatRows.forEach(r => {
            const c = String(r.color || fallbackColor).trim() || fallbackColor;
            const q = Math.max(0, Number(r.qty) || 0);
            if (q > 0) doorsByColor[c] = Number(((doorsByColor[c] || 0) + q).toFixed(2));
        });
        uRows.forEach(r => {
            const c = String(r.color || fallbackColor).trim() || fallbackColor;
            const q = Math.max(0, Number(r.qty) || 0);
            if (q > 0) doorsByColor[c] = Number(((doorsByColor[c] || 0) + q).toFixed(2));
        });

        const haluqByColor = {};
        const barwazByColor = {};
        Object.entries(doorsByColor).forEach(([c, tot]) => {
            haluqByColor[c] = Number((tot * 2.5).toFixed(2));
            barwazByColor[c] = Number((tot * 5).toFixed(2));
        });

        return {
            remH: {},
            remJ: {},
            remK: haluqByColor,
            remL: barwazByColor,
            uInJ: {}
        };
    };

    AJ.ensureOrderColorMaps = function (o) {
        if (!o.stageColors || typeof o.stageColors !== 'object') {
            const fallbackColor = String(o.color || 'عام').trim() || 'عام';
            const flatRows = AJ.normalizeColorRows(o.flatColors, o.flatDoors, fallbackColor);
            const uRows = AJ.normalizeColorRows(o.uColors, o.uDoors, fallbackColor);

            const allocateByWeights = (totalVal, rows) => {
                const val = Number(totalVal) || 0;
                const res = {};
                if (val <= 0) return res;
                const validRows = rows.filter(r => (Number(r.qty) || 0) > 0);
                const sumW = validRows.reduce((s, r) => s + (Number(r.qty) || 0), 0);
                if (!validRows.length || sumW <= 0) {
                    res[fallbackColor] = val;
                    return res;
                }
                let allocated = 0;
                validRows.forEach((r, i) => {
                    const c = String(r.color || fallbackColor).trim() || fallbackColor;
                    if (i === validRows.length - 1) {
                        res[c] = Number(((res[c] || 0) + Math.max(0, val - allocated)).toFixed(2));
                    } else {
                        const share = Number(((val * (Number(r.qty) || 0)) / sumW).toFixed(2));
                        res[c] = Number(((res[c] || 0) + share).toFixed(2));
                        allocated = Number((allocated + share).toFixed(2));
                    }
                });
                return res;
            };

            const allRows = [...flatRows, ...uRows];
            o.stageColors = {
                remH: allocateByWeights(o.remH, flatRows),
                remJ: allocateByWeights(o.remJ, allRows),
                remK: allocateByWeights(o.remK, allRows),
                remL: allocateByWeights(o.remL, allRows),
                uInJ: allocateByWeights(o.uInJ, uRows)
            };
        }
        ['remH', 'remJ', 'remK', 'remL', 'uInJ'].forEach(k => {
            if (!o.stageColors[k] || typeof o.stageColors[k] !== 'object') {
                o.stageColors[k] = {};
            }
        });
        return o.stageColors;
    };

    AJ.getOrderDefinedColors = function (o) {
        const fallbackColor = String(o.color || '').trim();
        const list = [];
        const pushUnique = c => {
            const clean = String(c || '').trim();
            if (clean && !list.includes(clean)) list.push(clean);
        };
        (Array.isArray(o.flatColors) ? o.flatColors : []).forEach(r => pushUnique(r.color));
        (Array.isArray(o.uColors) ? o.uColors : []).forEach(r => pushUnique(r.color));
        if (o.stageColors) {
            Object.values(o.stageColors).forEach(mapObj => {
                if (mapObj && typeof mapObj === 'object') {
                    Object.keys(mapObj).forEach(pushUnique);
                }
            });
        }
        if (!list.length && fallbackColor) pushUnique(fallbackColor);
        return list;
    };

    AJ.getColorBreakdown = function (item) {
        const fallbackColor = String(item.color || '').trim();
        const flatRows = AJ.normalizeColorRows(item.flatColors, item.flatDoors, fallbackColor);
        const uRows = AJ.normalizeColorRows(item.uColors, item.uDoors, fallbackColor);
        const map = new Map();

        const addRow = (row, kind) => {
            const cName = String(row.color || fallbackColor || 'غير محدد').trim() || 'غير محدد';
            const q = Math.max(0, Number(row.qty) || 0);
            if (!cName && q <= 0) return;
            if (!map.has(cName)) {
                map.set(cName, { color: cName, flat: 0, u: 0, doors: 0, haluq: 0, barwaz: 0 });
            }
            const entry = map.get(cName);
            if (kind === 'flat') entry.flat = Number((entry.flat + q).toFixed(2));
            if (kind === 'u') entry.u = Number((entry.u + q).toFixed(2));
            entry.doors = Number((entry.flat + entry.u).toFixed(2));
            entry.haluq = Number((entry.doors * 2.5).toFixed(2));
            entry.barwaz = Number((entry.doors * 5).toFixed(2));
        };

        flatRows.forEach(r => addRow(r, 'flat'));
        uRows.forEach(r => addRow(r, 'u'));
        return Array.from(map.values()).filter(x => x.doors > 0 || x.color !== 'غير محدد');
    };

    AJ.getColorSummaryText = function (item) {
        const breakdown = AJ.getColorBreakdown(item);
        if (!breakdown.length) {
            return String(item.color || '-');
        }
        if (breakdown.length === 1) {
            return breakdown[0].color;
        }
        return breakdown.map(b => `${b.color} (${b.doors})`).join(' + ');
    };

    AJ.renderColorChipsHtml = function (item) {
        const breakdown = AJ.getColorBreakdown(item);
        if (!breakdown.length) {
            return `<span class="px-3 py-1 rounded-xl bg-amber-100 border border-amber-400 text-slate-950 text-xs sm:text-sm font-black">اللون: ${item.color || '-'}</span>`;
        }
        return `
        <div class="flex flex-wrap gap-1.5 mt-1">
            ${breakdown.map(b => `
                <span class="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-300 text-slate-950 text-xs font-black inline-flex items-center gap-1.5">
                    <span class="text-amber-950 font-black">${b.color}</span>
                    <span class="text-slate-700 font-extrabold text-[11px]">[${b.flat > 0 ? `فلات:${b.flat}` : ''}${b.flat > 0 && b.u > 0 ? '، ' : ''}${b.u > 0 ? `U:${b.u}` : ''}${b.flat <= 0 && b.u <= 0 ? `أبواب:${b.doors}` : ''}]</span>
                    <span class="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-950 text-[10px] font-black">حلق:${b.haluq} | برواز:${b.barwaz}</span>
                </span>`).join('')}
        </div>`;
    };

    AJ.defaultData = function () {
        const ord185 = {
            id: 'ord_185', fileNo: '185', clientName: 'مؤسسة البناء الحديث', color: '205',
            flatDoors: 94, uDoors: 4,
            flatColors: [{ color: '205', qty: 94 }],
            uColors: [{ color: '205', qty: 4 }],
            remF: 3, remG: 4, remH: 91, remI: 0, remJ: 0,
            remK: 245, remL: 490, remM: 0, remN: 0, uInJ: 0, uDoneCheck: 0,
            sentFlat: 0, sentU: 0, sentHaluq: 0, sentBarwaz: 0, talbeesCounted: 0, notes: '',
            createdAt: Date.now() - (4 * 86400000) - 3600000,
            dateStr: AJ.formatDateFromTs(Date.now() - (4 * 86400000))
        };
        AJ.ensureOrderColorMaps(ord185);

        return {
            users: AJ.INITIAL_USERS.map(u => ({ ...u, permissions: [...u.permissions] })),
            usersInitialized: true,
            clients: [
                {
                    id: 'cli_185', fileNo: '185', clientName: 'مؤسسة البناء الحديث', color: '205',
                    flatDoors: 94, uDoors: 4,
                    flatColors: [{ color: '205', qty: 94 }],
                    uColors: [{ color: '205', qty: 4 }],
                    createdAt: Date.now() - 86400000,
                    dateStr: AJ.formatDateFromTs(Date.now() - 86400000)
                },
                {
                    id: 'cli_273', fileNo: '273', clientName: 'علي حسن الزهراني', color: '102',
                    flatDoors: 4, uDoors: 6,
                    flatColors: [{ color: '102', qty: 4 }],
                    uColors: [{ color: '102', qty: 6 }],
                    createdAt: Date.now(),
                    dateStr: AJ.todayStr()
                }
            ],
            production: [ord185],
            report: [],
            warehouse: [],
            readyBonusDoors: 0,
            monthlyResetAt: 0
        };
    };

    AJ.STORAGE_KEY = 'aj_prod_tracking_v2087_clean';
    AJ.SESSION_KEY = 'aj_prod_session_v2087_clean';

    try {
        ['aj_prod_tracking_v12', 'aj_prod_session_v12', 'aj_prod_tracking_v2087', 'aj_prod_session_v2087'].forEach(k => localStorage.removeItem(k));
    } catch (e) {}

    window.__ajIsLegacyRemovedUser = AJ.isLegacyRemovedUser;
    window.__ajGetDefaultSeed = function () {
        return AJ.defaultData();
    };
})();