(() => {
    const MAX_COLORS = 5, DELAY_DAYS = 3;
    const STAGE_KEYS = ['remF', 'remG', 'remH', 'remI', 'remJ', 'remK', 'remL', 'remM', 'remN'];
    const STAGES = {
        remF: { title: 'منشار فلات', next: 'منجز' }, remG: { title: 'منشار U', next: 'منجز' },
        remH: { title: 'شريط', next: 'منجز' }, remI: { title: 'صنفرة', next: 'منجز' },
        remJ: { title: 'تلبيس', next: 'منجز' }, remK: { title: 'حلق', next: 'منجز' },
        remL: { title: 'برواز', next: 'منجز' }, remM: { title: 'مولدينج U', next: 'تشييك' },
        remN: { title: 'تشييك', next: 'جاهز' }
    };
    const PERM_GROUPS = [
        { title: 'مراحل الإنتاج', items: STAGE_KEYS.map(k => ({ key: k, label: STAGES[k].title })) },
        { title: 'الأقسام والإدارة', items: [
            { key: 'tab_clients', label: 'العملاء' }, { key: 'tab_report', label: 'تقرير الإنتاج' },
            { key: 'tab_warehouse', label: 'المستودع' }, { key: 'manage_orders', label: 'إضافة وتعديل الطلبات' },
            { key: 'notes_actions', label: 'ملاحظات وإرسال (عاجل/تم)' }, { key: 'canChangePassword', label: 'تغيير كلمة المرور' }
        ]}
    ];
    const PERM_LABELS = Object.fromEntries(PERM_GROUPS.flatMap(g => g.items.map(i => [i.key, i.label])));
    const ALL_PERMS = ['tab_production', ...PERM_GROUPS.flatMap(g => g.items.map(i => i.key))];
    const INITIAL_USERS = [{ id: 'u_aj', name: 'AJ (المدير العام)', username: 'aj', password: '2087', isSuperAdmin: true, permissions: [...ALL_PERMS] }];

    const isLegacyUser = u => {
        if (!u) return true;
        const id = String(u.id || '').trim().toLowerCase(), un = String(u.username || '').trim().toLowerCase(), pw = String(u.password || '').trim();
        return ['u_legacy_1', 'u_legacy_2'].includes(id) || ['guest', 'demo', 'test'].includes(un) || (pw === '2010' && un !== 'aj');
    };
    const fmtDate = ts => { const d = new Date(Number(ts) || Date.now()); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; };
    const todayStr = () => fmtDate(Date.now());
    const curMonthKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
    const dayAr = (d = new Date()) => ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'][d.getDay()];
    const normAr = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
    const sumArr = arr => Number((arr || []).reduce((s, v) => s + Math.max(0, Number(v) || 0), 0).toFixed(2));
    const calcHaluq = doors => Math.ceil(Math.max(0, Number(doors) || 0) * 2.5);
    const calcBarwaz = doors => Number((Math.max(0, Number(doors) || 0) * 5).toFixed(2));

    function beep() {
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)(), osc = ctx.createOscillator(), gain = ctx.createGain();
            osc.type = 'sawtooth'; osc.frequency.setValueAtTime(520, ctx.currentTime); osc.frequency.setValueAtTime(380, ctx.currentTime + 0.15);
            gain.gain.setValueAtTime(0.18, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
            osc.connect(gain); gain.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + 0.36);
        } catch (e) {}
    }

    const normRows = (rows, fbQty, fbCol) => {
        const clean = (Array.isArray(rows) ? rows : []).map(r => ({ color: String(r && r.color ? r.color : fbCol || '').trim(), qty: Math.max(0, Number(r && r.qty) || 0) })).filter(r => r.color || r.qty > 0).slice(0, MAX_COLORS);
        if (clean.length) return clean;
        const q = Math.max(0, Number(fbQty) || 0);
        return (q > 0 || fbCol) ? [{ color: String(fbCol || '').trim(), qty: q }] : [{ color: '', qty: 0 }];
    };

    const colText = item => {
        const fb = String(item.color || '').trim(), m = new Map();
        [...normRows(item.flatColors, item.flatDoors, fb), ...normRows(item.uColors, item.uDoors, fb)].forEach(r => {
            const c = String(r.color || fb || '').trim(), q = Math.max(0, Number(r.qty) || 0);
            if (c) m.set(c, Number(((m.get(c) || 0) + q).toFixed(2)));
        });
        const entries = Array.from(m.entries());
        return !entries.length ? String(item.color || '-') : (entries.length === 1 ? entries[0][0] : entries.map(([c, q]) => `${c} (${q})`).join(' + '));
    };

    function defaultData() {
        const fD = 4, uD = 1, tot = fD + uD;
        return {
            users: INITIAL_USERS.map(u => ({ ...u, permissions: [...u.permissions] })), usersInitialized: true,
            clients: [
                { id: 'cli_185', fileNo: '185', clientName: 'مؤسسة البناء الحديث', color: '205', flatDoors: 4, uDoors: 1, flatColors: [{ color: '205', qty: 4 }], uColors: [{ color: '205', qty: 1 }], createdAt: Date.now() - 86400000, dateStr: fmtDate(Date.now() - 86400000) },
                { id: 'cli_273', fileNo: '273', clientName: 'علي حسن الزهراني', color: '102', flatDoors: 4, uDoors: 6, flatColors: [{ color: '102', qty: 4 }], uColors: [{ color: '102', qty: 6 }], createdAt: Date.now(), dateStr: todayStr() }
            ],
            production: [{
                id: 'ord_185', fileNo: '185', clientName: 'مؤسسة البناء الحديث', color: '205',
                flatDoors: fD, uDoors: uD, flatColors: [{ color: '205', qty: fD }], uColors: [{ color: '205', qty: uD }],
                remF: fD, remG: uD, remH: fD, remI: tot, remJ: tot,
                remK: calcHaluq(tot), remL: calcBarwaz(tot), remM: uD, remN: tot,
                uDoneCheck: 0, sentFlat: 0, sentU: 0, sentHaluq: 0, sentBarwaz: 0,
                hasPartialDispatch: false, dispatchBatchCount: 0, talbeesCounted: 0, lastReadyAt: 0,
                notes: '', createdAt: Date.now() - (4 * 86400000) - 3600000, dateStr: fmtDate(Date.now() - (4 * 86400000))
            }],
            report: [], warehouse: [], readyBonusDoors: 0, monthlyResetAt: 0, activeMonthKey: curMonthKey()
        };
    }

    window.AJCfg = {
        MAX_COLORS, DELAY_DAYS, STAGE_KEYS, STAGES, PERM_GROUPS, PERM_LABELS, ALL_PERMS, INITIAL_USERS,
        isLegacyUser, fmtDate, todayStr, curMonthKey, dayAr, normAr, sumArr, calcHaluq, calcBarwaz, beep, normRows, colText, defaultData
    };
    window.__ajIsLegacyRemovedUser = isLegacyUser;
    window.__ajGetDefaultSeed = () => defaultData();
})();