(() => {
    const C = window.AJCfg, S = window.AJStore, state = S.state;
    let currentUser = null, activeTab = 'production', layouts = { production: 'cards', clients: 'cards', report: 'cards', warehouse: 'cards' };
    let openStageBox = null, openNoteBox = null, pendingStep = {}, modalFlat = [], modalU = [];

    function toast(msg, type = 'ok') {
        const box = document.getElementById('toast-box'); if (!box) return;
        const el = document.createElement('div');
        el.className = `${type === 'err' ? 'bg-red-600' : type === 'warn' ? 'bg-amber-600' : 'bg-emerald-600'} text-white px-4 py-3 rounded-xl shadow-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 pointer-events-auto`;
        el.innerHTML = `<i class="fa-solid ${type === 'err' ? 'fa-circle-xmark' : 'fa-circle-check'}"></i><span>${msg}</span>`;
        box.appendChild(el); setTimeout(() => { try { el.remove(); } catch (e) {} }, 3000);
    }
    function askConfirm(msg) {
        return new Promise(res => {
            const m = document.getElementById('confirm-modal'); document.getElementById('confirm-msg').textContent = msg; m.classList.remove('hidden');
            const done = v => { m.classList.add('hidden'); res(v); };
            document.getElementById('confirm-yes').onclick = () => done(true); document.getElementById('confirm-no').onclick = () => done(false);
        });
    }
    const hasPerm = k => Boolean(currentUser && (currentUser.isSuperAdmin === true || (Array.isArray(currentUser.permissions) && currentUser.permissions.includes(k))));
    const canOrders = () => Boolean(currentUser && (currentUser.isSuperAdmin === true || hasPerm('manage_orders')));
    const workList = u => !u ? [] : (u.isSuperAdmin ? ['إدارة كاملة لكل المراحل والنظام'] : (u.permissions || []).filter(p => p !== 'tab_production' && p !== 'canChangePassword').map(p => C.PERM_LABELS[p] || p));
    const workHtml = u => !u ? '-' : (u.isSuperAdmin ? '<span class="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-black text-xs inline-block">إدارة كاملة لكل المراحل والنظام</span>' : (!workList(u).length ? '<span class="text-slate-400 text-xs font-bold">لم يتم تحديد عمل بعد</span>' : `<div class="flex flex-wrap gap-1">${workList(u).map(w => `<span class="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-blue-900 text-xs font-extrabold">${w}</span>`).join('')}</div>`));

    function activateSession(found, silent = false) {
        const isAdm = Boolean(found.isSuperAdmin === true || String(found.username || '').trim().toLowerCase() === 'aj');
        currentUser = { ...found, isSuperAdmin: isAdm, isAdmin: isAdm, permissions: isAdm ? [...C.ALL_PERMS] : [...(found.permissions || [])] };
        S.saveSession(currentUser);
        document.getElementById('login-screen').classList.add('hidden'); document.getElementById('app-shell').classList.remove('hidden');
        document.getElementById('hdr-avatar').textContent = (currentUser.name || 'U').charAt(0);
        document.getElementById('hdr-name').textContent = currentUser.name;
        document.getElementById('hdr-role').textContent = isAdm ? 'كامل الصلاحيات (Admin)' : `صلاحيات مخصصة (${currentUser.permissions.filter(k => C.STAGE_KEYS.includes(k)).length})`;
        document.getElementById('btn-self-pwd').classList.toggle('hidden', !hasPerm('canChangePassword'));
        if (document.getElementById('btn-reset-report')) document.getElementById('btn-reset-report').classList.toggle('hidden', !isAdm);
        const extra = isAdm || hasPerm('tab_clients') || hasPerm('tab_report') || hasPerm('tab_warehouse');
        if (document.getElementById('mainNavTabs')) document.getElementById('mainNavTabs').classList.toggle('hidden', !extra);
        [['clients', isAdm || hasPerm('tab_clients')], ['report', isAdm || hasPerm('tab_report')], ['warehouse', isAdm || hasPerm('tab_warehouse')], ['users', isAdm]].forEach(([t, vis]) => {
            const b = document.querySelector(`[data-tab="${t}"]`), s = document.getElementById(`sec-${t}`);
            if (b) b.classList.toggle('hidden', !vis); if (!vis && s) s.classList.add('hidden');
        });
        document.getElementById('prod-admin-actions').classList.toggle('hidden', !canOrders());
        document.getElementById('prod-toggle-wrap').classList.toggle('hidden', !isAdm);
        if (!isAdm) layouts.production = 'cards';
        window.switchTab(activeTab || 'production');
        if (!silent) toast(`مرحباً بك، ${currentUser.name}`);
    }

    window.onCloudUpdated = () => {
        const ref = currentUser && S.getUsers().find(u => String(u.username).trim().toLowerCase() === String(currentUser.username).trim().toLowerCase());
        if (ref) activateSession(ref, true); else renderAll();
    };

    window.doLogin = (uIn, pIn) => {
        const u = String(uIn || '').trim().toLowerCase(), p = String(pIn || '').trim(), err = document.getElementById('login-err');
        if (!u || !p) { if (err) { err.textContent = 'يرجى إدخال اسم المستخدم وكلمة المرور!'; err.classList.remove('hidden'); } return; }
        const f = S.getUsers().find(x => String(x.username || '').trim().toLowerCase() === u && String(x.password || '').trim() === p);
        if (!f) { if (err) { err.textContent = 'اسم المستخدم أو كلمة المرور غير صحيحة!'; err.classList.remove('hidden'); } return; }
        if (err) err.classList.add('hidden'); activateSession(f, false);
    };
    window.handleLoginSubmit = e => { if (e && e.preventDefault) e.preventDefault(); window.doLogin(document.getElementById('login-user')?.value, document.getElementById('login-pass')?.value); };
    window.doLogout = () => { currentUser = null; openStageBox = null; pendingStep = {}; S.clearSession(); if (document.getElementById('login-pass')) document.getElementById('login-pass').value = ''; document.getElementById('app-shell').classList.add('hidden'); document.getElementById('login-screen').classList.remove('hidden'); };

    window.closeKpiModal = () => document.getElementById('kpi-modal').classList.add('hidden');
    window.openKpiDetails = type => {
        const t = document.getElementById('kpi-modal-title'), b = document.getElementById('kpi-modal-body');
        if (type === 'active') { t.textContent = `تفاصيل الطلبات قيد التصنيع (${state.production.length})`; b.innerHTML = state.production.map(o => `<div class="p-3 rounded-2xl bg-slate-50 border flex items-center justify-between"><div><div class="font-black">#${o.fileNo} - ${o.clientName}</div><div class="text-xs font-bold text-slate-600">اللون: ${C.colText(o)} | فلات: ${o.flatDoors || 0} | U: ${o.uDoors || 0}</div></div><span class="px-2.5 py-1 rounded-xl font-black text-xs ${S.calcStats(o).done ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}">${S.calcStats(o).pct}%</span></div>`).join('') || '<p class="text-center text-slate-500 py-6 font-bold">لا توجد طلبات</p>'; }
        else if (type === 'doors') { const f = C.sumArr(state.production.map(o => o.flatDoors)), u = C.sumArr(state.production.map(o => o.uDoors)); t.textContent = `أبواب تحت التصنيع (${f + u} باب)`; b.innerHTML = `<div class="grid grid-cols-2 gap-2 mb-2 text-center"><div class="p-2 rounded-xl bg-amber-50 border"><div class="text-xs font-bold">فلات</div><div class="text-lg font-black text-amber-700">${f}</div></div><div class="p-2 rounded-xl bg-blue-50 border"><div class="text-xs font-bold">U</div><div class="text-lg font-black text-blue-700">${u}</div></div></div>` + state.production.map(o => `<div class="p-3 rounded-2xl bg-slate-50 border flex justify-between"><div><div class="font-black">#${o.fileNo} - ${o.clientName}</div><div class="text-xs font-bold text-slate-600">اللون: ${C.colText(o)}</div></div><span class="font-black text-xs">${S.ordDoors(o)} باب</span></div>`).join(''); }
        else if (type === 'ready') { const r = state.production.filter(o => S.calcStats(o).done); t.textContent = `الطلبات الجاهزة (${r.length})`; b.innerHTML = r.map(o => `<div class="p-3 rounded-2xl bg-emerald-50 border flex justify-between"><div><div class="font-black text-emerald-950">#${o.fileNo} - ${o.clientName}</div><div class="text-xs font-bold text-emerald-800">اللون: ${C.colText(o)}</div></div><span class="px-2.5 py-1 rounded-xl bg-emerald-600 text-white text-xs font-black">100%</span></div>`).join('') || '<p class="text-center text-slate-500 py-6 font-bold">لا توجد طلبات جاهزة</p>'; }
        else if (type === 'wh') { t.textContent = `سجل المستودع (${state.warehouse.length})`; b.innerHTML = state.warehouse.map(w => `<div class="p-3 rounded-2xl bg-slate-50 border flex justify-between"><div><div class="font-black">#${w.fileNo} - ${w.clientName}</div><div class="text-xs font-bold text-slate-600">اللون: ${C.colText(w)} (${w.dateStr})</div></div><span class="px-2.5 py-1 rounded-xl text-xs font-black bg-emerald-100 text-emerald-800">${S.whDoors(w)} باب</span></div>`).join('') || '<p class="text-center text-slate-500 py-6 font-bold">المستودع فارغ</p>'; }
        document.getElementById('kpi-modal').classList.remove('hidden');
    };

    window.resetMonthlyTarget = async () => {
        if (!currentUser || !currentUser.isSuperAdmin || !(await askConfirm('هل تريد تصفير عداد الأبواب الجاهزة الشهري؟'))) return;
        const stamp = Date.now(); state.readyBonusDoors = 0; state.monthlyResetAt = stamp; state.activeMonthKey = C.curMonthKey();
        state.production.forEach(o => { if ((Number(o.lastReadyAt) || 0) < stamp) o.talbeesCounted = 0; });
        S.saveLocal(); renderAll(); toast('تم تصفير عداد الشهر');
        await Promise.all([S.syncMonthCfg(), ...state.production.map(o => S.syncDoc('production', o))]);
    };

    window.completeAllOrderStages = async orderId => {
        await S.checkRollover(true);
        const o = state.production.find(x => x.id === orderId); if (!o) return;
        const remAdd = Math.max(0, Number((S.ordDoors(o) - S.readyDoorsOrd(o)).toFixed(2)));
        if (S.calcStats(o).done && remAdd <= 0) return toast('الطلب جاهز بالكامل بالفعل', 'warn');
        if (!(await askConfirm(`تجهيز كامل الطلب #${o.fileNo} (100%) وإضافة ${remAdd} باب للجاهز؟`))) return;
        const { rep, extra } = S.upsertRep(o, r => {
            r.cutFlat = C.sumArr([r.cutFlat, o.remF]); r.cutU = C.sumArr([r.cutU, o.remG]);
            r.doneSharit = C.sumArr([r.doneSharit, o.remH]); r.doneSanfara = C.sumArr([r.doneSanfara, o.remI]);
            r.doneTalbees = C.sumArr([r.doneTalbees, o.remJ]); r.doneHaluq = C.sumArr([r.doneHaluq, o.remK]);
            r.doneBarwaz = C.sumArr([r.doneBarwaz, o.remL]); r.doneU = C.sumArr([r.doneU, o.remM]);
            r.doneCheck = C.sumArr([r.doneCheck, o.remN]);
        });
        C.STAGE_KEYS.forEach(k => { o[k] = 0; });
        o.uDoneCheck = Number(o.uDoors) || 0;
        openStageBox = null; pendingStep = {};
        await S.addReadyDoors(o, remAdd); renderAll(); toast(`تم تجهيز ملف #${o.fileNo} (100%)`);
        await Promise.all([S.syncDoc('production', o), S.syncDoc('report', rep), ...extra.map(x => S.removeDoc('report', x))]);
    };

    const stepId = (oid, f) => `inp_${oid}_${f}`;
    window.stepStage = (oid, f, d, mx) => {
        const cap = Math.max(0, Number(mx) || 0), k = `${oid}:${f}`, inp = document.getElementById(stepId(oid, f));
        const cur = Math.max(0, Math.min(cap, isNaN(inp ? Number(inp.value) : Number(pendingStep[k] || 0)) ? 0 : (inp ? Number(inp.value) : Number(pendingStep[k] || 0))));
        const nxt = Math.max(0, Math.min(cap, Number((cur + Number(d)).toFixed(2))));
        pendingStep[k] = nxt; if (inp) inp.value = nxt;
    };
    window.setPresetStage = (oid, f, v, mx) => {
        const cap = Math.max(0, Number(mx) || 0), k = `${oid}:${f}`, nxt = Math.max(0, Math.min(cap, Number(v) || 0));
        pendingStep[k] = nxt; const inp = document.getElementById(stepId(oid, f)); if (inp) inp.value = nxt;
    };
    window.syncInputStage = (oid, f, rv, mx) => {
        const cap = Math.max(0, Number(mx) || 0), k = `${oid}:${f}`;
        let n = Number(rv); if (isNaN(n) || n < 0) n = 0; if (n > cap) n = cap;
        pendingStep[k] = n; const inp = document.getElementById(stepId(oid, f)); if (inp && Number(inp.value) !== n) inp.value = n;
    };
    window.toggleAdminStage = (oid, f) => {
        const k = `${oid}:${f}`;
        openStageBox = openStageBox === k ? null : k; if (openStageBox) pendingStep[k] = 0; window.renderProduction();
    };
    window.closeTableStageModal = () => document.getElementById('table-stage-modal').classList.add('hidden');
    window.openTableStageEditor = (oid, f) => {
        const o = state.production.find(x => x.id === oid); if (!o) return;
        if (!(currentUser && currentUser.isSuperAdmin) && !hasPerm(f)) return toast('ليس لديك صلاحية هذه المرحلة', 'err');
        const tot = Number(o[f]) || 0; if (tot <= 0) return toast('المرحلة مكتملة بالفعل', 'warn');
        document.getElementById('tsm-title').textContent = `${C.STAGES[f].title} - ملف #${o.fileNo}`;
        document.getElementById('tsm-subtitle').textContent = `${o.clientName} | المتبقي: ${tot}`;
        pendingStep[`${o.id}:${f}`] = 0;
        document.getElementById('tsm-body').innerHTML = `<div class="rounded-2xl border-2 border-amber-300 bg-amber-50 p-3">${stepperHtml(o.id, f, tot)}</div>`;
        document.getElementById('table-stage-modal').classList.remove('hidden');
    };

    window.commitStage = async (oid, f) => {
        await S.checkRollover(true);
        const o = state.production.find(x => x.id === oid); if (!o) return;
        const k = `${oid}:${f}`, inp = document.getElementById(stepId(oid, f)), rem = Number(o[f]) || 0;
        const qty = Math.max(0, Math.min(rem, isNaN(inp ? Number(inp.value) : Number(pendingStep[k] || 0)) ? 0 : (inp ? Number(inp.value) : Number(pendingStep[k] || 0))));
        if (qty <= 0) return toast('أدخل كمية أكبر من صفر', 'warn');

        o[f] = Math.max(0, Number((rem - qty).toFixed(2)));
        if (f === 'remM') o.uDoneCheck = C.sumArr([o.uDoneCheck, qty]);

        const rMap = { remF: 'cutFlat', remG: 'cutU', remH: 'doneSharit', remI: 'doneSanfara', remJ: 'doneTalbees', remK: 'doneHaluq', remL: 'doneBarwaz', remM: 'doneU', remN: 'doneCheck' };
        const { rep, extra } = S.upsertRep(o, r => { r[rMap[f]] = C.sumArr([r[rMap[f]], qty]); });
        pendingStep[k] = 0; openStageBox = null; window.closeTableStageModal();
        if (f === 'remN') await S.addReadyDoors(o, qty); else await S.syncDoc('production', o);
        renderAll(); toast(`تم خصم (${qty}) من ${C.STAGES[f].title}`);
        await Promise.all([S.syncDoc('report', rep), ...extra.map(x => S.removeDoc('report', x))]);
    };

    window.handleDispatch = async (oid, type) => {
        const o = state.production.find(x => x.id === oid); if (!o) return;
        const st = S.calcStats(o);
        if (type === 'ajil') {
            const dF = Math.max(0, Number((((Number(o.flatDoors) || 0) - (Number(o.remF) || 0)) - (Number(o.sentFlat) || 0)).toFixed(2)));
            const dU = Math.max(0, Number((Math.min(Number(o.uDoors) || 0, Number(o.uDoneCheck) || 0) - (Number(o.sentU) || 0)).toFixed(2)));
            const dH = Math.max(0, Number(((C.calcHaluq(st.tot) - (Number(o.remK) || 0)) - (Number(o.sentHaluq) || 0)).toFixed(2)));
            const dB = Math.max(0, Number(((C.calcBarwaz(st.tot) - (Number(o.remL) || 0)) - (Number(o.sentBarwaz) || 0)).toFixed(2)));
            if (dF + dU + dH + dB <= 0) return toast('لا توجد كميات جديدة للإرسال العاجل', 'warn');
            if (!(await askConfirm(`إرسال دفعة عاجلة للمستودع لملف #${o.fileNo}؟`))) return;
            o.sentFlat = C.sumArr([o.sentFlat, dF]); o.sentU = C.sumArr([o.sentU, dU]); o.sentHaluq = C.sumArr([o.sentHaluq, dH]); o.sentBarwaz = C.sumArr([o.sentBarwaz, dB]);
            o.hasPartialDispatch = true; const bNo = (Number(o.dispatchBatchCount) || 0) + 1; o.dispatchBatchCount = bNo;
            const wh = { id: `wh_${Date.now()}_${bNo}`, fileNo: o.fileNo, clientName: o.clientName, color: o.color, flatColors: o.flatColors || [], uColors: o.uColors || [], flatQty: dF, uQty: dU, haluq: dH, barwaz: dB, totalDoors: C.sumArr([dF, dU]), type: `عاجل (دفعة ${bNo})`, dateStr: C.todayStr(), dayName: C.dayAr(), createdAt: Date.now() };
            state.warehouse.unshift(wh); renderAll(); toast(`تم إرسال الدفعة العاجلة (${bNo})`);
            await Promise.all([S.syncDoc('production', o), S.syncDoc('warehouse', wh)]);
        } else if (type === 'tamm') {
            if (!st.done) return toast('الطلب لم يكتمل 100% بعد!', 'err');
            if (!(await askConfirm(`إنهاء الطلب #${o.fileNo} ونقل الجزء الحالي للمستودع؟`))) return;
            const remAdd = Math.max(0, Number((S.ordDoors(o) - S.readyDoorsOrd(o)).toFixed(2)));
            if (remAdd > 0) { o.talbeesCounted = S.ordDoors(o); o.lastReadyAt = Date.now(); state.readyBonusDoors = C.sumArr([state.readyBonusDoors, remAdd]); }
            const rF = Math.max(0, Number(((Number(o.flatDoors) || 0) - (Number(o.sentFlat) || 0)).toFixed(2))), rU = Math.max(0, Number(((Number(o.uDoors) || 0) - (Number(o.sentU) || 0)).toFixed(2)));
            const rH = Math.max(0, Number((C.calcHaluq(st.tot) - (Number(o.remK) || 0)).toFixed(2))), rB = Math.max(0, Number((C.calcBarwaz(st.tot) - (Number(o.remL) || 0)).toFixed(2)));
            const follow = Boolean(o.hasPartialDispatch) || (Number(o.sentFlat) || 0) > 0 || (Number(o.sentU) || 0) > 0 || (Number(o.sentHaluq) || 0) > 0 || (Number(o.sentBarwaz) || 0) > 0;
            const wh = { id: `wh_${Date.now()}_final`, fileNo: o.fileNo, clientName: o.clientName, color: o.color, flatColors: o.flatColors || [], uColors: o.uColors || [], flatQty: rF, uQty: rU, haluq: rH, barwaz: rB, totalDoors: C.sumArr([rF, rU]), type: follow ? 'تم (الجزء المتبقي)' : 'تم (مكتمل)', dateStr: C.todayStr(), dayName: C.dayAr(), createdAt: Date.now() };
            state.warehouse.unshift(wh); state.production = state.production.filter(x => x.id !== oid);
            renderAll(); toast('تم إغلاق الطلب ونقله للمستودع');
            await Promise.all([S.syncDoc('warehouse', wh), S.syncMonthCfg(), S.removeDoc('production', oid)]);
        }
    };

    window.openNoteEditor = id => { openNoteBox = id; window.renderProduction(); };
    window.cancelNoteEditor = () => { openNoteBox = null; window.renderProduction(); };
    window.saveNoteEditor = async id => { const o = state.production.find(x => x.id === id); if (!o) return; o.notes = (document.getElementById(`note-inp-${id}`)?.value || '').trim(); openNoteBox = null; window.renderProduction(); toast('تم حفظ الملاحظة'); await S.syncDoc('production', o); };

    window.switchTab = tab => {
        const isAdm = Boolean(currentUser && (currentUser.isSuperAdmin === true || currentUser.isAdmin === true));
        const ok = { production: true, clients: isAdm || hasPerm('tab_clients'), report: isAdm || hasPerm('tab_report'), warehouse: isAdm || hasPerm('tab_warehouse'), users: isAdm };
        if (!ok[tab]) tab = 'production'; activeTab = tab;
        ['production', 'clients', 'report', 'warehouse', 'users'].forEach(t => {
            const s = document.getElementById(`sec-${t}`), b = document.querySelector(`[data-tab="${t}"]`);
            if (!ok[t]) { if (s) s.classList.add('hidden'); if (b) b.classList.add('hidden'); return; }
            if (s) s.classList.toggle('hidden', t !== tab);
            if (b) b.className = t === tab ? 'nav-tab px-3.5 py-2 rounded-xl font-extrabold text-xs sm:text-sm whitespace-nowrap flex items-center gap-2 bg-blue-700 text-white shadow' : 'nav-tab px-3.5 py-2 rounded-xl font-extrabold text-xs sm:text-sm whitespace-nowrap flex items-center gap-2 text-slate-300 hover:bg-white/10';
        });
        renderAll();
    };

    window.setLayout = (sec, mode) => {
        layouts[sec] = mode;
        document.querySelectorAll(`[data-layout^="${sec}:"]`).forEach(b => b.className = `layout-btn px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1 ${b.getAttribute('data-layout') === `${sec}:${mode}` ? 'bg-blue-700 text-white' : 'text-slate-600'}`);
        const map = { production: ['prod-cards-container', 'prod-table-wrap'], clients: ['clients-cards', 'clients-table-wrap'], report: ['report-cards-wrap', 'report-table-wrap'], warehouse: ['wh-cards', 'wh-table-wrap'] };
        if (map[sec]) { document.getElementById(map[sec][0]).classList.toggle('hidden', mode === 'table'); document.getElementById(map[sec][1]).classList.toggle('hidden', mode !== 'table'); }
    };

    window.pushClientToProduction = async cid => {
        const c = state.clients.find(x => x.id === cid); if (!c) return;
        if (state.production.some(o => String(o.fileNo).trim().toLowerCase() === String(c.fileNo).trim().toLowerCase())) { C.beep(); return toast(`ملف #${c.fileNo} موجود بالفعل في التصنيع!`, 'err'); }
        const fc = C.normRows(c.flatColors, c.flatDoors, c.color), uc = C.normRows(c.uColors, c.uDoors, c.color);
        const fd = C.sumArr(fc.map(r => r.qty)) || (Number(c.flatDoors) || 0), ud = C.sumArr(uc.map(r => r.qty)) || (Number(c.uDoors) || 0), tot = fd + ud, now = Date.now();
        const ord = {
            id: `ord_${c.fileNo}_${now}`, fileNo: c.fileNo, clientName: c.clientName,
            color: C.colText({ color: c.color, flatColors: fc, uColors: uc, flatDoors: fd, uDoors: ud }),
            flatDoors: fd, uDoors: ud, flatColors: fc, uColors: uc,
            remF: fd, remG: ud, remH: fd, remI: tot, remJ: tot,
            remK: C.calcHaluq(tot), remL: C.calcBarwaz(tot), remM: ud, remN: tot,
            uDoneCheck: 0, sentFlat: 0, sentU: 0, sentHaluq: 0, sentBarwaz: 0,
            hasPartialDispatch: false, dispatchBatchCount: 0, talbeesCounted: 0, lastReadyAt: 0,
            notes: '', createdAt: now, dateStr: C.todayStr()
        };
        state.production.unshift(ord); state.clients = state.clients.filter(x => x.id !== cid);
        window.switchTab('production'); toast(`تم إرسال ملف #${c.fileNo} للتصنيع`);
        await Promise.all([S.syncDoc('production', ord), S.removeDoc('clients', cid)]);
    };

    window.handleQuickFetch = async e => {
        e.preventDefault(); const fNo = document.getElementById('quick-file-input').value.trim(); if (!fNo) return;
        if (state.production.some(o => String(o.fileNo).trim().toLowerCase() === fNo.toLowerCase())) { C.beep(); return toast('الملف موجود بالفعل تحت التصنيع', 'warn'); }
        const c = state.clients.find(x => String(x.fileNo).trim().toLowerCase() === fNo.toLowerCase()); if (!c) return toast('رقم الملف غير مسجل في العملاء', 'err');
        document.getElementById('quick-file-input').value = ''; await window.pushClientToProduction(c.id);
    };

    function renderColorRows(type) {
        const rows = type === 'flat' ? modalFlat : modalU, box = document.getElementById(type === 'flat' ? 'flat-color-rows' : 'u-color-rows');
        const btn = document.getElementById(type === 'flat' ? 'btn-add-flat-color' : 'btn-add-u-color');
        if (!box) return;
        if (btn) { btn.disabled = rows.length >= C.MAX_COLORS; btn.classList.toggle('opacity-50', rows.length >= C.MAX_COLORS); }
        box.innerHTML = rows.map((r, i) => `
            <div class="grid grid-cols-12 gap-2 items-center bg-white p-2 rounded-xl border border-slate-200">
                <div class="col-span-6 sm:col-span-7"><label class="block text-xs font-extrabold text-slate-600 mb-0.5">لون ${type === 'flat' ? 'الفلات' : 'مولدينج U'} #${i + 1}</label><input type="text" value="${r.color || ''}" placeholder="مثال: 205" oninput="window.onColChange('${type}',${i},'color',this.value)" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm font-black"></div>
                <div class="col-span-4 sm:col-span-3"><label class="block text-xs font-extrabold text-slate-600 mb-0.5">العدد</label><input type="number" min="0" step="0.5" value="${r.qty || 0}" oninput="window.onColChange('${type}',${i},'qty',this.value)" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm font-black text-center"></div>
                <div class="col-span-2 flex justify-end pt-4">${rows.length > 1 ? `<button type="button" onclick="window.remCol('${type}',${i})" class="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center text-xs font-bold"><i class="fa-solid fa-trash"></i></button>` : '<span class="text-[10px] text-slate-400 font-bold">أساسي</span>'}</div>
            </div>`).join('');
        window.updModalTotals();
    }
    window.addColorRow = t => { const r = t === 'flat' ? modalFlat : modalU; if (r.length >= C.MAX_COLORS) return toast(`الحد الأقصى ${C.MAX_COLORS} ألوان`, 'warn'); r.push({ color: '', qty: 0 }); renderColorRows(t); };
    window.remCol = (t, i) => { const r = t === 'flat' ? modalFlat : modalU; if (r.length > 1) { r.splice(i, 1); renderColorRows(t); } };
    window.onColChange = (t, i, f, v) => { const r = t === 'flat' ? modalFlat : modalU; if (r[i]) { r[i][f] = f === 'qty' ? Math.max(0, Number(v) || 0) : v; window.updModalTotals(); } };
    window.updModalTotals = () => {
        if (document.getElementById('ord-flat')) document.getElementById('ord-flat').textContent = C.sumArr(modalFlat.map(r => r.qty));
        if (document.getElementById('ord-u')) document.getElementById('ord-u').textContent = C.sumArr(modalU.map(r => r.qty));
    };

    window.openOrderModal = (cid = null) => {
        document.getElementById('order-form').reset(); document.getElementById('edit-cli-id').value = ''; document.getElementById('edit-old-file-no').value = '';
        if (document.getElementById('duplicate-alarm-box')) document.getElementById('duplicate-alarm-box').classList.add('hidden');
        modalFlat = [{ color: '', qty: 0 }]; modalU = [{ color: '', qty: 0 }];
        const c = cid ? state.clients.find(x => x.id === cid) : null;
        document.getElementById('order-modal-title').textContent = c ? `تعديل العميل (ملف #${c.fileNo})` : 'إضافة طلب عميل جديد';
        document.getElementById('ord-submit-btn').textContent = c ? 'تحديث البيانات' : 'حفظ';
        if (c) { document.getElementById('edit-cli-id').value = c.id; document.getElementById('edit-old-file-no').value = c.fileNo; document.getElementById('ord-file').value = c.fileNo; document.getElementById('ord-client').value = c.clientName; modalFlat = C.normRows(c.flatColors, c.flatDoors, c.color); modalU = C.normRows(c.uColors, c.uDoors, c.color); }
        renderColorRows('flat'); renderColorRows('u'); document.getElementById('order-modal').classList.remove('hidden');
    };

    window.editClientByFileNo = fNo => {
        const c = state.clients.find(x => String(x.fileNo) === String(fNo)); if (c) return window.openOrderModal(c.id);
        const o = state.production.find(x => String(x.fileNo) === String(fNo)); if (!o) return;
        const nc = { id: `cli_${o.fileNo}_${Date.now()}`, fileNo: o.fileNo, clientName: o.clientName, color: o.color, flatDoors: o.flatDoors, uDoors: o.uDoors, flatColors: o.flatColors || [], uColors: o.uColors || [], createdAt: o.createdAt || Date.now(), dateStr: o.dateStr || C.fmtDate(o.createdAt) };
        state.clients.unshift(nc); S.saveLocal(); window.openOrderModal(nc.id);
    };

    window.deleteClient = async cid => {
        const c = state.clients.find(x => x.id === cid); if (!c || !(await askConfirm(`حذف العميل "${c.clientName}" (ملف #${c.fileNo})؟`))) return;
        const mo = state.production.filter(o => String(o.fileNo) === String(c.fileNo));
        state.clients = state.clients.filter(x => x.id !== cid); state.production = state.production.filter(o => String(o.fileNo) !== String(c.fileNo));
        renderAll(); toast(`تم حذف ملف #${c.fileNo}`);
        await Promise.all([S.removeDoc('clients', cid), ...mo.map(m => S.removeDoc('production', m.id))]);
    };
    window.deleteClientByFileNo = async fNo => {
        const c = state.clients.find(x => String(x.fileNo) === String(fNo)); if (c) return window.deleteClient(c.id);
        const o = state.production.find(x => String(x.fileNo) === String(fNo)); if (!o || !(await askConfirm(`حذف ملف #${o.fileNo} من التصنيع؟`))) return;
        state.production = state.production.filter(x => String(x.fileNo) !== String(fNo)); renderAll(); toast(`تم حذف ملف #${fNo}`); await S.removeDoc('production', o.id);
    };

    window.closeOrderModal = () => document.getElementById('order-modal').classList.add('hidden');
    window.openPwdModal = () => document.getElementById('pwd-modal').classList.remove('hidden');
    window.closePwdModal = () => document.getElementById('pwd-modal').classList.add('hidden');

    window.liveCheckDuplicateOrder = () => {
        const eid = document.getElementById('edit-cli-id').value, of = document.getElementById('edit-old-file-no').value;
        const fn = document.getElementById('ord-file').value.trim(), cn = document.getElementById('ord-client').value.trim();
        const box = document.getElementById('duplicate-alarm-box'), txt = document.getElementById('duplicate-alarm-text'); if (!box || !txt) return;
        const ign = new Set(), ex = eid ? state.clients.find(x => x.id === eid) : null;
        if (ex && ex.fileNo) ign.add(String(ex.fileNo).trim().toLowerCase()); if (of) ign.add(String(of).trim().toLowerCase());
        const { df, dn } = S.findDup(fn, cn, ign);
        if (df.length || dn.length) {
            const m = []; if (df.length) m.push(`الملف (${fn}) مكرر: ${df.join(' ، ')}`); if (dn.length) m.push(`العميل (${cn}) مكرر: ${dn.join(' ، ')}`);
            txt.innerHTML = `<div>تنبيه: يمنع حفظ بيانات مكررة!</div><div class="text-xs font-bold mt-0.5">${m.join(' | ')}</div>`; box.classList.remove('hidden');
        } else box.classList.add('hidden');
    };

    window.handleOrderSubmit = async e => {
        e.preventDefault();
        const eid = document.getElementById('edit-cli-id').value, of = document.getElementById('edit-old-file-no').value;
        const fn = document.getElementById('ord-file').value.trim(), cn = document.getElementById('ord-client').value.trim();
        const ign = new Set(), ex = eid ? state.clients.find(x => x.id === eid) : null;
        if (ex && ex.fileNo) ign.add(String(ex.fileNo).trim().toLowerCase()); if (of) ign.add(String(of).trim().toLowerCase());
        const { df, dn } = S.findDup(fn, cn, ign);
        if (df.length || dn.length) { C.beep(); window.liveCheckDuplicateOrder(); return toast('خطأ: رقم الملف أو اسم العميل مسجل مسبقاً!', 'err'); }

        const cf = modalFlat.slice(0, C.MAX_COLORS).map(r => ({ color: String(r.color || '').trim(), qty: Math.max(0, Number(r.qty) || 0) })).filter(r => r.qty > 0 || r.color);
        const cu = modalU.slice(0, C.MAX_COLORS).map(r => ({ color: String(r.color || '').trim(), qty: Math.max(0, Number(r.qty) || 0) })).filter(r => r.qty > 0 || r.color);
        const fd = C.sumArr(cf.map(r => r.qty)), ud = C.sumArr(cu.map(r => r.qty)), tot = fd + ud;
        const col = C.colText({ color: (cf[0] && cf[0].color) || (cu[0] && cu[0].color) || '-', flatColors: cf, uColors: cu, flatDoors: fd, uDoors: ud });

        if (eid) {
            const ts = (ex && ex.createdAt) || Date.now();
            const uc = { id: eid, fileNo: fn, clientName: cn, color: col, flatDoors: fd, uDoors: ud, flatColors: cf, uColors: cu, createdAt: ts, dateStr: (ex && ex.dateStr) || C.fmtDate(ts) };
            state.clients = state.clients.filter(x => x.id !== eid && String(x.fileNo) !== String(fn)); state.clients.unshift(uc);
            const tasks = [S.syncDoc('clients', uc)], ord = state.production.find(o => String(o.fileNo) === String(of) || String(o.fileNo) === String(fn));
            if (ord) {
                Object.assign(ord, { fileNo: fn, clientName: cn, color: col, flatDoors: fd, uDoors: ud, flatColors: cf, uColors: cu, remF: fd, remG: ud, remH: fd, remI: tot, remJ: tot, remK: C.calcHaluq(tot), remL: C.calcBarwaz(tot), remM: ud, remN: tot, uDoneCheck: 0, talbeesCounted: 0 });
                tasks.push(S.syncDoc('production', ord));
            }
            e.target.reset(); window.closeOrderModal(); renderAll(); toast(`تم تحديث ملف #${fn}`); await Promise.all(tasks); return;
        }
        const now = Date.now(), cli = { id: `cli_${fn}_${now}`, fileNo: fn, clientName: cn, color: col, flatDoors: fd, uDoors: ud, flatColors: cf, uColors: cu, createdAt: now, dateStr: C.todayStr() };
        state.clients.unshift(cli); e.target.reset(); window.closeOrderModal(); renderAll(); toast('تم حفظ الطلب في العملاء'); await S.syncDoc('clients', cli);
    };

    window.toggleAllPerms = chk => document.querySelectorAll('.perm-chk').forEach(c => { c.checked = chk; });
    window.editUser = uid => {
        const u = S.getUsers().find(x => String(x.id) === String(uid)); if (!u) return;
        document.getElementById('edit-usr-id').value = u.id; document.getElementById('usr-name').value = u.name; document.getElementById('usr-username').value = u.username; document.getElementById('usr-password').value = u.password;
        document.getElementById('usr-form-title').textContent = `تعديل: ${u.name}`; document.getElementById('btn-cancel-usr').classList.remove('hidden');
        document.querySelectorAll('.perm-chk').forEach(c => { c.checked = Boolean(u.isSuperAdmin) || (u.permissions || []).includes(c.value); });
    };
    window.deleteUser = async uid => {
        const t = S.getUsers().find(x => String(x.id) === String(uid)); if (!t) return;
        if (t.isSuperAdmin || String(t.username).toLowerCase() === 'aj') return toast('لا يمكن حذف حساب المدير العام AJ', 'warn');
        if (await askConfirm(`حذف المستخدم "${t.name}"؟`)) { state.users = S.getUsers().filter(x => String(x.id) !== String(uid)); S.saveLocal(); renderUsers(); toast(`تم حذف ${t.name}`); await S.removeDoc('users', uid); }
    };
    window.resetUserForm = () => { document.getElementById('usr-form').reset(); document.getElementById('edit-usr-id').value = ''; document.getElementById('usr-form-title').textContent = 'إضافة عمل / مستخدم'; document.getElementById('btn-cancel-usr').classList.add('hidden'); window.toggleAllPerms(false); };
    window.handleUserSubmit = async e => {
        e.preventDefault(); if (!currentUser || !currentUser.isSuperAdmin) return;
        const eid = document.getElementById('edit-usr-id').value.trim(), name = document.getElementById('usr-name').value.trim(), un = document.getElementById('usr-username').value.trim(), pw = document.getElementById('usr-password').value.trim();
        const perms = [...new Set(['tab_production', ...Array.from(document.querySelectorAll('.perm-chk:checked')).map(c => c.value).filter(k => k !== 'tab_users')])];
        state.users = S.getUsers(); state.usersInitialized = true;
        if (state.users.some(x => String(x.username || '').trim().toLowerCase() === un.toLowerCase() && String(x.id) !== eid)) { C.beep(); return toast('اسم الدخول مستخدم بالفعل!', 'err'); }
        if (state.users.some(x => C.normAr(x.name) === C.normAr(name) && String(x.id) !== eid)) { C.beep(); return toast('اسم الموظف مسجل مسبقاً!', 'err'); }
        let target;
        if (eid) {
            const idx = state.users.findIndex(x => String(x.id) === eid), base = idx >= 0 ? state.users[idx] : { id: eid, isSuperAdmin: false };
            target = { ...base, id: eid, name, username: un, password: pw, permissions: base.isSuperAdmin ? [...C.ALL_PERMS] : perms };
            if (idx >= 0) state.users[idx] = target; else state.users.push(target);
        } else { target = { id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, name, username: un, password: pw, isSuperAdmin: false, permissions: perms }; state.users.push(target); }
        state.users = S.syncUsers(state.users); window.resetUserForm(); renderUsers(); toast('تم حفظ المستخدم'); await S.syncDoc('users', target);
    };
    window.handleSelfPwdSubmit = async e => {
        e.preventDefault(); if (!currentUser) return;
        if (document.getElementById('old-pwd').value !== currentUser.password) return toast('كلمة المرور الحالية غير صحيحة', 'err');
        currentUser.password = document.getElementById('new-pwd').value.trim(); state.users = S.getUsers();
        const idx = state.users.findIndex(x => String(x.id) === String(currentUser.id));
        if (idx >= 0) state.users[idx] = currentUser; else state.users.push(currentUser);
        state.users = S.syncUsers(state.users); e.target.reset(); window.closePwdModal(); toast('تم تحديث كلمة المرور'); await S.syncDoc('users', currentUser);
    };
    window.exportCSV = () => {
        const rows = [['م', 'رقم الملف', 'اسم العميل', 'اللون', 'منشار فلات', 'منشار U', 'شريط', 'صنفرة', 'تلبيس', 'حلق', 'برواز', 'مولدينج U', 'تشييك', 'التاريخ', 'اليوم']];
        S.todayRep(state.report).forEach((r, i) => rows.push([i + 1, r.fileNo, r.clientName, C.colText(r), r.cutFlat || 0, r.cutU || 0, r.doneSharit || 0, r.doneSanfara || 0, r.doneTalbees || 0, r.doneHaluq || 0, r.doneBarwaz || 0, r.doneU || 0, r.doneCheck || 0, r.dateStr, r.dayName]));
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\uFEFF' + rows.map(r => r.join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' }));
        a.download = `AJ_Production_Report_${C.todayStr().replace(/\//g, '-')}.csv`; a.click();
    };
    window.printReport = () => { const prev = document.title; document.title = ' '; window.setLayout('report', 'table'); setTimeout(() => { window.print(); setTimeout(() => { document.title = prev; }, 300); }, 100); };
    window.resetReportRecords = async () => {
        if (!currentUser || !currentUser.isSuperAdmin) return;
        const old = [...state.report]; if (!old.length) return toast('تقرير الإنتاج فارغ', 'warn');
        if (!(await askConfirm('تصفير جميع سجلات تقرير الإنتاج اليومي؟'))) return;
        state.report = []; S.saveLocal(); renderAll(); toast('تم تصفير التقرير');
        await Promise.all(old.filter(r => r.id).map(r => S.removeDoc('report', r.id)));
    };
    window.settingsDeleteProduction = async oid => {
        if (!currentUser || !currentUser.isSuperAdmin) return;
        const o = state.production.find(x => x.id === oid); if (!o || !(await askConfirm(`حذف ملف #${o.fileNo} من التصنيع؟`))) return;
        state.production = state.production.filter(x => x.id !== oid); renderAll(); toast(`تم حذف ملف #${o.fileNo}`); await S.removeDoc('production', oid);
    };
    window.settingsDeleteWarehouse = async wid => {
        if (!currentUser || !currentUser.isSuperAdmin) return;
        const w = state.warehouse.find(x => x.id === wid); if (!w || !(await askConfirm(`حذف دفعة المستودع لملف #${w.fileNo}؟`))) return;
        state.warehouse = state.warehouse.filter(x => x.id !== wid); renderAll(); toast(`تم حذف دفعة #${w.fileNo}`); await S.removeDoc('warehouse', wid);
    };

    function stepperHtml(oid, f, rem) {
        const cap = Math.max(0, Number(rem) || 0), k = `${oid}:${f}`;
        const cur = Math.max(0, Math.min(cap, isNaN(Number(pendingStep[k] || 0)) ? 0 : Number(pendingStep[k] || 0)));
        pendingStep[k] = cur; const id = stepId(oid, f);
        return `<div class="mt-2 pt-2 border-t-2 border-amber-300 space-y-2" onclick="event.stopPropagation()">
            <div class="flex justify-between text-xs font-black text-slate-700"><span>الكمية المنجزة (من ${cap}):</span><span class="text-blue-700">← ${C.STAGES[f].next}</span></div>
            <div class="flex items-center gap-2">
                <button type="button" onclick="window.stepStage('${oid}','${f}',-1,${cap})" class="w-11 h-11 rounded-2xl bg-red-600 text-white font-black text-xl shadow">−</button>
                <input id="${id}" type="number" min="0" max="${cap}" step="0.5" value="${cur}" oninput="window.syncInputStage('${oid}','${f}',this.value,${cap})" class="flex-1 h-11 rounded-2xl border-2 border-blue-600 bg-white text-center text-lg font-black text-slate-900 outline-none">
                <button type="button" onclick="window.stepStage('${oid}','${f}',1,${cap})" class="w-11 h-11 rounded-2xl bg-slate-900 text-white font-black text-xl shadow">+</button>
            </div>
            <div class="grid grid-cols-2 gap-1.5">
                <button type="button" onclick="window.stepStage('${oid}','${f}',5,${cap})" class="h-9 rounded-xl bg-white border-2 border-slate-300 text-xs font-black text-slate-800">+5</button>
                <button type="button" onclick="window.setPresetStage('${oid}','${f}',${cap},${cap})" class="h-9 rounded-xl bg-emerald-100 text-emerald-950 border-2 border-emerald-400 text-xs font-black">الكل (${cap})</button>
            </div>
            <button type="button" onclick="window.commitStage('${oid}','${f}')" class="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-2 shadow"><i class="fa-solid fa-check"></i><span>موافق / OK</span></button>
        </div>`;
    }

    function stageTile(o, f) {
        const val = Number(o[f]) || 0, init = S.stageInit(o, f), done = S.stageDone(o, f, val);
        const cls = done ? 'bg-emerald-100 border-emerald-400 text-emerald-900' : 'bg-amber-50 border-amber-300 text-slate-900';
        const open = openStageBox === `${o.id}:${f}` && val > 0;
        return `<div class="rounded-xl border-2 p-2.5 ${cls}">
            <div class="flex justify-between gap-1 ${done ? '' : 'cursor-pointer'}" ${done ? '' : `onclick="window.toggleAdminStage('${o.id}','${f}')"`}><span class="text-xs sm:text-sm font-extrabold">${C.STAGES[f].title} ${done ? '✓' : ''}</span><span class="text-base font-black">${val}${init > 0 && !done ? ` <span class="text-[11px] text-slate-500">/ ${init}</span>` : ''}</span></div>
            ${open ? stepperHtml(o.id, f, val) : ''}
        </div>`;
    }

    function renderReadyList(readyOrders) {
        const dEl = document.getElementById('strip-ready-doors'), oEl = document.getElementById('strip-ready-orders'), lEl = document.getElementById('prod-ready-list');
        if (!dEl || !oEl || !lEl) return;
        dEl.textContent = S.readyTotal(); oEl.textContent = readyOrders.length;
        const canN = Boolean(currentUser && (currentUser.isSuperAdmin || hasPerm('notes_actions')));
        lEl.innerHTML = readyOrders.map(o => {
            const cF = Math.max(0, Number(((Number(o.flatDoors) || 0) - (Number(o.sentFlat) || 0)).toFixed(2))), cU = Math.max(0, Number(((Number(o.uDoors) || 0) - (Number(o.sentU) || 0)).toFixed(2)));
            return `<div class="rounded-2xl border-2 border-emerald-400 bg-white p-3.5 shadow-sm space-y-2">
                <div class="flex justify-between"><span class="px-2.5 py-0.5 rounded-full bg-emerald-700 text-white text-xs font-black">#${o.fileNo}</span><span class="text-[11px] font-bold text-slate-500">${o.dateStr || C.fmtDate(o.createdAt)}</span></div>
                <div class="text-sm font-black text-emerald-950">${o.clientName}</div>
                <div class="text-xs font-extrabold text-emerald-900">اللون: ${C.colText(o)} | الحالي: ${cF + cU} باب (فلات: ${cF}، U: ${cU})</div>
                ${canN ? `<button type="button" onclick="window.handleDispatch('${o.id}','tamm')" class="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow">تم (نقل للمستودع)</button>` : ''}
            </div>`;
        }).join('') || '<div class="bg-white rounded-2xl border border-dashed border-emerald-300 text-center text-xs font-bold text-slate-500 py-6">لا توجد طلبات مكتملة 100%</div>';
    }

    window.renderProduction = () => {
        const q = (document.getElementById('prod-search').value || '').trim().toLowerCase(), flt = document.getElementById('prod-filter').value, sort = document.getElementById('prod-sort')?.value || 'newest';
        const list = state.production.filter(o => {
            if (q && !String(o.fileNo).toLowerCase().includes(q) && !String(o.clientName).toLowerCase().includes(q) && !C.colText(o).toLowerCase().includes(q)) return false;
            const st = S.calcStats(o);
            return (flt !== 'active' || !st.done) && (flt !== 'ready' || st.done) && (flt !== 'delayed' || st.isDelayed);
        }).sort((a, b) => sort === 'oldest' ? (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0) : sort === 'file' ? String(a.fileNo).localeCompare(String(b.fileNo), undefined, { numeric: true }) : (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));

        const active = list.filter(o => !S.calcStats(o).done), ready = list.filter(o => S.calcStats(o).done);
        if (document.getElementById('badge-active-count')) document.getElementById('badge-active-count').textContent = active.length;
        const isAdm = Boolean(currentUser && currentUser.isSuperAdmin), canN = isAdm || hasPerm('notes_actions'), canE = isAdm || canOrders();

        document.getElementById('prod-cards').innerHTML = active.map(o => {
            const st = S.calcStats(o), tiles = C.STAGE_KEYS.filter(k => isAdm || hasPerm(k)).map(f => stageTile(o, f)).join('');
            return `<div class="bg-white rounded-2xl p-4 border-2 ${st.isDelayed ? 'card-delay-blink border-red-500 bg-red-50/30' : 'border-slate-200'} shadow-sm space-y-3">
                <div class="flex items-start justify-between gap-2">
                    <div class="space-y-1">
                        <div class="flex flex-wrap items-center gap-1.5">
                            <span class="text-xs font-black px-2.5 py-1 rounded-full bg-slate-900 text-amber-300">#${o.fileNo}</span>
                            <span class="px-2 py-1 rounded-xl bg-emerald-500 text-white text-xs font-black">جاهز: ${S.readyDoorsOrd(o)} / ${S.ordDoors(o)}</span>
                            <span class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold">${o.dateStr || C.fmtDate(o.createdAt)}</span>
                            ${st.isDelayed ? `<span class="px-2 py-0.5 rounded-xl bg-red-600 text-white text-xs font-black">متأخر (${st.daysOld} أيام)</span>` : ''}
                        </div>
                        <div class="text-xs sm:text-sm font-black text-amber-950 bg-amber-50 border border-amber-300 px-2.5 py-1 rounded-xl inline-block">اللون: ${C.colText(o)}</div>
                        <h3 class="text-base font-black text-slate-900">${o.clientName}</h3>
                        <p class="text-xs font-extrabold text-slate-600">فلات: ${o.flatDoors || 0} | U: ${o.uDoors || 0} | حلق: ${C.calcHaluq(st.tot)} | برواز: ${C.calcBarwaz(st.tot)}</p>
                    </div>
                    <div class="text-left"><span class="text-lg font-black text-blue-700">${st.pct}%</span>${canE ? `<div class="flex gap-1.5 mt-1"><button type="button" onclick="window.editClientByFileNo('${o.fileNo}')" class="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs font-bold">تعديل</button><button type="button" onclick="window.deleteClientByFileNo('${o.fileNo}')" class="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 text-xs font-bold">حذف</button></div>` : ''}</div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${tiles}${canN ? `<button type="button" onclick="window.completeAllOrderStages('${o.id}')" class="rounded-xl border-2 ${st.done ? 'bg-emerald-600 border-emerald-700' : 'bg-blue-700 hover:bg-blue-800 border-blue-800'} text-white p-2.5 flex items-center justify-center gap-1.5 font-black text-xs sm:text-sm shadow-sm"><i class="fa-solid fa-check-double"></i><span>${st.done ? 'مكتمل 100%' : 'تجهيز الكل (100%)'}</span></button>` : ''}</div>
                ${openNoteBox === o.id ? `<div class="mt-2 flex gap-1.5"><input id="note-inp-${o.id}" type="text" value="${o.notes || ''}" class="flex-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold"><button type="button" onclick="window.saveNoteEditor('${o.id}')" class="px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-bold">حفظ</button><button type="button" onclick="window.cancelNoteEditor()" class="px-2.5 py-1.5 rounded-lg bg-slate-200 text-xs font-bold">إلغاء</button></div>` : `<div class="mt-2 text-xs text-slate-600 flex items-center justify-between bg-slate-50 px-2.5 py-1.5 rounded-xl"><span>ملاحظة: <strong>${o.notes || 'لا توجد'}</strong></span>${canN ? `<button type="button" onclick="window.openNoteEditor('${o.id}')" class="text-blue-700 font-bold">تعديل</button>` : ''}</div>`}
                ${canN ? `<div class="mt-2.5 flex gap-2"><button type="button" onclick="window.handleDispatch('${o.id}','ajil')" class="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs">عاجل</button><button type="button" onclick="window.handleDispatch('${o.id}','tamm')" class="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs">تم</button></div>` : ''}
            </div>`;
        }).join('') || '<div class="col-span-full bg-white rounded-2xl p-8 text-center text-slate-500 font-bold">لا توجد طلبات قيد التنفيذ</div>';

        document.getElementById('prod-tbody').innerHTML = list.map(o => {
            const st = S.calcStats(o);
            return `<tr class="${st.isDelayed ? 'bg-red-50' : 'hover:bg-slate-50'}">
                <td class="py-2.5 px-2.5 font-black">#${o.fileNo}</td><td class="py-2.5 px-3 text-right font-extrabold">${o.clientName}</td><td class="py-2.5 px-2 font-black text-amber-950">${C.colText(o)}</td>
                <td class="py-2.5 px-2">${o.flatDoors || 0}</td><td class="py-2.5 px-2">${o.uDoors || 0}</td>
                ${C.STAGE_KEYS.map(k => { const v = Number(o[k]) || 0, canC = v > 0 && (isAdm || hasPerm(k)), doneC = S.stageDone(o, k, v); return `<td ${canC ? `onclick="window.openTableStageEditor('${o.id}','${k}')"` : ''} class="py-2.5 px-2 font-black ${doneC ? 'bg-emerald-50 text-emerald-700' : (canC ? 'text-blue-800 bg-amber-50/70 hover:bg-amber-200 cursor-pointer underline decoration-dotted' : 'text-slate-900')}">${v}${doneC ? ' ✓' : ''}</td>`; }).join('')}
                <td class="py-2.5 px-2 font-black text-blue-700">${st.pct}%</td>
                <td class="py-2.5 px-2"><span class="px-2 py-0.5 rounded-full text-xs font-extrabold ${st.done ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${st.done ? 'جاهز' : 'قيد التنفيذ'}</span></td>
                <td class="py-2.5 px-3 whitespace-nowrap"><button type="button" onclick="window.completeAllOrderStages('${o.id}')" class="px-2 py-1 rounded bg-blue-700 text-white text-xs font-bold">100%</button><button type="button" onclick="window.handleDispatch('${o.id}','ajil')" class="px-2 py-1 rounded bg-amber-500 text-white text-xs font-bold">عاجل</button><button type="button" onclick="window.handleDispatch('${o.id}','tamm')" class="px-2 py-1 rounded bg-emerald-600 text-white text-xs font-bold">تم</button></td>
                <td class="py-2.5 px-3 text-xs">${o.notes || '-'}</td>
                <td class="py-2.5 px-3 whitespace-nowrap"><button type="button" onclick="window.editClientByFileNo('${o.fileNo}')" class="px-2 py-1 rounded bg-blue-100 text-blue-800 text-xs font-bold">تعديل</button><button type="button" onclick="window.deleteClientByFileNo('${o.fileNo}')" class="px-2 py-1 rounded bg-red-100 text-red-800 text-xs font-bold">حذف</button></td>
            </tr>`;
        }).join('');
        renderReadyList(ready);
    };

    window.renderClients = () => {
        const q = (document.getElementById('clients-search')?.value || '').trim().toLowerCase(), s = document.getElementById('clients-sort')?.value || 'newest';
        const list = state.clients.filter(c => !q || String(c.fileNo || '').toLowerCase().includes(q) || String(c.clientName || '').toLowerCase().includes(q) || C.colText(c).toLowerCase().includes(q))
            .sort((a, b) => s === 'oldest' ? (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0) : s === 'file' ? String(a.fileNo).localeCompare(String(b.fileNo), undefined, { numeric: true }) : s === 'name' ? String(a.clientName).localeCompare(String(b.clientName), 'ar') : (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
        document.getElementById('clients-cards').innerHTML = list.map(c => { const tot = (Number(c.flatDoors) || 0) + (Number(c.uDoors) || 0); return `<div class="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2"><div class="flex justify-between gap-2"><span class="px-2.5 py-0.5 rounded-full bg-slate-900 text-amber-300 text-xs font-black">#${c.fileNo}</span><span class="text-[11px] font-bold text-slate-500">${c.dateStr || C.fmtDate(c.createdAt)}</span><span class="text-xs font-black text-slate-600">الإجمالي: ${tot} باب</span></div><div class="text-xs font-black text-amber-950">اللون: ${C.colText(c)}</div><h3 class="text-base font-black text-slate-900">${c.clientName}</h3><p class="text-xs font-bold text-slate-600">فلات: ${c.flatDoors || 0} | U: ${c.uDoors || 0} | حلق: ${C.calcHaluq(tot)} | برواز: ${C.calcBarwaz(tot)}</p><div class="flex gap-2 pt-1"><button type="button" onclick="window.pushClientToProduction('${c.id}')" class="flex-1 py-2 rounded-xl bg-blue-700 text-white text-xs font-extrabold">إرسال للتصنيع</button><button type="button" onclick="window.openOrderModal('${c.id}')" class="px-3 py-2 rounded-xl bg-white border text-xs font-bold">تعديل</button><button type="button" onclick="window.deleteClient('${c.id}')" class="px-3 py-2 rounded-xl bg-red-50 text-red-700 text-xs font-bold">حذف</button></div></div>`; }).join('') || '<div class="col-span-full text-center text-slate-500 py-6 font-bold">لا يوجد عملاء</div>';
        document.getElementById('clients-tbody').innerHTML = list.map(c => { const tot = (Number(c.flatDoors) || 0) + (Number(c.uDoors) || 0); return `<tr><td class="py-2.5 px-3 font-black">#${c.fileNo}</td><td class="py-2.5 px-4 text-right font-extrabold">${c.clientName}</td><td class="py-2.5 px-3 font-black text-amber-950">${C.colText(c)}</td><td class="py-2.5 px-3">${c.flatDoors || 0}</td><td class="py-2.5 px-3">${c.uDoors || 0}</td><td class="py-2.5 px-3 font-black">${tot}</td><td class="py-2.5 px-3 text-slate-500">${c.dateStr || C.fmtDate(c.createdAt)}</td><td class="py-2.5 px-4 whitespace-nowrap"><button type="button" onclick="window.pushClientToProduction('${c.id}')" class="px-2.5 py-1 rounded bg-blue-700 text-white text-xs font-bold">تصنيع</button><button type="button" onclick="window.openOrderModal('${c.id}')" class="px-2.5 py-1 rounded bg-slate-200 text-xs font-bold">تعديل</button><button type="button" onclick="window.deleteClient('${c.id}')" class="px-2.5 py-1 rounded bg-red-100 text-red-700 text-xs font-bold">حذف</button></td></tr>`; }).join('');
    };

    function renderReport() {
        const cur = C.todayStr(); S.setLastDate(cur);
        document.getElementById('report-subtitle').textContent = `تاريخ اليوم: ${cur} (${C.dayAr()})`;
        const clean = S.todayRep(state.report), fields = ['cutFlat', 'cutU', 'doneSharit', 'doneSanfara', 'doneTalbees', 'doneHaluq', 'doneBarwaz', 'doneU', 'doneCheck'], labels = ['منشار فلات', 'منشار U', 'شريط', 'صنفرة', 'تلبيس', 'حلق', 'برواز', 'مولدينج U', 'تشييك'];
        const sum = Object.fromEntries(fields.map(f => [f, C.sumArr(clean.map(r => r[f]))]));
        document.getElementById('report-summary-card').innerHTML = `<div class="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2 bg-slate-50 p-3 rounded-2xl border text-center text-xs">${fields.map((f, i) => `<div><div class="text-slate-500 font-bold">${labels[i]}</div><div class="text-base font-black">${sum[f]}</div></div>`).join('')}</div>`;
        document.getElementById('report-cards').innerHTML = clean.map(r => `<div class="bg-white rounded-2xl p-4 border border-slate-200 space-y-2 text-xs"><div class="flex justify-between font-black"><span>#${r.fileNo} - ${r.clientName}</span><span class="text-slate-500">${r.dateStr}</span></div><div class="text-xs font-black text-amber-950 bg-amber-50 px-2.5 py-1 rounded-lg">اللون: ${C.colText(r)}</div><div class="grid grid-cols-3 gap-1.5 bg-slate-50 p-2 rounded-xl font-bold">${fields.map((f, i) => `<div>${labels[i]}: ${r[f] || 0}</div>`).join('')}</div></div>`).join('') || '<div class="col-span-full text-center text-slate-500 py-6 font-bold">لا توجد بيانات اليوم</div>';
        document.getElementById('report-tbody').innerHTML = clean.map((r, i) => `<tr><td class="py-2 px-2">${i + 1}</td><td class="py-2 px-2.5 font-black">#${r.fileNo}</td><td class="py-2 px-3 text-right font-extrabold">${r.clientName}</td><td class="py-2 px-2 font-black text-amber-950 print-hide-col">${C.colText(r)}</td>${fields.map(f => `<td class="py-2 px-2">${r[f] || 0}</td>`).join('')}<td class="py-2 px-2.5 print-hide-col">${r.dateStr}</td><td class="py-2 px-2.5 print-hide-col">${r.dayName}</td></tr>`).join('');
        document.getElementById('report-tfoot').innerHTML = `<tr><td colspan="3" class="py-2.5 px-3 text-right">الإجمالي</td><td class="print-hide-col"></td>${fields.map(f => `<td>${sum[f]}</td>`).join('')}<td class="print-hide-col"></td><td class="print-hide-col"></td></tr>`;
    }

    function renderWarehouse() {
        const list = [...state.warehouse].sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
        document.getElementById('wh-cards').innerHTML = list.map(w => `<div class="bg-white rounded-2xl p-4 border border-slate-200 space-y-2 text-xs"><div class="flex justify-between"><span class="font-black text-sm">#${w.fileNo} - ${w.clientName}</span><span class="px-2.5 py-0.5 rounded-full font-extrabold ${String(w.type).includes('عاجل') ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}">${w.type}</span></div><p class="font-bold text-slate-600">اللون: <strong class="text-amber-950 font-black">${C.colText(w)}</strong> | فلات: ${w.flatQty || 0} | U: ${w.uQty || 0} | حلق: ${w.haluq || 0} | برواز: ${w.barwaz || 0}</p><p class="text-slate-400 font-bold">${w.dateStr} - ${w.dayName}</p></div>`).join('') || '<div class="col-span-full text-center text-slate-500 py-6 font-bold">المستودع فارغ</div>';
        document.getElementById('wh-tbody').innerHTML = list.map((w, i) => `<tr><td class="py-2 px-2">${i + 1}</td><td class="py-2 px-3 font-black">#${w.fileNo}</td><td class="py-2 px-4 text-right font-extrabold">${w.clientName}</td><td class="py-2 px-2 font-black text-amber-950">${C.colText(w)}</td><td class="py-2 px-3">${w.flatQty || 0}</td><td class="py-2 px-3">${w.uQty || 0}</td><td class="py-2 px-3">${w.haluq || 0}</td><td class="py-2 px-3">${w.barwaz || 0}</td><td class="py-2 px-3 font-black">${S.whDoors(w)}</td><td class="py-2 px-3">${w.type}</td><td class="py-2 px-3">${w.dateStr}</td><td class="py-2 px-3">${w.dayName}</td></tr>`).join('');
    }

    window.renderUsers = () => {
        if (document.getElementById('usr-monthly-val')) document.getElementById('usr-monthly-val').textContent = S.readyTotal();
        if (document.getElementById('usr-report-count')) document.getElementById('usr-report-count').textContent = S.todayRep(state.report).length;
        if (document.getElementById('cfg-prod-count')) document.getElementById('cfg-prod-count').textContent = state.production.length;
        if (document.getElementById('cfg-wh-count')) document.getElementById('cfg-wh-count').textContent = state.warehouse.length;
        if (document.getElementById('cfg-prod-list')) document.getElementById('cfg-prod-list').innerHTML = state.production.map(o => `<div class="flex items-center justify-between gap-2 bg-white p-2.5 rounded-xl border text-xs"><div><span class="font-black">#${o.fileNo} - ${o.clientName}</span><span class="text-slate-600 font-extrabold mr-1">(${S.ordDoors(o)} باب)</span></div><button type="button" onclick="window.settingsDeleteProduction('${o.id}')" class="px-3 py-1.5 rounded-lg bg-red-600 text-white font-extrabold">حذف</button></div>`).join('') || '<div class="text-center text-slate-400 py-4 text-xs font-bold">لا توجد عناصر</div>';
        if (document.getElementById('cfg-wh-list')) document.getElementById('cfg-wh-list').innerHTML = state.warehouse.map(w => `<div class="flex items-center justify-between gap-2 bg-white p-2.5 rounded-xl border text-xs"><div><span class="font-black">#${w.fileNo} - ${w.clientName}</span><span class="text-slate-500 font-bold mr-1">(${S.whDoors(w)} باب)</span></div><button type="button" onclick="window.settingsDeleteWarehouse('${w.id}')" class="px-3 py-1.5 rounded-lg bg-red-600 text-white font-extrabold">حذف</button></div>`).join('') || '<div class="text-center text-slate-400 py-4 text-xs font-bold">المستودع فارغ</div>';
        const box = document.getElementById('usr-perms-box');
        if (box && !box.dataset.built) {
            box.dataset.built = '1';
            box.innerHTML = C.PERM_GROUPS.map(g => `<div class="space-y-1.5"><div class="text-[11px] font-black text-blue-900">${g.title}</div><div class="grid grid-cols-2 gap-1.5">${g.items.map(it => `<label class="flex items-center gap-1.5 bg-white p-2 rounded-xl border text-xs font-bold cursor-pointer"><input type="checkbox" value="${it.key}" class="perm-chk w-4 h-4"><span>${it.label}</span></label>`).join('')}</div></div>`).join('');
        }
        const q = (document.getElementById('usr-search')?.value || '').trim().toLowerCase();
        document.getElementById('usr-tbody').innerHTML = S.getUsers().filter(u => !q || String(u.name || '').toLowerCase().includes(q) || String(u.username || '').toLowerCase().includes(q) || workList(u).some(w => w.toLowerCase().includes(q))).map(u => {
            const prot = u.isSuperAdmin || String(u.username).toLowerCase() === 'aj';
            return `<tr class="hover:bg-slate-50"><td class="py-2.5 px-3 text-right"><div class="font-black text-sm">${u.name}</div><div class="text-[11px] text-slate-500 font-bold">يوزر: <span class="font-mono" dir="ltr">${u.username}</span></div></td><td class="py-2.5 px-2 font-mono text-xs" dir="ltr">${u.username}</td><td class="py-2.5 px-2 font-mono text-xs" dir="ltr">${u.password}</td><td class="py-2.5 px-3 text-right">${workHtml(u)}</td><td class="py-2.5 px-3 whitespace-nowrap"><button type="button" onclick="window.editUser('${u.id}')" class="px-2.5 py-1 rounded bg-blue-100 text-blue-800 text-xs font-bold">تعديل</button>${!prot ? `<button type="button" onclick="window.deleteUser('${u.id}')" class="px-2.5 py-1 rounded bg-red-100 text-red-800 text-xs font-bold">حذف</button>` : ''}</td></tr>`;
        }).join('') || '<tr><td colspan="5" class="py-6 text-slate-500 font-bold">لا يوجد مستخدمون</td></tr>';
    };

    function renderAll() {
        S.applyAutoMonthReset();
        state.report = S.todayRep(state.report);
        const act = state.production.length, remD = C.sumArr(state.production.map(S.ordDoors));
        const rOrd = state.production.filter(o => S.calcStats(o).done), rD = C.sumArr(rOrd.map(S.ordDoors));
        const whC = state.warehouse.length, whD = C.sumArr(state.warehouse.map(S.whDoors));
        ['active', 'doors', 'ready', 'wh'].forEach((k, i) => {
            document.getElementById(`kpi-${k}`).textContent = [act, remD, rOrd.length, whC][i];
            document.getElementById(`kpi-sub-${k}`).textContent = [`إجمالي الأبواب: ${remD}`, `إجمالي الأبواب: ${remD}`, `إجمالي الأبواب: ${rD}`, `إجمالي الأبواب: ${whD}`][i];
        });
        document.getElementById('cnt-production').textContent = act; document.getElementById('cnt-clients').textContent = state.clients.length; document.getElementById('cnt-warehouse').textContent = whC;
        window.renderProduction(); window.renderClients(); renderReport(); renderWarehouse(); window.renderUsers();
    }
    window.renderAll = renderAll;

    setInterval(() => { S.checkRollover(false).catch(() => {}); }, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) S.checkRollover(false).catch(() => {}); });
    document.addEventListener('DOMContentLoaded', () => {
        S.checkRollover(true).catch(() => {});
        const p = S.readSession();
        if (p && p.username) { const f = S.getUsers().find(x => String(x.username).trim().toLowerCase() === String(p.username).trim().toLowerCase()); if (f) activateSession(f, true); }
        renderAll();
    });
})();