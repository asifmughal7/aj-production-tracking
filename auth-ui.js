(() => {
    const AJ = window.AJ;

    function normalizeSearchText(v) {
        return String(v || '')
            .toLowerCase()
            .replace(/[أإآ]/g, 'ا')
            .replace(/ى/g, 'ي')
            .replace(/ة/g, 'ه')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function escapeHtml(v) {
        return String(v || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function collectCrossTabMatches(query) {
        const q = normalizeSearchText(query);
        if (!q) return [];
        const st = AJ && AJ.state ? AJ.state : {};
        const sources = [
            { tab: 'production', label: 'تحت التصنيع', badgeCls: 'bg-blue-100 text-blue-900', items: st.production || [] },
            { tab: 'clients', label: 'العملاء', badgeCls: 'bg-indigo-100 text-indigo-900', items: st.clients || [] },
            { tab: 'warehouse', label: 'المستودع', badgeCls: 'bg-amber-100 text-amber-900', items: st.warehouse || [] },
            { tab: 'report', label: 'تقرير الإنتاج', badgeCls: 'bg-emerald-100 text-emerald-900', items: st.report || [] }
        ];

        const matches = [];
        const seen = new Set();

        sources.forEach(src => {
            (Array.isArray(src.items) ? src.items : []).forEach(item => {
                if (!item || typeof item !== 'object') return;
                const fileNo = String(item.fileNo ?? item.file_no ?? '').trim();
                const clientName = String(item.clientName ?? item.client_name ?? '').trim();
                const colorText = AJ.getColorSummaryText ? AJ.getColorSummaryText(item) : String(item.color || '');
                const haystack = normalizeSearchText(`${fileNo} ${clientName} ${colorText} ${item.id || ''}`);
                if (!haystack.includes(q)) return;

                const key = `${src.tab}:${item.id || ''}:${fileNo}:${clientName}`;
                if (seen.has(key)) return;
                seen.add(key);

                const doors = src.tab === 'production'
                    ? (AJ.getOrderTotalDoors ? AJ.getOrderTotalDoors(item) : 0)
                    : (Number(item.totalDoors) || ((Number(item.flatDoors ?? item.flatQty) || 0) + (Number(item.uDoors ?? item.uQty) || 0)));

                matches.push({
                    tab: src.tab,
                    label: src.label,
                    badgeCls: src.badgeCls,
                    id: item.id || '',
                    fileNo,
                    clientName,
                    colorText,
                    doors
                });
            });
        });

        return matches;
    }

    function openCrossTabMatch(match) {
        if (!match) return;
        const box = document.getElementById('prod-cross-search-box');
        if (box) box.classList.add('hidden');

        window.switchTab(match.tab);

        setTimeout(() => {
            if (match.tab === 'production') {
                const inp = document.getElementById('prod-search');
                if (inp && match.fileNo) {
                    inp.value = match.fileNo;
                    window.renderProduction();
                }
            } else if (match.tab === 'clients') {
                const inp = document.getElementById('clients-search');
                if (inp && match.fileNo) {
                    inp.value = match.fileNo;
                    window.renderClients();
                }
            }
        }, 60);
    }

    window.runCrossTabSearch = function () {
        const input = document.getElementById('prod-search');
        const box = document.getElementById('prod-cross-search-box');
        if (!input || !box) return;

        const rawQ = String(input.value || '').trim();
        const q = normalizeSearchText(rawQ);
        if (!q) {
            box.classList.add('hidden');
            box.innerHTML = '';
            return;
        }

        const matches = collectCrossTabMatches(rawQ);
        box.classList.remove('hidden');

        if (!matches.length) {
            box.innerHTML = `
                <div class="px-3.5 py-3 text-xs font-black text-red-700 bg-red-50 flex items-center justify-between gap-2">
                    <span>غير موجود في أي قسم (تحت التصنيع، العملاء، المستودع، التقرير): ${escapeHtml(rawQ)}</span>
                    <button type="button" onclick="document.getElementById('prod-cross-search-box').classList.add('hidden')" class="text-red-900 underline">إغلاق</button>
                </div>`;
            return;
        }

        box.innerHTML = `
            <div class="px-3.5 py-2 text-[11px] font-black text-slate-600 bg-slate-50 border-b flex items-center justify-between">
                <span>النتائج في النظام (${matches.length})</span>
                <button type="button" onclick="document.getElementById('prod-cross-search-box').classList.add('hidden')" class="text-blue-700 font-extrabold">إغلاق</button>
            </div>
            <div class="max-h-72 overflow-y-auto divide-y divide-slate-100">
                ${matches.slice(0, 15).map((m, i) => `
                    <button type="button" data-cross-idx="${i}" class="w-full text-right px-3.5 py-2.5 hover:bg-blue-50 flex items-center justify-between gap-2 transition">
                        <div class="min-w-0">
                            <div class="text-xs font-black text-slate-900 truncate">#${escapeHtml(m.fileNo || '-')} - ${escapeHtml(m.clientName || 'بدون اسم')}</div>
                            <div class="text-[11px] font-bold text-slate-500 truncate">اللون: ${escapeHtml(m.colorText || '-')} ${m.doors ? `| الأبواب: ${m.doors}` : ''}</div>
                        </div>
                        <span class="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-black ${m.badgeCls}">${escapeHtml(m.label)}</span>
                    </button>`).join('')}
            </div>`;

        box.querySelectorAll('[data-cross-idx]').forEach(btn => {
            btn.addEventListener('click', () => {
                const chosen = matches[Number(btn.dataset.crossIdx)];
                openCrossTabMatch(chosen);
            });
        });
    };

    document.addEventListener('click', e => {
        const box = document.getElementById('prod-cross-search-box');
        const input = document.getElementById('prod-search');
        if (!box || box.classList.contains('hidden')) return;
        if (!box.contains(e.target) && e.target !== input) {
            box.classList.add('hidden');
        }
    });

    function renderColorRowsUI(type) {
        const rows = type === 'flat' ? AJ.modalFlatColors : AJ.modalUColors;
        const containerId = type === 'flat' ? 'flat-color-rows' : 'u-color-rows';
        const addBtnId = type === 'flat' ? 'btn-add-flat-color' : 'btn-add-u-color';
        const container = document.getElementById(containerId);
        const addBtn = document.getElementById(addBtnId);
        if (!container) return;

        if (addBtn) {
            addBtn.disabled = rows.length >= AJ.MAX_COLORS_PER_TYPE;
            addBtn.classList.toggle('opacity-50', rows.length >= AJ.MAX_COLORS_PER_TYPE);
        }

        container.innerHTML = rows.map((r, idx) => `
            <div class="grid grid-cols-12 gap-2 items-center bg-white p-2 rounded-xl border border-slate-200">
                <div class="col-span-6 sm:col-span-7">
                    <label class="block text-xs font-extrabold text-slate-600 mb-0.5">لون ${type === 'flat' ? 'الفلات' : 'مولدينج U'} #${idx + 1}</label>
                    <input type="text" value="${r.color || ''}" placeholder="مثال: 205 أو أبيض" oninput="window.onColorRowChange('${type}', ${idx}, 'color', this.value)" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm sm:text-base font-black">
                </div>
                <div class="col-span-4 sm:col-span-3">
                    <label class="block text-xs font-extrabold text-slate-600 mb-0.5">العدد</label>
                    <input type="number" min="0" step="0.5" value="${r.qty || 0}" oninput="window.onColorRowChange('${type}', ${idx}, 'qty', this.value)" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm sm:text-base font-black text-center">
                </div>
                <div class="col-span-2 flex justify-end pt-4">
                    ${rows.length > 1 ? `
                        <button type="button" onclick="window.removeColorRow('${type}', ${idx})" class="w-8 h-8 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center text-xs font-bold" title="حذف اللون">
                            <i class="fa-solid fa-trash"></i>
                        </button>` : '<span class="text-[10px] text-slate-400 font-bold">أساسي</span>'}
                </div>
            </div>`).join('');

        window.updateModalColorCalc();
    }

    window.addColorRow = function (type) {
        const rows = type === 'flat' ? AJ.modalFlatColors : AJ.modalUColors;
        if (rows.length >= AJ.MAX_COLORS_PER_TYPE) {
            toast(`الحد الأقصى ${AJ.MAX_COLORS_PER_TYPE} ألوان لكل نوع`, 'warn');
            return;
        }
        rows.push({ color: '', qty: 0 });
        renderColorRowsUI(type);
    };

    window.removeColorRow = function (type, idx) {
        const rows = type === 'flat' ? AJ.modalFlatColors : AJ.modalUColors;
        if (rows.length <= 1) return;
        rows.splice(idx, 1);
        renderColorRowsUI(type);
    };

    window.onColorRowChange = function (type, idx, field, val) {
        const rows = type === 'flat' ? AJ.modalFlatColors : AJ.modalUColors;
        if (!rows[idx]) return;
        if (field === 'qty') {
            rows[idx].qty = Math.max(0, Number(val) || 0);
        } else {
            rows[idx].color = val;
        }
        window.updateModalColorCalc();
    };

    window.updateModalColorCalc = function () {
        const flatSum = AJ.modalFlatColors.reduce((s, r) => s + (Math.max(0, Number(r.qty) || 0)), 0);
        const uSum = AJ.modalUColors.reduce((s, r) => s + (Math.max(0, Number(r.qty) || 0)), 0);
        const flatEl = document.getElementById('ord-flat');
        const uEl = document.getElementById('ord-u');
        if (flatEl) flatEl.textContent = flatSum;
        if (uEl) uEl.textContent = uSum;

        const breakdown = AJ.getColorBreakdown({
            flatDoors: flatSum,
            uDoors: uSum,
            flatColors: AJ.modalFlatColors,
            uColors: AJ.modalUColors
        });

        const totHaluq = Number(((flatSum + uSum) * 2.5).toFixed(2));
        const totBarwaz = Number(((flatSum + uSum) * 5).toFixed(2));
        const totBadge = document.getElementById('modal-hb-totals');
        if (totBadge) totBadge.textContent = `حلق: ${totHaluq} | برواز: ${totBarwaz}`;

        const box = document.getElementById('modal-hb-breakdown');
        if (!box) return;
        if (!breakdown.length) {
            box.innerHTML = '<div class="col-span-full text-slate-500 font-bold">أدخل الألوان والكميات لعرض توزيع الحلق والبرواز</div>';
            return;
        }
        box.innerHTML = breakdown.map(b => `
            <div class="bg-white rounded-xl border border-indigo-200 p-2.5 flex items-center justify-between gap-2">
                <div>
                    <div class="font-black text-slate-950 text-sm sm:text-base">لون: ${b.color}</div>
                    <div class="text-xs font-bold text-slate-600">فلات: ${b.flat} | U: ${b.u} (${b.doors} باب)</div>
                </div>
                <div class="text-left font-black text-indigo-900 text-xs">
                    <div>حلق: ${b.haluq}</div>
                    <div>برواز: ${b.barwaz}</div>
                </div>
            </div>`).join('');
    };

    function getUserWorkNamesList(u) {
        if (!u) return [];
        if (u.isSuperAdmin) return ['إدارة كاملة لكل المراحل والنظام'];
        const perms = Array.isArray(u.permissions) ? u.permissions : [];
        return perms
            .filter(p => p !== 'tab_production' && p !== 'canChangePassword')
            .map(p => AJ.PERM_LABELS[p] || p);
    }

    function getUserWorkSummary(u) {
        if (!u) return '-';
        if (u.isSuperAdmin) {
            return '<span class="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-black text-xs inline-block">إدارة كاملة لكل المراحل والنظام</span>';
        }
        const workNames = getUserWorkNamesList(u);
        if (!workNames.length) {
            return '<span class="text-slate-400 text-xs font-bold">لم يتم تحديد عمل بعد</span>';
        }
        return `<div class="flex flex-wrap gap-1">${workNames.map(w => `<span class="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-blue-900 text-xs font-extrabold">${w}</span>`).join('')}</div>`;
    }

    function toast(msg, type = 'ok') {
        const box = document.getElementById('toast-box');
        if (!box) return;
        const el = document.createElement('div');
        const bg = type === 'err' ? 'bg-red-600' : type === 'warn' ? 'bg-amber-600' : 'bg-emerald-600';
        el.className = `${bg} text-white px-4 py-3 rounded-xl shadow-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 pointer-events-auto`;
        el.innerHTML = `<i class="fa-solid ${type === 'err' ? 'fa-circle-xmark' : 'fa-circle-check'}"></i><span>${msg}</span>`;
        box.appendChild(el);
        setTimeout(() => { try { el.remove(); } catch (e) {} }, 3000);
    }

    function askConfirm(msg) {
        return new Promise(res => {
            const m = document.getElementById('confirm-modal');
            document.getElementById('confirm-msg').textContent = msg;
            m.classList.remove('hidden');
            const done = val => {
                m.classList.add('hidden');
                res(val);
            };
            document.getElementById('confirm-yes').onclick = () => done(true);
            document.getElementById('confirm-no').onclick = () => done(false);
        });
    }

    window.printReport = function () {
        const prevTitle = document.title;
        document.title = ' ';
        window.setLayout('report', 'table');
        setTimeout(() => {
            window.print();
            setTimeout(() => {
                document.title = prevTitle;
            }, 300);
        }, 100);
    };

    window.resetReportRecords = async function () {
        if (!AJ.currentUser || !AJ.currentUser.isSuperAdmin) return;
        const oldReports = [...AJ.state.report];
        if (!oldReports.length) {
            toast('تقرير الإنتاج فارغ بالفعل', 'warn');
            return;
        }
        if (!(await askConfirm('هل تريد تحديث / تصفير جميع سجلات تقرير الإنتاج الآن؟'))) return;
        AJ.state.report = [];
        AJ.saveLocal();
        AJ.renderAll();
        toast('تم تحديث وتصفير تقرير الإنتاج بنجاح');
        await Promise.all(oldReports.filter(r => r && r.id).map(r => AJ.removeDoc('report', r.id)));
    };

    window.settingsDeleteProduction = async function (orderId) {
        if (!AJ.currentUser || !AJ.currentUser.isSuperAdmin) return;
        const o = AJ.state.production.find(x => x.id === orderId);
        if (!o) return;
        if (!(await askConfirm(`حذف ملف #${o.fileNo} (${o.clientName}) من تحت التصنيع؟`))) return;
        AJ.state.production = AJ.state.production.filter(x => x.id !== orderId);
        AJ.renderAll();
        toast(`تم حذف ملف #${o.fileNo} من تحت التصنيع`);
        await AJ.removeDoc('production', orderId);
    };

    window.settingsDeleteWarehouse = async function (whId) {
        if (!AJ.currentUser || !AJ.currentUser.isSuperAdmin) return;
        const w = AJ.state.warehouse.find(x => x.id === whId);
        if (!w) return;
        if (!(await askConfirm(`حذف دفعة المستودع لملف #${w.fileNo} (${w.clientName})؟`))) return;
        AJ.state.warehouse = AJ.state.warehouse.filter(x => x.id !== whId);
        AJ.renderAll();
        toast(`تم حذف دفعة ملف #${w.fileNo} من المستودع`);
        await AJ.removeDoc('warehouse', whId);
    };

    AJ.activateUserSession = function (found, silent = false) {
        const uLower = String(found.username || '').trim().toLowerCase();
        const isAdminUser = Boolean(found.isSuperAdmin === true || uLower === 'aj');
        AJ.currentUser = {
            ...found,
            isSuperAdmin: isAdminUser,
            isAdmin: isAdminUser,
            permissions: isAdminUser ? [...AJ.ALL_PERMS] : (Array.isArray(found.permissions) ? [...found.permissions] : [])
        };
        AJ.saveSession(AJ.currentUser);

        document.getElementById('login-screen').classList.add('hidden');
        document.getElementById('app-shell').classList.remove('hidden');

        document.getElementById('hdr-avatar').textContent = (AJ.currentUser.name || 'U').charAt(0);
        document.getElementById('hdr-name').textContent = AJ.currentUser.name;
        document.getElementById('hdr-role').textContent = isAdminUser
            ? 'كامل الصلاحيات (Admin)'
            : `صلاحيات مخصصة (${AJ.currentUser.permissions.filter(k => AJ.STAGE_KEYS.includes(k)).length})`;
        document.getElementById('btn-self-pwd').classList.toggle('hidden', !AJ.hasPerm('canChangePassword'));
        const resetRepBtn = document.getElementById('btn-reset-report');
        if (resetRepBtn) resetRepBtn.classList.toggle('hidden', !isAdminUser);

        const canTabClients = isAdminUser || AJ.hasPerm('tab_clients');
        const canTabReport = isAdminUser || AJ.hasPerm('tab_report');
        const canTabWarehouse = isAdminUser || AJ.hasPerm('tab_warehouse');
        const hasExtraTabs = canTabClients || canTabReport || canTabWarehouse;

        const navBar = document.getElementById('mainNavTabs');
        if (navBar) {
            navBar.classList.toggle('hidden', !isAdminUser && !hasExtraTabs);
        }

        const setTabBtnVisible = (tabName, visible) => {
            const btn = document.querySelector(`[data-tab="${tabName}"]`);
            const sec = document.getElementById(`sec-${tabName}`);
            if (btn) btn.classList.toggle('hidden', !visible);
            if (!visible && sec) sec.classList.add('hidden');
        };

        setTabBtnVisible('production', true);
        setTabBtnVisible('clients', canTabClients);
        setTabBtnVisible('report', canTabReport);
        setTabBtnVisible('warehouse', canTabWarehouse);
        setTabBtnVisible('users', isAdminUser);

        document.getElementById('prod-admin-actions').classList.toggle('hidden', !AJ.canManageOrders());
        document.getElementById('prod-toggle-wrap').classList.toggle('hidden', !isAdminUser);
        if (!isAdminUser) AJ.layouts.production = 'cards';

        window.switchTab(AJ.activeTab || 'production');
        if (!silent) toast(`مرحباً بك، ${AJ.currentUser.name}`);
    };

    window.doLogin = function (uIn, pIn) {
        const u = String(uIn || '').trim().toLowerCase();
        const p = String(pIn || '').trim();
        const errEl = document.getElementById('login-err');

        if (!u || !p) {
            if (errEl) {
                errEl.textContent = 'يرجى إدخال اسم المستخدم وكلمة المرور!';
                errEl.classList.remove('hidden');
            }
            return;
        }

        const found = AJ.getUsersList().find(x => String(x.username || '').trim().toLowerCase() === u && String(x.password || '').trim() === p);
        if (!found) {
            if (errEl) {
                errEl.textContent = 'اسم المستخدم أو كلمة المرور غير صحيحة!';
                errEl.classList.remove('hidden');
            }
            return;
        }

        if (errEl) errEl.classList.add('hidden');
        AJ.activateUserSession(found, false);
    };

    window.handleLoginSubmit = function (e) {
        if (e && e.preventDefault) e.preventDefault();
        window.doLogin(
            document.getElementById('login-user')?.value || '',
            document.getElementById('login-pass')?.value || ''
        );
    };

    window.doLogout = function () {
        AJ.currentUser = null;
        AJ.openStageBox = null;
        AJ.pendingStepValues = {};
        AJ.clearSession();
        if (document.getElementById('login-pass')) document.getElementById('login-pass').value = '';
        document.getElementById('app-shell').classList.add('hidden');
        document.getElementById('login-screen').classList.remove('hidden');
    };

    window.closeKpiModal = () => document.getElementById('kpi-modal').classList.add('hidden');

    window.openKpiDetails = function (type) {
        const titleEl = document.getElementById('kpi-modal-title');
        const bodyEl = document.getElementById('kpi-modal-body');

        if (type === 'active') {
            titleEl.textContent = `تفاصيل الطلبات قيد التصنيع (${AJ.state.production.length})`;
            bodyEl.innerHTML = AJ.state.production.map(o => {
                const st = AJ.calcOrderStats(o);
                return `
                <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                    <div>
                        <div class="font-black text-slate-900">#${o.fileNo} - ${o.clientName}</div>
                        <div class="text-xs sm:text-sm font-extrabold text-slate-700">اللون: <span class="text-amber-900 font-black">${AJ.getColorSummaryText(o)}</span> | فلات: ${o.flatDoors || 0} | U: ${o.uDoors || 0}</div>
                    </div>
                    <span class="px-2.5 py-1 rounded-xl font-black text-xs ${st.done ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}">${st.pct}%</span>
                </div>`;
            }).join('') || '<p class="text-center text-slate-500 py-6 font-bold">لا توجد طلبات قيد التصنيع حالياً</p>';
        } else if (type === 'doors') {
            const totFlat = AJ.state.production.reduce((s, o) => s + (Number(o.flatDoors) || 0), 0);
            const totU = AJ.state.production.reduce((s, o) => s + (Number(o.uDoors) || 0), 0);
            titleEl.textContent = `تفاصيل إجمالي الأبواب تحت التصنيع (${totFlat + totU} باب)`;
            bodyEl.innerHTML = `
                <div class="grid grid-cols-2 gap-2 mb-3 text-center">
                    <div class="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                        <div class="text-xs font-bold text-slate-600">أبواب فلات</div>
                        <div class="text-lg font-black text-amber-700">${totFlat}</div>
                    </div>
                    <div class="p-2.5 rounded-xl bg-blue-50 border border-blue-200">
                        <div class="text-xs font-bold text-slate-600">أبواب مولدينج U</div>
                        <div class="text-lg font-black text-blue-700">${totU}</div>
                    </div>
                </div>
            ` + (AJ.state.production.map(o => `
                <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                    <div>
                        <div class="font-black text-slate-900">#${o.fileNo} - ${o.clientName}</div>
                        <div class="text-xs sm:text-sm font-extrabold text-amber-900">اللون: ${AJ.getColorSummaryText(o)}</div>
                    </div>
                    <div class="text-left text-xs font-extrabold">
                        <span class="text-slate-900 font-black">${AJ.getOrderTotalDoors(o)} باب</span>
                        <div class="text-[11px] text-slate-500">فلات: ${o.flatDoors || 0} | U: ${o.uDoors || 0}</div>
                    </div>
                </div>`).join('') || '<p class="text-center text-slate-500 py-4 font-bold">لا توجد أبواب</p>');
        } else if (type === 'ready') {
            const readyList = AJ.state.production.filter(o => AJ.calcOrderStats(o).done);
            titleEl.textContent = `الطلبات الجاهزة للنقل للمستودع (${readyList.length})`;
            bodyEl.innerHTML = readyList.map(o => `
                <div class="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2">
                    <div>
                        <div class="font-black text-emerald-950">#${o.fileNo} - ${o.clientName}</div>
                        <div class="text-xs sm:text-sm font-extrabold text-emerald-800">اللون: ${AJ.getColorSummaryText(o)} | الإجمالي: ${AJ.getOrderTotalDoors(o)} باب</div>
                    </div>
                    <span class="px-2.5 py-1 rounded-xl bg-emerald-600 text-white text-xs font-black">جاهز 100%</span>
                </div>`).join('') || '<p class="text-center text-slate-500 py-6 font-bold">لا توجد طلبات جاهزة 100% حالياً</p>';
        } else if (type === 'wh') {
            titleEl.textContent = `سجل دفعات المستودع (${AJ.state.warehouse.length})`;
            bodyEl.innerHTML = AJ.state.warehouse.map(w => `
                <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                    <div>
                        <div class="font-black text-slate-900">#${w.fileNo} - ${w.clientName}</div>
                        <div class="text-xs sm:text-sm font-extrabold text-slate-700">اللون: <span class="text-amber-900 font-black">${AJ.getColorSummaryText(w)}</span> | فلات: ${w.flatQty || 0} | U: ${w.uQty || 0} (${w.dateStr})</div>
                    </div>
                    <span class="px-2.5 py-1 rounded-xl text-xs font-black ${String(w.type).includes('عاجل') ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}">${w.totalDoors || 0} باب</span>
                </div>`).join('') || '<p class="text-center text-slate-500 py-6 font-bold">المستودع فارغ حالياً</p>';
        } else if (type === 'monthly') {
            const mTotal = AJ.getReadyDoorsTotal();
            const activeReadyBreakdown = AJ.state.production
                .map(o => ({ o, fin: AJ.getReadyDoorsForOrder(o) }))
                .filter(x => x.fin > 0);
            titleEl.textContent = `هدف الشهر (الأبواب الجاهزة): ${mTotal} باب`;
            bodyEl.innerHTML = `
                <div class="p-3 rounded-2xl bg-indigo-950 text-white flex items-center justify-between mb-2">
                    <span class="text-xs font-bold text-emerald-300">إجمالي الأبواب الجاهزة للشهر</span>
                    <span class="text-xl font-black text-emerald-300">${mTotal} باب</span>
                </div>
                <div class="text-xs font-extrabold text-slate-500 mb-1">الأبواب الجاهزة المحتسبة في الطلبات:</div>
            ` + (activeReadyBreakdown.map(({ o, fin }) => `
                <div class="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2">
                    <div>
                        <div class="font-black text-emerald-950">#${o.fileNo} - ${o.clientName}</div>
                        <div class="text-xs sm:text-sm font-extrabold text-emerald-800">اللون: ${AJ.getColorSummaryText(o)} | إجمالي الطلب: ${AJ.getOrderTotalDoors(o)} باب</div>
                    </div>
                    <span class="px-2.5 py-1 rounded-xl bg-emerald-600 text-white text-xs font-black">جاهز: ${fin} باب</span>
                </div>`).join('') || '<p class="text-center text-slate-500 py-4 font-bold">يتم إضافة كل باب جاهز تلقائياً أثناء التجهيز</p>');
        }

        document.getElementById('kpi-modal').classList.remove('hidden');
    };

    window.resetMonthlyTarget = async function () {
        if (!AJ.currentUser || !AJ.currentUser.isSuperAdmin) return;
        if (!(await askConfirm('هل تريد تصفير عداد الأبواب الجاهزة الشهري للبدء بشهر جديد؟ سيتم تصفيره لدى جميع المستخدمين.'))) return;
        const resetStamp = Date.now();
        AJ.state.readyBonusDoors = 0;
        AJ.state.monthlyResetAt = resetStamp;
        AJ.state.production.forEach(o => {
            if ((Number(o.lastReadyAt) || 0) < resetStamp) {
                o.talbeesCounted = 0;
            }
        });
        AJ.saveLocal();
        AJ.renderAll();
        toast('تم تصفير عداد الإنتاج الشهري لدى الجميع');
        await Promise.all([
            AJ.syncReadyCounter(),
            ...AJ.state.production.map(o => AJ.syncDoc('production', o))
        ]);
    };

    window.completeAllOrderStages = async function (orderId) {
        await AJ.enforceDailyReportRollover(true);
        const o = AJ.state.production.find(x => x.id === orderId);
        if (!o) return;
        const st = AJ.calcOrderStats(o);
        const totDoors = AJ.getOrderTotalDoors(o);
        const alreadyCounted = AJ.getReadyDoorsForOrder(o);
        const remainingUnaccountedDoors = Math.max(0, Number((totDoors - alreadyCounted).toFixed(2)));

        if (st.done && remainingUnaccountedDoors <= 0) {
            toast('هذا الطلب جاهز ومحتسب بالكامل بالفعل', 'warn');
            return;
        }
        if (!(await askConfirm(`تجهيز كامل الطلب #${o.fileNo} (${o.clientName}) بنسبة 100% وإضافة المتبقي (${remainingUnaccountedDoors} باب) للجاهز؟`))) return;

        const dStr = AJ.todayStr();
        const cleanFile = String(o.fileNo).trim();
        const canonicalId = `rep_${cleanFile}_${dStr.replace(/\//g, '-')}`;
        const todayRows = AJ.getTodayOnlyReport(AJ.state.report);
        const matchingReps = todayRows.filter(r => String(r.fileNo).trim() === cleanFile && r.dateStr === dStr);

        let rep = matchingReps[0] || {
            id: canonicalId,
            dateStr: dStr, dayName: AJ.dayNameAr(), fileNo: cleanFile,
            clientName: o.clientName, color: o.color,
            flatColors: o.flatColors || [], uColors: o.uColors || [],
            cutFlat: 0, cutU: 0, doneSharit: 0, doneSanfara: 0, doneTalbees: 0,
            doneHaluq: 0, doneBarwaz: 0, doneU: 0, doneCheck: 0
        };
        rep.id = canonicalId;
        rep.clientName = o.clientName;
        rep.color = o.color;
        rep.flatColors = o.flatColors || [];
        rep.uColors = o.uColors || [];

        const addF = Number(o.remF) || 0;
        const addG = Number(o.remG) || 0;
        const addH = Number(o.remH) || 0;
        const addI = Number(o.remI) || 0;
        const addJ = Number(o.remJ) || 0;
        const addK = Number(o.remK) || 0;
        const addL = Number(o.remL) || 0;
        const addM = Number(o.remM) || 0;
        const addN = Number(o.remN) || 0;

        rep.cutFlat = Number(((rep.cutFlat || 0) + addF).toFixed(2));
        rep.cutU = Number(((rep.cutU || 0) + addG).toFixed(2));
        rep.doneSharit = Number(((rep.doneSharit || 0) + addH + addF).toFixed(2));
        rep.doneSanfara = Number(((rep.doneSanfara || 0) + addI + addG + addH).toFixed(2));
        rep.doneTalbees = Number(((rep.doneTalbees || 0) + addJ + addI).toFixed(2));
        rep.doneHaluq = Number(((rep.doneHaluq || 0) + addK).toFixed(2));
        rep.doneBarwaz = Number(((rep.doneBarwaz || 0) + addL).toFixed(2));
        rep.doneU = Number(((rep.doneU || 0) + addM + (Number(o.uInJ) || 0) + addG).toFixed(2));
        rep.doneCheck = Number(((rep.doneCheck || 0) + addN + addM + addJ).toFixed(2));

        AJ.STAGE_KEYS.forEach(k => { o[k] = 0; });
        o.uInJ = 0;
        o.uDoneCheck = Number(o.uDoors) || 0;
        o.stageColors = {
            remH: {}, remJ: {}, remK: {}, remL: {}, uInJ: {}
        };

        const extraIds = matchingReps.map(r => r.id).filter(id => id && id !== canonicalId);
        AJ.state.report = AJ.getTodayOnlyReport([
            ...todayRows.filter(r => !(String(r.fileNo).trim() === cleanFile && r.dateStr === dStr)),
            rep
        ]);

        AJ.openStageBox = null;
        AJ.pendingStepValues = {};
        await AJ.addDoorsToReadyCounter(o, remainingUnaccountedDoors);
        AJ.renderAll();
        toast(`تم تجهيز ملف #${o.fileNo} (100%) وإضافة ${remainingUnaccountedDoors} باب`);
        await Promise.all([
            AJ.syncDoc('production', o),
            AJ.syncDoc('report', rep),
            ...extraIds.map(eid => AJ.removeDoc('report', eid))
        ]);
    };

    function getStepDomId(orderId, field, colorKey) {
        return colorKey ? `inp_${orderId}_${field}_${encodeURIComponent(colorKey)}` : `inp_${orderId}_${field}`;
    }

    window.stepStage = function (orderId, field, delta, maxVal, colorKey = '') {
        const cap = Math.max(0, Number(maxVal) || 0);
        const key = colorKey ? `${orderId}:${field}:${colorKey}` : `${orderId}:${field}`;
        const inp = document.getElementById(getStepDomId(orderId, field, colorKey));
        const rawCur = inp ? Number(inp.value) : Number(AJ.pendingStepValues[key] || 0);
        const cur = Math.max(0, Math.min(cap, isNaN(rawCur) ? 0 : rawCur));
        const next = Math.max(0, Math.min(cap, Number((cur + Number(delta)).toFixed(2))));
        AJ.pendingStepValues[key] = next;
        if (inp) inp.value = next;
    };

    window.setPresetStage = function (orderId, field, val, maxVal, colorKey = '') {
        const cap = Math.max(0, Number(maxVal) || 0);
        const key = colorKey ? `${orderId}:${field}:${colorKey}` : `${orderId}:${field}`;
        const next = Math.max(0, Math.min(cap, Number(val) || 0));
        AJ.pendingStepValues[key] = next;
        const inp = document.getElementById(getStepDomId(orderId, field, colorKey));
        if (inp) inp.value = next;
    };

    window.syncInputStage = function (orderId, field, rawVal, maxVal, colorKey = '') {
        const cap = Math.max(0, Number(maxVal) || 0);
        const key = colorKey ? `${orderId}:${field}:${colorKey}` : `${orderId}:${field}`;
        let num = Number(rawVal);
        if (isNaN(num) || num < 0) num = 0;
        if (num > cap) num = cap;
        AJ.pendingStepValues[key] = num;
        const inp = document.getElementById(getStepDomId(orderId, field, colorKey));
        if (inp && Number(inp.value) !== num) inp.value = num;
    };

    window.toggleAdminStage = function (orderId, field, colorKey = '') {
        const key = colorKey ? `${orderId}:${field}:${colorKey}` : `${orderId}:${field}`;
        AJ.openStageBox = AJ.openStageBox === key ? null : key;
        if (AJ.openStageBox) AJ.pendingStepValues[key] = 0;
        window.renderProduction();
    };

    window.closeTableStageModal = function () {
        AJ.activeTableModalContext = null;
        document.getElementById('table-stage-modal').classList.add('hidden');
    };

    window.openTableStageEditor = function (orderId, field) {
        const o = AJ.state.production.find(x => x.id === orderId);
        if (!o) return;
        const isAdminUser = Boolean(AJ.currentUser && AJ.currentUser.isSuperAdmin);
        if (!isAdminUser && !AJ.hasPerm(field)) {
            toast('ليس لديك صلاحية تعديل هذه المرحلة', 'err');
            return;
        }
        const totalVal = Number(o[field]) || 0;
        if (totalVal <= 0) {
            toast(`مرحلة ${AJ.STAGES[field].title} مكتملة بالفعل (0)`, 'warn');
            return;
        }

        AJ.activeTableModalContext = { orderId, field };
        document.getElementById('tsm-title').textContent = `${AJ.STAGES[field].title} - ملف #${o.fileNo}`;
        document.getElementById('tsm-subtitle').textContent = `العميل: ${o.clientName} | المتبقي الكلي: ${totalVal}`;

        const bodyEl = document.getElementById('tsm-body');
        if (AJ.COLOR_STAGES.has(field)) {
            const sc = AJ.ensureOrderColorMaps(o);
            const stageMap = sc[field] || {};
            const activeEntries = Object.entries(stageMap).filter(([, v]) => (Number(v) || 0) > 0);
            if (activeEntries.length > 0) {
                bodyEl.innerHTML = activeEntries.map(([cName, cVal]) => {
                    const numVal = Math.max(0, Number(cVal) || 0);
                    const key = `${o.id}:${field}:${cName}`;
                    AJ.pendingStepValues[key] = 0;
                    return `
                    <div class="rounded-2xl border-2 border-amber-300 bg-amber-50 p-3 space-y-1">
                        <div class="flex items-center justify-between font-black text-sm">
                            <span>اللون: ${cName}</span>
                            <span class="text-amber-800">المتبقي: ${numVal}</span>
                        </div>
                        ${renderStepperControl(o.id, field, numVal, cName)}
                    </div>`;
                }).join('');
            } else {
                const key = `${o.id}:${field}`;
                AJ.pendingStepValues[key] = 0;
                bodyEl.innerHTML = `<div class="rounded-2xl border-2 border-amber-300 bg-amber-50 p-3">${renderStepperControl(o.id, field, totalVal)}</div>`;
            }
        } else {
            const key = `${o.id}:${field}`;
            AJ.pendingStepValues[key] = 0;
            bodyEl.innerHTML = `<div class="rounded-2xl border-2 border-amber-300 bg-amber-50 p-3">${renderStepperControl(o.id, field, totalVal)}</div>`;
        }

        document.getElementById('table-stage-modal').classList.remove('hidden');
    };

    window.commitStage = async function (orderId, field, colorKey = '') {
        await AJ.enforceDailyReportRollover(true);
        const o = AJ.state.production.find(x => x.id === orderId);
        if (!o) return;
        const sc = AJ.ensureOrderColorMaps(o);
        const isColorStage = AJ.COLOR_STAGES.has(field) && Boolean(colorKey);
        const key = isColorStage ? `${orderId}:${field}:${colorKey}` : `${orderId}:${field}`;
        const inp = document.getElementById(getStepDomId(orderId, field, isColorStage ? colorKey : ''));
        const rawQty = inp ? Number(inp.value) : Number(AJ.pendingStepValues[key] || 0);

        const rem = isColorStage ? (Number(sc[field][colorKey]) || 0) : (Number(o[field]) || 0);
        const qty = Math.max(0, Math.min(rem, isNaN(rawQty) ? 0 : rawQty));

        if (qty <= 0) {
            toast('أدخل كمية منجزة أكبر من صفر', 'warn');
            return;
        }

        if (isColorStage) {
            const nextColorRem = Math.max(0, Number((rem - qty).toFixed(2)));
            sc[field][colorKey] = nextColorRem;
            const sumField = Object.values(sc[field]).reduce((s, v) => s + (Math.max(0, Number(v) || 0)), 0);
            o[field] = Math.max(0, Number(sumField.toFixed(2)));
        } else {
            o[field] = Math.max(0, Number((rem - qty).toFixed(2)));
        }

        if (field === 'remF') {
            o.remH = Number(((o.remH || 0) + qty).toFixed(2));
            const parts = AJ.distributeQtyAcrossFlatColors(o, qty);
            parts.forEach(p => {
                sc.remH[p.color] = Number(((sc.remH[p.color] || 0) + p.qty).toFixed(2));
            });
        } else if (field === 'remG') {
            o.remI = Number(((o.remI || 0) + qty).toFixed(2));
            const uParts = AJ.distributeQtyAcrossUColors(o, qty);
            uParts.forEach(p => {
                sc.uInJ[p.color] = Number(((sc.uInJ[p.color] || 0) + p.qty).toFixed(2));
            });
            o.uInJ = Number(((o.uInJ || 0) + qty).toFixed(2));
        } else if (field === 'remH') {
            o.remI = Number(((o.remI || 0) + qty).toFixed(2));
        } else if (field === 'remI') {
            o.remJ = Number(((o.remJ || 0) + qty).toFixed(2));
            const parts = AJ.distributeQtyAcrossAllColors(o, qty);
            parts.forEach(p => {
                sc.remJ[p.color] = Number(((sc.remJ[p.color] || 0) + p.qty).toFixed(2));
            });
        } else if (field === 'remJ') {
            if (isColorStage) {
                const uAvailColor = Number(sc.uInJ[colorKey]) || 0;
                const uMove = Math.min(uAvailColor, qty);
                if (uMove > 0) {
                    sc.uInJ[colorKey] = Math.max(0, Number((uAvailColor - uMove).toFixed(2)));
                    o.uInJ = Math.max(0, Number(((o.uInJ || 0) - uMove).toFixed(2)));
                    o.remM = Number(((o.remM || 0) + uMove).toFixed(2));
                }
                const flatMove = Math.max(0, Number((qty - uMove).toFixed(2)));
                if (flatMove > 0) {
                    o.remN = Number(((o.remN || 0) + flatMove).toFixed(2));
                }
            } else {
                const uMove = Math.min(Number(o.uInJ) || 0, qty);
                o.uInJ = Math.max(0, Number(((o.uInJ || 0) - uMove).toFixed(2)));
                const flatMove = Math.max(0, Number((qty - uMove).toFixed(2)));
                if (uMove > 0) o.remM = Number(((o.remM || 0) + uMove).toFixed(2));
                if (flatMove > 0) o.remN = Number(((o.remN || 0) + flatMove).toFixed(2));
            }
        } else if (field === 'remM') {
            o.remN = Number(((o.remN || 0) + qty).toFixed(2));
            o.uDoneCheck = Number(((o.uDoneCheck || 0) + qty).toFixed(2));
        }

        const dStr = AJ.todayStr();
        const cleanFile = String(o.fileNo).trim();
        const canonicalId = `rep_${cleanFile}_${dStr.replace(/\//g, '-')}`;
        const todayRows = AJ.getTodayOnlyReport(AJ.state.report);
        const matchingReps = todayRows.filter(r => String(r.fileNo).trim() === cleanFile && r.dateStr === dStr);

        let rep = matchingReps[0] || {
            id: canonicalId,
            dateStr: dStr, dayName: AJ.dayNameAr(), fileNo: cleanFile,
            clientName: o.clientName, color: o.color,
            flatColors: o.flatColors || [], uColors: o.uColors || [],
            cutFlat: 0, cutU: 0, doneSharit: 0, doneSanfara: 0, doneTalbees: 0,
            doneHaluq: 0, doneBarwaz: 0, doneU: 0, doneCheck: 0
        };
        rep.id = canonicalId;
        rep.clientName = o.clientName;
        rep.color = o.color;
        rep.flatColors = o.flatColors || [];
        rep.uColors = o.uColors || [];

        if (field === 'remF') rep.cutFlat = Number(((rep.cutFlat || 0) + qty).toFixed(2));
        if (field === 'remG') rep.cutU = Number(((rep.cutU || 0) + qty).toFixed(2));
        if (field === 'remH') rep.doneSharit = Number(((rep.doneSharit || 0) + qty).toFixed(2));
        if (field === 'remI') rep.doneSanfara = Number(((rep.doneSanfara || 0) + qty).toFixed(2));
        if (field === 'remJ') rep.doneTalbees = Number(((rep.doneTalbees || 0) + qty).toFixed(2));
        if (field === 'remK') rep.doneHaluq = Number(((rep.doneHaluq || 0) + qty).toFixed(2));
        if (field === 'remL') rep.doneBarwaz = Number(((rep.doneBarwaz || 0) + qty).toFixed(2));
        if (field === 'remM') rep.doneU = Number(((rep.doneU || 0) + qty).toFixed(2));
        if (field === 'remN') rep.doneCheck = Number(((rep.doneCheck || 0) + qty).toFixed(2));

        const extraIds = matchingReps.map(r => r.id).filter(id => id && id !== canonicalId);
        AJ.state.report = AJ.getTodayOnlyReport([
            ...todayRows.filter(r => !(String(r.fileNo).trim() === cleanFile && r.dateStr === dStr)),
            rep
        ]);

        AJ.pendingStepValues[key] = 0;
        AJ.openStageBox = null;
        window.closeTableStageModal();

        if (field === 'remN') {
            await AJ.addDoorsToReadyCounter(o, qty);
        } else {
            await AJ.syncDoc('production', o);
        }

        AJ.renderAll();
        const labelSuffix = isColorStage ? ` (${colorKey})` : '';
        toast(`تم إنجاز (${qty}) في ${AJ.STAGES[field].title}${labelSuffix}`);
        await Promise.all([
            AJ.syncDoc('report', rep),
            ...extraIds.map(eid => AJ.removeDoc('report', eid))
        ]);
    };

    window.handleDispatch = async function (orderId, type) {
        const o = AJ.state.production.find(x => x.id === orderId);
        if (!o) return;
        const st = AJ.calcOrderStats(o);
        const flatTotal = Number(o.flatDoors) || 0;
        const uTotal = Number(o.uDoors) || 0;
        const haluqTotal = Number((st.tot * 2.5).toFixed(2));
        const barwazTotal = Number((st.tot * 5).toFixed(2));

        const sentFlat = Number(o.sentFlat) || 0;
        const sentU = Number(o.sentU) || 0;
        const sentHaluq = Number(o.sentHaluq) || 0;
        const sentBarwaz = Number(o.sentBarwaz) || 0;

        if (type === 'ajil') {
            const doneFlatNow = Math.max(0, Number((flatTotal - (Number(o.remF) || 0)).toFixed(2)));
            const doneUNow = Math.max(0, Number((uTotal - (Number(o.remG) || 0) - (Number(o.remM) || 0)).toFixed(2)));
            const doneHNow = Math.max(0, Number((haluqTotal - (Number(o.remK) || 0)).toFixed(2)));
            const doneBNow = Math.max(0, Number((barwazTotal - (Number(o.remL) || 0)).toFixed(2)));

            const sendFlat = Math.max(0, Number((doneFlatNow - sentFlat).toFixed(2)));
            const sendU = Math.max(0, Number((doneUNow - sentU).toFixed(2)));
            const sendH = Math.max(0, Number((doneHNow - sentHaluq).toFixed(2)));
            const sendB = Math.max(0, Number((doneBNow - sentBarwaz).toFixed(2)));

            if (sendFlat + sendU + sendH + sendB <= 0) {
                toast('لا توجد كميات منجزة جديدة للإرسال العاجل', 'warn');
                return;
            }
            if (!(await askConfirm(`إرسال دفعة عاجلة للمستودع لملف #${o.fileNo}؟ (فلات: ${sendFlat}، U: ${sendU}، حلق: ${sendH}، برواز: ${sendB})`))) return;

            o.sentFlat = Number((sentFlat + sendFlat).toFixed(2));
            o.sentU = Number((sentU + sendU).toFixed(2));
            o.sentHaluq = Number((sentHaluq + sendH).toFixed(2));
            o.sentBarwaz = Number((sentBarwaz + sendB).toFixed(2));
            o.hasPartialDispatch = true;
            const batchNo = (Number(o.dispatchBatchCount) || 0) + 1;
            o.dispatchBatchCount = batchNo;

            const whItem = {
                id: `wh_${Date.now()}_${batchNo}`,
                fileNo: o.fileNo,
                clientName: o.clientName,
                color: o.color,
                flatColors: o.flatColors || [],
                uColors: o.uColors || [],
                flatQty: sendFlat,
                uQty: sendU,
                haluq: sendH,
                barwaz: sendB,
                totalDoors: Number((sendFlat + sendU).toFixed(2)),
                type: `عاجل (دفعة ${batchNo})`,
                dateStr: AJ.todayStr(),
                dayName: AJ.dayNameAr(),
                createdAt: Date.now()
            };
            AJ.state.warehouse.unshift(whItem);
            AJ.renderAll();
            toast(`تم إرسال الدفعة العاجلة (${batchNo}) إلى المستودع`);
            await Promise.all([AJ.syncDoc('production', o), AJ.syncDoc('warehouse', whItem)]);
        } else if (type === 'tamm') {
            if (!st.done) {
                toast('الطلب لم يكتمل 100% بعد!', 'err');
                return;
            }
            if (!(await askConfirm(`إنهاء الطلب #${o.fileNo} ونقل الجزء المتبقي إلى المستودع؟`))) return;

            const remainingUnaccountedDoors = Math.max(0, Number((AJ.getOrderTotalDoors(o) - AJ.getReadyDoorsForOrder(o)).toFixed(2)));
            if (remainingUnaccountedDoors > 0) {
                o.talbeesCounted = AJ.getOrderTotalDoors(o);
                o.lastReadyAt = Date.now();
                AJ.state.readyBonusDoors = Math.max(0, Number(((Number(AJ.state.readyBonusDoors) || 0) + remainingUnaccountedDoors).toFixed(2)));
            }

            const remFlat = Math.max(0, Number((flatTotal - sentFlat).toFixed(2)));
            const remU = Math.max(0, Number((uTotal - sentU).toFixed(2)));
            const remH = Math.max(0, Number((haluqTotal - sentHaluq).toFixed(2)));
            const remB = Math.max(0, Number((barwazTotal - sentBarwaz).toFixed(2)));
            const isFollowUpBatch = Boolean(o.hasPartialDispatch) || sentFlat > 0 || sentU > 0 || sentHaluq > 0 || sentBarwaz > 0;

            const whItem = {
                id: `wh_${Date.now()}_final`,
                fileNo: o.fileNo,
                clientName: o.clientName,
                color: o.color,
                flatColors: o.flatColors || [],
                uColors: o.uColors || [],
                flatQty: remFlat,
                uQty: remU,
                haluq: remH,
                barwaz: remB,
                totalDoors: Number((remFlat + remU).toFixed(2)),
                type: isFollowUpBatch ? 'تم (الجزء المتبقي)' : 'تم (مكتمل)',
                dateStr: AJ.todayStr(),
                dayName: AJ.dayNameAr(),
                createdAt: Date.now()
            };
            AJ.state.warehouse.unshift(whItem);
            AJ.state.production = AJ.state.production.filter(x => x.id !== orderId);
            AJ.renderAll();
            toast('تم إغلاق الطلب ونقل الجزء المتبقي إلى المستودع');
            await Promise.all([AJ.syncDoc('warehouse', whItem), AJ.syncReadyCounter(), AJ.removeDoc('production', orderId)]);
        }
    };

    window.openNoteEditor = function (orderId) {
        AJ.openNoteBox = orderId;
        window.renderProduction();
    };

    window.cancelNoteEditor = function () {
        AJ.openNoteBox = null;
        window.renderProduction();
    };

    window.saveNoteEditor = async function (orderId) {
        const o = AJ.state.production.find(x => x.id === orderId);
        if (!o) return;
        const inp = document.getElementById(`note-inp-${orderId}`);
        o.notes = inp ? inp.value.trim() : '';
        AJ.openNoteBox = null;
        window.renderProduction();
        toast('تم حفظ الملاحظة');
        await AJ.syncDoc('production', o);
    };

    window.switchTab = function (tab) {
        const isAdminUser = Boolean(AJ.currentUser && (AJ.currentUser.isSuperAdmin === true || AJ.currentUser.isAdmin === true));
        const allowedTabs = {
            production: true,
            clients: isAdminUser || AJ.hasPerm('tab_clients'),
            report: isAdminUser || AJ.hasPerm('tab_report'),
            warehouse: isAdminUser || AJ.hasPerm('tab_warehouse'),
            users: isAdminUser
        };
        if (!allowedTabs[tab]) tab = 'production';
        AJ.activeTab = tab;
        ['production', 'clients', 'report', 'warehouse', 'users'].forEach(t => {
            const secEl = document.getElementById(`sec-${t}`);
            const btn = document.querySelector(`[data-tab="${t}"]`);
            if (!allowedTabs[t]) {
                if (secEl) secEl.classList.add('hidden');
                if (btn) btn.classList.add('hidden');
                return;
            }
            if (secEl) secEl.classList.toggle('hidden', t !== tab);
            if (btn) {
                btn.className = t === tab
                    ? 'nav-tab px-3.5 py-2 rounded-xl font-extrabold text-xs sm:text-sm whitespace-nowrap flex items-center gap-2 bg-blue-700 text-white shadow'
                    : 'nav-tab px-3.5 py-2 rounded-xl font-extrabold text-xs sm:text-sm whitespace-nowrap flex items-center gap-2 text-slate-300 hover:bg-white/10';
            }
        });
        AJ.renderAll();
    };

    window.setLayout = function (sec, mode) {
        AJ.layouts[sec] = mode;
        document.querySelectorAll(`[data-layout^="${sec}:"]`).forEach(b => {
            const active = b.getAttribute('data-layout') === `${sec}:${mode}`;
            b.className = `layout-btn px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1 ${active ? 'bg-blue-700 text-white' : 'text-slate-600'}`;
        });
        if (sec === 'production') {
            document.getElementById('prod-cards-container').classList.toggle('hidden', mode === 'table');
            document.getElementById('prod-table-wrap').classList.toggle('hidden', mode !== 'table');
        } else if (sec === 'clients') {
            document.getElementById('clients-cards').classList.toggle('hidden', mode === 'table');
            document.getElementById('clients-table-wrap').classList.toggle('hidden', mode !== 'table');
        } else if (sec === 'report') {
            document.getElementById('report-cards-wrap').classList.toggle('hidden', mode === 'table');
            document.getElementById('report-table-wrap').classList.toggle('hidden', mode !== 'table');
        } else if (sec === 'warehouse') {
            document.getElementById('wh-cards').classList.toggle('hidden', mode === 'table');
            document.getElementById('wh-table-wrap').classList.toggle('hidden', mode !== 'table');
        }
    };

    window.pushClientToProduction = async function (cid) {
        const c = AJ.state.clients.find(x => x.id === cid);
        if (!c) return;
        if (AJ.state.production.some(o => String(o.fileNo).trim().toLowerCase() === String(c.fileNo).trim().toLowerCase())) {
            AJ.playWarningBeep();
            toast(`تحذير: ملف #${c.fileNo} موجود بالفعل في التصنيع!`, 'err');
            return;
        }
        const flatColors = AJ.normalizeColorRows(c.flatColors, c.flatDoors, c.color);
        const uColors = AJ.normalizeColorRows(c.uColors, c.uDoors, c.color);
        const flatDoors = flatColors.reduce((s, r) => s + (Number(r.qty) || 0), 0) || (Number(c.flatDoors) || 0);
        const uDoors = uColors.reduce((s, r) => s + (Number(r.qty) || 0), 0) || (Number(c.uDoors) || 0);
        const tot = flatDoors + uDoors;
        const summaryColor = AJ.getColorSummaryText({ color: c.color, flatColors, uColors, flatDoors, uDoors });
        const stageColors = AJ.buildInitialStageColorMap({ color: c.color, flatColors, uColors, flatDoors, uDoors });

        const nowTs = Date.now();
        const ord = {
            id: `ord_${c.fileNo}_${nowTs}`, fileNo: c.fileNo, clientName: c.clientName, color: summaryColor,
            flatDoors, uDoors, flatColors, uColors, stageColors,
            remF: flatDoors, remG: uDoors,
            remH: 0, remI: 0, remJ: 0, remK: tot * 2.5, remL: tot * 5, remM: 0, remN: 0,
            uInJ: 0, uDoneCheck: 0, sentFlat: 0, sentU: 0, sentHaluq: 0, sentBarwaz: 0,
            hasPartialDispatch: false, dispatchBatchCount: 0,
            talbeesCounted: 0, lastReadyAt: 0, notes: '', createdAt: nowTs, dateStr: AJ.todayStr()
        };
        AJ.state.production.unshift(ord);
        AJ.state.clients = AJ.state.clients.filter(x => x.id !== cid);
        window.switchTab('production');
        toast(`تم إرسال ملف #${c.fileNo} للتصنيع`);
        await Promise.all([AJ.syncDoc('production', ord), AJ.removeDoc('clients', cid)]);
    };

    window.handleQuickFetch = async function (e) {
        e.preventDefault();
        const fNo = document.getElementById('quick-file-input').value.trim();
        if (!fNo) return;
        if (AJ.state.production.some(o => String(o.fileNo).trim().toLowerCase() === fNo.toLowerCase())) {
            AJ.playWarningBeep();
            toast('هذا الملف موجود بالفعل تحت التصنيع', 'warn');
            return;
        }
        const c = AJ.state.clients.find(x => String(x.fileNo).trim().toLowerCase() === fNo.toLowerCase());
        if (!c) {
            toast('رقم الملف غير مسجل في قاعدة العملاء', 'err');
            return;
        }
        document.getElementById('quick-file-input').value = '';
        await window.pushClientToProduction(c.id);
    };

    window.openOrderModal = function (clientId = null) {
        document.getElementById('order-form').reset();
        document.getElementById('edit-cli-id').value = '';
        document.getElementById('edit-old-file-no').value = '';
        const alarmBox = document.getElementById('duplicate-alarm-box');
        if (alarmBox) alarmBox.classList.add('hidden');
        AJ.modalFlatColors = [{ color: '', qty: 0 }];
        AJ.modalUColors = [{ color: '', qty: 0 }];

        if (clientId) {
            const c = AJ.state.clients.find(x => x.id === clientId);
            if (c) {
                document.getElementById('order-modal-title').textContent = `تعديل بيانات العميل (ملف #${c.fileNo})`;
                document.getElementById('ord-submit-btn').textContent = 'تحديث البيانات';
                document.getElementById('edit-cli-id').value = c.id;
                document.getElementById('edit-old-file-no').value = c.fileNo;
                document.getElementById('ord-file').value = c.fileNo;
                document.getElementById('ord-client').value = c.clientName;
                AJ.modalFlatColors = AJ.normalizeColorRows(c.flatColors, c.flatDoors, c.color);
                AJ.modalUColors = AJ.normalizeColorRows(c.uColors, c.uDoors, c.color);
            }
        } else {
            document.getElementById('order-modal-title').textContent = 'إضافة طلب عميل جديد';
            document.getElementById('ord-submit-btn').textContent = 'حفظ';
        }

        renderColorRowsUI('flat');
        renderColorRowsUI('u');
        document.getElementById('order-modal').classList.remove('hidden');
    };

    window.editClientByFileNo = function (fileNo) {
        const cleanFile = String(fileNo || '').trim().toLowerCase();
        const c = AJ.state.clients.find(x => String(x.fileNo || '').trim().toLowerCase() === cleanFile);
        if (c) {
            window.openOrderModal(c.id);
            return;
        }
        const ord = AJ.state.production.find(o => String(o.fileNo || '').trim().toLowerCase() === cleanFile);
        if (!ord) return;

        document.getElementById('order-form').reset();
        document.getElementById('edit-cli-id').value = '';
        document.getElementById('edit-old-file-no').value = ord.fileNo;
        const alarmBox = document.getElementById('duplicate-alarm-box');
        if (alarmBox) alarmBox.classList.add('hidden');

        document.getElementById('order-modal-title').textContent = `تعديل بيانات الطلب (ملف #${ord.fileNo})`;
        document.getElementById('ord-submit-btn').textContent = 'تحديث البيانات';
        document.getElementById('ord-file').value = ord.fileNo;
        document.getElementById('ord-client').value = ord.clientName;

        AJ.modalFlatColors = AJ.normalizeColorRows(ord.flatColors, ord.flatDoors, ord.color);
        AJ.modalUColors = AJ.normalizeColorRows(ord.uColors, ord.uDoors, ord.color);

        renderColorRowsUI('flat');
        renderColorRowsUI('u');
        document.getElementById('order-modal').classList.remove('hidden');
    };

    window.deleteClient = async function (clientId) {
        const c = AJ.state.clients.find(x => x.id === clientId);
        if (!c) return;
        if (!(await askConfirm(`حذف العميل "${c.clientName}" (ملف #${c.fileNo})؟`))) return;
        const matchingOrds = AJ.state.production.filter(o => String(o.fileNo) === String(c.fileNo));
        AJ.state.clients = AJ.state.clients.filter(x => x.id !== clientId);
        AJ.state.production = AJ.state.production.filter(o => String(o.fileNo) !== String(c.fileNo));
        AJ.renderAll();
        toast(`تم حذف العميل (ملف #${c.fileNo})`);
        await Promise.all([
            AJ.removeDoc('clients', clientId),
            ...matchingOrds.map(mo => AJ.removeDoc('production', mo.id))
        ]);
    };

    window.deleteClientByFileNo = async function (fileNo) {
        const c = AJ.state.clients.find(x => String(x.fileNo) === String(fileNo));
        if (c) return window.deleteClient(c.id);
        const ord = AJ.state.production.find(o => String(o.fileNo) === String(fileNo));
        if (!ord) return;
        if (!(await askConfirm(`حذف الطلب (ملف #${ord.fileNo}) من التصنيع؟`))) return;
        AJ.state.production = AJ.state.production.filter(o => String(o.fileNo) !== String(fileNo));
        AJ.renderAll();
        toast(`تم حذف ملف #${fileNo}`);
        await AJ.removeDoc('production', ord.id);
    };

    window.closeOrderModal = () => document.getElementById('order-modal').classList.add('hidden');
    window.openPwdModal = () => document.getElementById('pwd-modal').classList.remove('hidden');
    window.closePwdModal = () => document.getElementById('pwd-modal').classList.add('hidden');

    window.liveCheckDuplicateOrder = function () {
        const editId = document.getElementById('edit-cli-id').value;
        const oldFileNo = document.getElementById('edit-old-file-no').value;
        const fileNo = document.getElementById('ord-file').value.trim();
        const clientName = document.getElementById('ord-client').value.trim();
        const alarmBox = document.getElementById('duplicate-alarm-box');
        const alarmText = document.getElementById('duplicate-alarm-text');
        if (!alarmBox || !alarmText) return;

        const ignoreSet = new Set();
        if (editId) {
            const existingCli = AJ.state.clients.find(x => x.id === editId);
            if (existingCli && existingCli.fileNo) ignoreSet.add(String(existingCli.fileNo).trim().toLowerCase());
        }
        if (oldFileNo) ignoreSet.add(String(oldFileNo).trim().toLowerCase());

        const conflicts = AJ.findDuplicateOrderConflicts(fileNo, clientName, ignoreSet);
        if (conflicts.dupFiles.length > 0 || conflicts.dupNames.length > 0) {
            const msgs = [];
            if (conflicts.dupFiles.length > 0) msgs.push(`رقم الملف (${fileNo}) مكرر: ${conflicts.dupFiles.join(' ، ')}`);
            if (conflicts.dupNames.length > 0) msgs.push(`اسم العميل (${clientName}) مكرر: ${conflicts.dupNames.join(' ، ')}`);
            alarmText.innerHTML = `<div>تنبيه هام: يمنع حفظ بيانات مكررة!</div><div class="text-xs font-bold mt-0.5">${msgs.join(' | ')}</div>`;
            alarmBox.classList.remove('hidden');
        } else {
            alarmBox.classList.add('hidden');
        }
    };

    window.handleOrderSubmit = async function (e) {
        e.preventDefault();
        const editId = document.getElementById('edit-cli-id').value;
        const oldFileNo = document.getElementById('edit-old-file-no').value;
        const fileNo = document.getElementById('ord-file').value.trim();
        const clientName = document.getElementById('ord-client').value.trim();

        const ignoreSet = new Set();
        if (editId) {
            const existingCli = AJ.state.clients.find(x => x.id === editId);
            if (existingCli && existingCli.fileNo) ignoreSet.add(String(existingCli.fileNo).trim().toLowerCase());
        }
        if (oldFileNo) ignoreSet.add(String(oldFileNo).trim().toLowerCase());

        const conflicts = AJ.findDuplicateOrderConflicts(fileNo, clientName, ignoreSet);
        if (conflicts.dupFiles.length > 0 || conflicts.dupNames.length > 0) {
            AJ.playWarningBeep();
            window.liveCheckDuplicateOrder();
            const errParts = [];
            if (conflicts.dupFiles.length > 0) errParts.push(`رقم الملف #${fileNo} مسجل مسبقاً`);
            if (conflicts.dupNames.length > 0) errParts.push(`اسم العميل "${clientName}" مسجل مسبقاً`);
            toast(`خطأ: ${errParts.join(' و ')}! لا يمكن حفظ اسم أو ملف مكرر.`, 'err');
            return;
        }

        const cleanFlatColors = AJ.modalFlatColors
            .slice(0, AJ.MAX_COLORS_PER_TYPE)
            .map(r => ({ color: String(r.color || '').trim(), qty: Math.max(0, Number(r.qty) || 0) }))
            .filter(r => r.qty > 0 || r.color);

        const cleanUColors = AJ.modalUColors
            .slice(0, AJ.MAX_COLORS_PER_TYPE)
            .map(r => ({ color: String(r.color || '').trim(), qty: Math.max(0, Number(r.qty) || 0) }))
            .filter(r => r.qty > 0 || r.color);

        const flatDoors = Number(cleanFlatColors.reduce((s, r) => s + (Number(r.qty) || 0), 0).toFixed(2));
        const uDoors = Number(cleanUColors.reduce((s, r) => s + (Number(r.qty) || 0), 0).toFixed(2));
        const firstColor = (cleanFlatColors[0] && cleanFlatColors[0].color) || (cleanUColors[0] && cleanUColors[0].color) || '-';
        const color = AJ.getColorSummaryText({ color: firstColor, flatColors: cleanFlatColors, uColors: cleanUColors, flatDoors, uDoors });

        const isProdOnlyEdit = !editId && Boolean(oldFileNo);
        if (editId || isProdOnlyEdit) {
            const existing = editId
                ? AJ.state.clients.find(x => x.id === editId)
                : AJ.state.clients.find(x => String(x.fileNo).trim().toLowerCase() === String(oldFileNo).trim().toLowerCase());

            const prevFlat = existing ? (Number(existing.flatDoors) || 0) : 0;
            const prevU = existing ? (Number(existing.uDoors) || 0) : 0;
            const tasks = [];

            if (existing) {
                const preservedCreatedAt = existing.createdAt || Date.now();
                const preservedDateStr = existing.dateStr || AJ.formatDateFromTs(preservedCreatedAt);
                const updatedCli = {
                    ...existing,
                    id: existing.id,
                    fileNo,
                    clientName,
                    color,
                    flatDoors,
                    uDoors,
                    flatColors: cleanFlatColors,
                    uColors: cleanUColors,
                    createdAt: preservedCreatedAt,
                    dateStr: preservedDateStr
                };
                AJ.state.clients = AJ.state.clients.map(x => x.id === existing.id ? updatedCli : x);
                tasks.push(AJ.syncDoc('clients', updatedCli));
            }

            const prodOrder = AJ.state.production.find(o =>
                String(o.fileNo).trim().toLowerCase() === String(oldFileNo).trim().toLowerCase() ||
                String(o.fileNo).trim().toLowerCase() === fileNo.toLowerCase()
            );
            if (prodOrder) {
                const baseFlat = existing ? prevFlat : (Number(prodOrder.flatDoors) || 0);
                const baseU = existing ? prevU : (Number(prodOrder.uDoors) || 0);
                const prevTot = baseFlat + baseU;
                const newTot = flatDoors + uDoors;
                prodOrder.fileNo = fileNo;
                prodOrder.clientName = clientName;
                prodOrder.color = color;
                prodOrder.flatDoors = flatDoors;
                prodOrder.uDoors = uDoors;
                prodOrder.flatColors = cleanFlatColors;
                prodOrder.uColors = cleanUColors;
                prodOrder.remF = Math.max(0, Number(((prodOrder.remF || 0) + (flatDoors - baseFlat)).toFixed(2)));
                prodOrder.remG = Math.max(0, Number(((prodOrder.remG || 0) + (uDoors - baseU)).toFixed(2)));
                prodOrder.remK = Math.max(0, Number(((prodOrder.remK || 0) + ((newTot - prevTot) * 2.5)).toFixed(2)));
                prodOrder.remL = Math.max(0, Number(((prodOrder.remL || 0) + ((newTot - prevTot) * 5)).toFixed(2)));
                prodOrder.stageColors = AJ.buildInitialStageColorMap({ color, flatColors: cleanFlatColors, uColors: cleanUColors, flatDoors, uDoors });
                tasks.push(AJ.syncDoc('production', prodOrder));
            }

            e.target.reset();
            window.closeOrderModal();
            AJ.renderAll();
            toast(`تم تحديث ملف #${fileNo}`);
            await Promise.all(tasks);
            return;
        }

        const nowTs = Date.now();
        const cli = {
            id: `cli_${fileNo}_${nowTs}`, fileNo, clientName, color, flatDoors, uDoors,
            flatColors: cleanFlatColors, uColors: cleanUColors,
            createdAt: nowTs, dateStr: AJ.todayStr()
        };
        AJ.state.clients.unshift(cli);
        e.target.reset();
        window.closeOrderModal();
        AJ.renderAll();
        toast('تم حفظ الطلب في العملاء بنجاح');
        await AJ.syncDoc('clients', cli);
    };

    window.toggleAllPerms = function (checked) {
        document.querySelectorAll('.perm-chk').forEach(c => { c.checked = checked; });
    };

    window.editUser = function (uid) {
        const u = AJ.getUsersList().find(x => String(x.id) === String(uid));
        if (!u) return;
        document.getElementById('edit-usr-id').value = u.id;
        document.getElementById('usr-name').value = u.name;
        document.getElementById('usr-username').value = u.username;
        document.getElementById('usr-password').value = u.password;
        document.getElementById('usr-form-title').textContent = `تعديل: ${u.name}`;
        document.getElementById('btn-cancel-usr').classList.remove('hidden');
        document.querySelectorAll('.perm-chk').forEach(chk => {
            chk.checked = Boolean(u.isSuperAdmin) || (Array.isArray(u.permissions) && u.permissions.includes(chk.value));
        });
    };

    window.deleteUser = async function (uid) {
        const target = AJ.getUsersList().find(x => String(x.id) === String(uid));
        if (!target) return;
        if (target.isSuperAdmin || String(target.username).toLowerCase() === 'aj') {
            toast('لا يمكن حذف حساب المدير العام AJ', 'warn');
            return;
        }
        if (await askConfirm(`حذف المستخدم "${target.name}" (${target.username})؟`)) {
            AJ.state.users = AJ.getUsersList().filter(x => String(x.id) !== String(uid));
            AJ.state.usersInitialized = true;
            AJ.saveLocal();
            window.renderUsers();
            toast(`تم حذف ${target.name}`);
            await AJ.removeDoc('users', uid);
        }
    };

    window.resetUserForm = function () {
        document.getElementById('usr-form').reset();
        document.getElementById('edit-usr-id').value = '';
        document.getElementById('usr-form-title').textContent = 'إضافة عمل / مستخدم';
        document.getElementById('btn-cancel-usr').classList.add('hidden');
        document.querySelectorAll('.perm-chk').forEach(c => { c.checked = false; });
    };

    window.handleUserSubmit = async function (e) {
        e.preventDefault();
        if (!AJ.currentUser || !AJ.currentUser.isSuperAdmin) return;
        const editId = document.getElementById('edit-usr-id').value.trim();
        const name = document.getElementById('usr-name').value.trim();
        const username = document.getElementById('usr-username').value.trim();
        const password = document.getElementById('usr-password').value.trim();
        const checkedPerms = Array.from(document.querySelectorAll('.perm-chk:checked'))
            .map(c => c.value)
            .filter(k => k !== 'tab_users');
        const perms = Array.from(new Set(['tab_production', ...checkedPerms]));

        AJ.state.users = AJ.getUsersList();
        AJ.state.usersInitialized = true;

        const dupUser = AJ.state.users.find(x =>
            String(x.username || '').trim().toLowerCase() === username.toLowerCase() &&
            String(x.id) !== editId
        );
        if (dupUser) {
            AJ.playWarningBeep();
            toast(`تحذير: اسم الدخول "${username}" مستخدم بالفعل للموظف (${dupUser.name})!`, 'err');
            return;
        }

        const dupName = AJ.state.users.find(x =>
            AJ.normalizeArabicText(x.name) === AJ.normalizeArabicText(name) &&
            String(x.id) !== editId
        );
        if (dupName) {
            AJ.playWarningBeep();
            toast(`تحذير: اسم الموظف "${dupName.name}" مسجل مسبقاً (يوزر: ${dupName.username})! لا يمكن تكرار الاسم.`, 'err');
            return;
        }

        let targetUser;
        if (editId) {
            const idx = AJ.state.users.findIndex(x => String(x.id) === editId);
            const base = idx >= 0 ? AJ.state.users[idx] : { id: editId, isSuperAdmin: false };
            targetUser = {
                ...base,
                id: editId,
                name,
                username,
                password,
                permissions: base.isSuperAdmin ? [...AJ.ALL_PERMS] : perms
            };
            if (idx >= 0) AJ.state.users[idx] = targetUser;
            else AJ.state.users.push(targetUser);
        } else {
            targetUser = { id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, name, username, password, isSuperAdmin: false, permissions: perms };
            AJ.state.users.push(targetUser);
        }
        AJ.state.users = AJ.syncCoreUsers(AJ.state.users);
        window.resetUserForm();
        window.renderUsers();
        toast('تم حفظ المستخدم');
        if (targetUser) await AJ.syncDoc('users', targetUser);
    };

    window.handleSelfPwdSubmit = async function (e) {
        e.preventDefault();
        if (!AJ.currentUser) return;
        if (document.getElementById('old-pwd').value !== AJ.currentUser.password) {
            toast('كلمة المرور الحالية غير صحيحة', 'err');
            return;
        }
        AJ.currentUser.password = document.getElementById('new-pwd').value.trim();
        AJ.state.users = AJ.getUsersList();
        const idx = AJ.state.users.findIndex(x => String(x.id) === String(AJ.currentUser.id));
        if (idx >= 0) AJ.state.users[idx] = AJ.currentUser; else AJ.state.users.push(AJ.currentUser);
        AJ.state.users = AJ.syncCoreUsers(AJ.state.users);
        e.target.reset();
        window.closePwdModal();
        toast('تم تحديث كلمة المرور');
        await AJ.syncDoc('users', AJ.currentUser);
    };

    window.exportCSV = function () {
        const rows = [['م', 'رقم الملف', 'اسم العميل', 'اللون', 'منشار فلات', 'منشار U', 'شريط', 'صنفرة', 'تلبيس', 'حلق', 'برواز', 'مولدينج U', 'تشييك', 'التاريخ', 'اليوم']];
        AJ.getTodayOnlyReport(AJ.state.report).forEach((r, i) => rows.push([
            i + 1, r.fileNo, r.clientName, AJ.getColorSummaryText(r),
            r.cutFlat || 0, r.cutU || 0, r.doneSharit || 0, r.doneSanfara || 0, r.doneTalbees || 0,
            r.doneHaluq || 0, r.doneBarwaz || 0, r.doneU || 0, r.doneCheck || 0,
            r.dateStr, r.dayName
        ]));
        const csv = '\uFEFF' + rows.map(r => r.join(',')).join('\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
        a.download = `AJ_Production_Report_${AJ.todayStr().replace(/\//g, '-')}.csv`;
        a.click();
    };

    function renderStepperControl(orderId, field, remVal, colorKey = '') {
        const cap = Math.max(0, Number(remVal) || 0);
        const key = colorKey ? `${orderId}:${field}:${colorKey}` : `${orderId}:${field}`;
        const rawCur = Number(AJ.pendingStepValues[key] || 0);
        const curVal = Math.max(0, Math.min(cap, isNaN(rawCur) ? 0 : rawCur));
        AJ.pendingStepValues[key] = curVal;
        const inpId = getStepDomId(orderId, field, colorKey);
        const cArg = colorKey ? `'${colorKey.replace(/'/g, "\'")}'` : `''`;
       return `
  <div class="mt-2.5 pt-2.5 border-t-2 border-amber-300 space-y-2" onclick="event.stopPropagation()">
            <div class="flex items-center justify-between text-xs font-black text-slate-700">
                <span>الكمية المنجزة الآن (من ${cap}):</span>
                <span class="text-blue-700">← ${AJ.STAGES[field].next}</span>
            </div>
            <div class="flex items-center gap-2">
                <button type="button" onclick="window.stepStage('${orderId}','${field}',-1,${cap},${cArg})" class="w-12 h-12 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-black text-2xl shadow">−</button>
                <input id="${inpId}" type="number" min="0" max="${cap}" step="0.5" value="${curVal}" oninput="window.syncInputStage('${orderId}','${field}',this.value,${cap},${cArg})" class="flex-1 h-12 rounded-2xl border-2 border-blue-600 bg-white text-center text-xl font-black text-slate-900 outline-none shadow-inner">
                <button type="button" onclick="window.stepStage('${orderId}','${field}',1,${cap},${cArg})" class="w-12 h-12 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-black text-2xl shadow">+</button>
            </div>
            <div class="flex flex-col gap-1.5">
                <div class="grid grid-cols-2 gap-1.5">
                    <button type="button" onclick="window.stepStage('${orderId}','${field}',5,${cap},${cArg})" class="h-10 rounded-xl bg-white border-2 border-slate-300 text-xs font-black text-slate-800 shadow-sm">+5</button>
                    <button type="button" onclick="window.setPresetStage('${orderId}','${field}',${cap},${cap},${cArg})" class="h-10 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-950 border-2 border-emerald-400 text-xs font-black shadow-sm">الكل (${cap})</button>
                </div>
                <button type="button" onclick="window.commitStage('${orderId}','${field}',${cArg})" class="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow">
                    <i class="fa-solid fa-check"></i><span>موافق / OK</span>
                </button>
            </div>
        </div>`;
    }

    function renderStageTileHtml(o, field) {
        const totalVal = Number(o[field]) || 0;
        const isDoneStage = totalVal <= 0;
        const activeCls = isDoneStage
            ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
            : 'bg-amber-50 border-amber-300 text-slate-900';

        if (AJ.COLOR_STAGES.has(field)) {
            const sc = AJ.ensureOrderColorMaps(o);
            const stageMap = sc[field] || {};
            const allColors = AJ.getOrderDefinedColors(o);
            const activeEntries = Object.entries(stageMap).filter(([, v]) => (Number(v) || 0) > 0);
            const linesToShow = activeEntries.length
                ? activeEntries
                : (allColors.length ? allColors.map(c => [c, 0]) : [[String(o.color || '-'), totalVal]]);

            const colorLinesHtml = linesToShow.map(([cName, cVal]) => {
                const numVal = Math.max(0, Number(cVal) || 0);
                const cKey = String(cName);
                const isOpen = AJ.openStageBox === `${o.id}:${field}:${cKey}` && numVal > 0;
                const cArg = `'${cKey.replace(/'/g, "\'")}'`;
                const lineDone = numVal <= 0;
                return `
                <div class="rounded-xl border-2 ${lineDone ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-white border-amber-300 text-slate-950'} px-2.5 py-2">
                    <div class="flex items-center justify-between gap-2 ${lineDone ? '' : 'cursor-pointer'}" ${lineDone ? '' : `onclick="window.toggleAdminStage('${o.id}','${field}',${cArg})"`}>
                        <span class="text-sm sm:text-base font-black truncate">• ${cKey} ${lineDone ? '✓' : ''}</span>
                        <span class="text-sm sm:text-base font-black ${lineDone ? 'text-emerald-700' : 'text-amber-700'}">${numVal}</span>
                    </div>
                    ${isOpen ? renderStepperControl(o.id, field, numVal, cKey) : ''}
                </div>`;
            }).join('');

            return `
            <div class="rounded-xl border-2 p-2.5 ${activeCls} space-y-1.5">
                <div class="flex items-center justify-between gap-1 border-b border-current/15 pb-1">
                    <span class="text-xs sm:text-sm font-extrabold">${AJ.STAGES[field].title} ${isDoneStage ? '✓' : ''}</span>
                    <span class="text-base sm:text-lg font-black">${totalVal}</span>
                </div>
                <div class="space-y-1.5">${colorLinesHtml}</div>
            </div>`;
        }

        const isOpen = AJ.openStageBox === `${o.id}:${field}` && totalVal > 0;
        return `
        <div class="rounded-xl border-2 p-2.5 ${activeCls}">
            <div class="flex items-center justify-between gap-1 ${isDoneStage ? '' : 'cursor-pointer'}" ${isDoneStage ? '' : `onclick="window.toggleAdminStage('${o.id}','${field}')"`}>
                <span class="text-xs sm:text-sm font-extrabold">${AJ.STAGES[field].title} ${isDoneStage ? '✓' : ''}</span>
                <span class="text-base sm:text-lg font-black">${totalVal}</span>
            </div>
            ${isOpen ? renderStepperControl(o.id, field, totalVal) : ''}
        </div>`;
    }

    function renderReadyStrip(readyOrders) {
        const totalReadyDoors = AJ.getReadyDoorsTotal();

        const doorsEl = document.getElementById('strip-ready-doors');
        const ordersEl = document.getElementById('strip-ready-orders');
        const listEl = document.getElementById('prod-ready-list');
        if (!doorsEl || !ordersEl || !listEl) return;

        doorsEl.textContent = totalReadyDoors;
        ordersEl.textContent = readyOrders.length;

        const isAdminUser = Boolean(AJ.currentUser && AJ.currentUser.isSuperAdmin);
        const canNotesActions = isAdminUser || AJ.hasPerm('notes_actions');

        listEl.innerHTML = readyOrders.map(o => {
            const st = AJ.calcOrderStats(o);
            const curFlat = Math.max(0, Number(((Number(o.flatDoors) || 0) - (Number(o.sentFlat) || 0)).toFixed(2)));
            const curU = Math.max(0, Number(((Number(o.uDoors) || 0) - (Number(o.sentU) || 0)).toFixed(2)));
            const curHaluq = Math.max(0, Number(((st.tot * 2.5) - (Number(o.sentHaluq) || 0)).toFixed(2)));
            const curBarwaz = Math.max(0, Number(((st.tot * 5) - (Number(o.sentBarwaz) || 0)).toFixed(2)));
            const isPartialFollowUp = Boolean(o.hasPartialDispatch) || (Number(o.sentFlat) || 0) > 0 || (Number(o.sentU) || 0) > 0 || (Number(o.sentHaluq) || 0) > 0 || (Number(o.sentBarwaz) || 0) > 0;
            const oDate = o.dateStr || AJ.formatDateFromTs(o.createdAt);
            return `
            <div class="rounded-2xl border-2 border-emerald-400 bg-white p-3.5 shadow-sm space-y-2">
                <div class="flex items-center justify-between gap-2">
                    <span class="px-2.5 py-0.5 rounded-full bg-emerald-700 text-white text-xs font-black">#${o.fileNo}</span>
                    <span class="text-[11px] font-bold text-slate-500"><i class="fa-regular fa-calendar ml-1"></i>${oDate}</span>
                </div>
                <div class="text-sm font-black text-emerald-950">${o.clientName} ${isPartialFollowUp ? '<span class="px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[10px] mr-1">الجزء المتبقي</span>' : ''}</div>
                <div class="text-xs font-extrabold text-emerald-900">اللون: <span class="font-black">${AJ.getColorSummaryText(o)}</span> | الحالي: ${curFlat + curU} باب (فلات: ${curFlat}، U: ${curU})</div>
                <div class="text-[11px] font-bold text-emerald-700">حلق: ${curHaluq} | برواز: ${curBarwaz}</div>
                ${canNotesActions ? `
                    <button type="button" onclick="window.handleDispatch('${o.id}','tamm')" class="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow">
                        تم (نقل للمستودع)
                    </button>` : ''}
            </div>`;
        }).join('') || '<div class="bg-white rounded-2xl border border-dashed border-emerald-300 text-center text-xs font-bold text-slate-500 py-6">لا توجد طلبات مكتملة 100% حالياً</div>';
    }

    window.renderProduction = function () {
        const q = (document.getElementById('prod-search').value || '').trim().toLowerCase();
        const flt = document.getElementById('prod-filter').value;
        const sortMode = (document.getElementById('prod-sort')?.value) || 'newest';

        const sortFn = (a, b) => {
            if (sortMode === 'oldest') return (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0);
            if (sortMode === 'file') return String(a.fileNo).localeCompare(String(b.fileNo), undefined, { numeric: true });
            return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0);
        };

        const filteredList = AJ.state.production.filter(o => {
            const colorSearch = AJ.getColorSummaryText(o).toLowerCase();
            if (q && !String(o.fileNo).toLowerCase().includes(q) && !String(o.clientName).toLowerCase().includes(q) && !colorSearch.includes(q)) return false;
            const st = AJ.calcOrderStats(o);
            if (flt === 'active' && st.done) return false;
            if (flt === 'ready' && !st.done) return false;
            if (flt === 'delayed' && !st.isDelayed) return false;
            return true;
        }).sort(sortFn);

        const activeCardsList = filteredList.filter(o => !AJ.calcOrderStats(o).done);
        const readyCardsList = filteredList.filter(o => AJ.calcOrderStats(o).done);

        const badgeAct = document.getElementById('badge-active-count');
        if (badgeAct) badgeAct.textContent = activeCardsList.length;

        const cardsEl = document.getElementById('prod-cards');
        const tbodyEl = document.getElementById('prod-tbody');
        const isAdminUser = Boolean(AJ.currentUser && AJ.currentUser.isSuperAdmin);
        const canNotesActions = isAdminUser || AJ.hasPerm('notes_actions');
        const canEditDelete = isAdminUser || AJ.canManageOrders();

        cardsEl.innerHTML = activeCardsList.map(o => {
            const st = AJ.calcOrderStats(o);
            const readyDoors = AJ.getReadyDoorsForOrder(o);
            const oDate = o.dateStr || AJ.formatDateFromTs(o.createdAt);
            const isPartialFollowUp = Boolean(o.hasPartialDispatch) || (Number(o.sentFlat) || 0) > 0 || (Number(o.sentU) || 0) > 0 || (Number(o.sentHaluq) || 0) > 0 || (Number(o.sentBarwaz) || 0) > 0;
            const allowedTiles = AJ.STAGE_KEYS.filter(k => isAdminUser || AJ.hasPerm(k));
            const tilesHtml = allowedTiles.map(field => renderStageTileHtml(o, field)).join('');

            const completeAllTile = canNotesActions ? `
                <button type="button" onclick="window.completeAllOrderStages('${o.id}')" class="rounded-xl border-2 ${st.done ? 'bg-emerald-600 border-emerald-700 text-white' : 'bg-blue-700 hover:bg-blue-800 border-blue-800 text-white'} p-2.5 flex items-center justify-center gap-1.5 font-black text-xs sm:text-sm shadow-sm transition">
                    <i class="fa-solid fa-check-double"></i>
                    <span>${st.done ? 'مكتمل 100%' : 'تجهيز الكل (100%)'}</span>
                </button>` : '';

            const noteBlock = AJ.openNoteBox === o.id ? `
                <div class="mt-2 flex gap-1.5">
                    <input id="note-inp-${o.id}" type="text" value="${o.notes || ''}" class="flex-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold">
                    <button type="button" onclick="window.saveNoteEditor('${o.id}')" class="px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-bold">حفظ</button>
                    <button type="button" onclick="window.cancelNoteEditor()" class="px-2.5 py-1.5 rounded-lg bg-slate-200 text-xs font-bold">إلغاء</button>
                </div>` : `
                <div class="mt-2 text-xs text-slate-600 flex items-center justify-between bg-slate-50 px-2.5 py-1.5 rounded-xl">
                    <span>ملاحظة: <strong>${o.notes || 'لا توجد'}</strong></span>
                    ${canNotesActions ? `<button type="button" onclick="window.openNoteEditor('${o.id}')" class="text-blue-700 font-bold">تعديل</button>` : ''}
                </div>`;

            const actionBlock = canNotesActions ? `
                <div class="mt-2.5 flex gap-2">
                    <button type="button" onclick="window.handleDispatch('${o.id}','ajil')" class="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs">عاجل</button>
                    <button type="button" onclick="window.handleDispatch('${o.id}','tamm')" class="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs">تم</button>
                </div>` : '';

            const adminBtns = canEditDelete ? `
                <div class="flex gap-1.5 mt-1">
                    <button type="button" onclick="window.editClientByFileNo('${o.fileNo}')" class="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs font-bold">تعديل</button>
                    <button type="button" onclick="window.deleteClientByFileNo('${o.fileNo}')" class="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 text-xs font-bold">حذف</button>
                </div>` : '';

            return `
            <div class="bg-white rounded-2xl p-4 border-2 ${st.isDelayed ? 'card-delay-blink border-red-500 bg-red-50/30' : 'border-slate-200'} shadow-sm space-y-3">
                <div class="flex items-start justify-between gap-2">
                    <div class="space-y-1.5">
                        <div class="flex flex-wrap items-center gap-1.5">
                            <span class="text-xs font-black px-2.5 py-1 rounded-full bg-slate-900 text-amber-300">#${o.fileNo}</span>
                            <span class="px-2 py-1 rounded-xl bg-emerald-500 text-white text-xs font-black shadow-sm">
                                جاهز: ${readyDoors} / ${AJ.getOrderTotalDoors(o)}
                            </span>
                            <span class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold"><i class="fa-regular fa-calendar ml-1"></i>${oDate}</span>
                            ${st.isDelayed ? `<span class="px-2 py-0.5 rounded-xl bg-red-600 text-white text-xs font-black shadow-sm">متأخر (${st.daysOld} أيام)</span>` : ''}
                            ${isPartialFollowUp ? '<span class="px-2 py-0.5 rounded-xl bg-amber-500 text-white text-xs font-black shadow-sm">الجزء المتبقي</span>' : ''}
                        </div>
                        ${AJ.renderColorChipsHtml(o)}
                        <h3 class="text-base font-black text-slate-900">${o.clientName}</h3>
                        <p class="text-xs font-extrabold text-slate-600">فلات: ${o.flatDoors || 0} | U: ${o.uDoors || 0}</p>
                    </div>
                    <div class="text-left">
                        <span class="text-lg font-black text-blue-700">${st.pct}%</span>
                        ${adminBtns}
                    </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    ${tilesHtml}
                    ${completeAllTile}
                </div>
                ${noteBlock}
                ${actionBlock}
            </div>`;
        }).join('') || '<div class="col-span-full bg-white rounded-2xl p-8 text-center text-slate-500 font-bold">لا توجد طلبات قيد التنفيذ</div>';

        tbodyEl.innerHTML = filteredList.map(o => {
            const st = AJ.calcOrderStats(o);
            const stageCells = AJ.STAGE_KEYS.map(k => {
                const v = Number(o[k]) || 0;
                const canEditCell = isAdminUser || AJ.hasPerm(k);
                const clickable = v > 0 && canEditCell;
                return `<td ${clickable ? `onclick="window.openTableStageEditor('${o.id}','${k}')"` : ''} title="${clickable ? 'اضغط لتحديث الكمية' : ''}" class="py-2.5 px-2 font-black ${v <= 0 ? 'bg-emerald-50 text-emerald-700' : (clickable ? 'text-blue-800 bg-amber-50/70 hover:bg-amber-200 cursor-pointer underline decoration-dotted' : 'text-slate-900')}">${v}</td>`;
            }).join('');
            return `
            <tr class="${st.isDelayed ? 'bg-red-50' : 'hover:bg-slate-50'}">
                <td class="py-2.5 px-2.5 font-black">#${o.fileNo}</td>
                <td class="py-2.5 px-3 text-right font-extrabold">${o.clientName}</td>
                <td class="py-2.5 px-2 font-black text-xs sm:text-sm text-amber-950">${AJ.getColorSummaryText(o)}</td>
                <td class="py-2.5 px-2">${o.flatDoors || 0}</td>
                <td class="py-2.5 px-2">${o.uDoors || 0}</td>
                ${stageCells}
                <td class="py-2.5 px-2 font-black text-blue-700">${st.pct}%</td>
                <td class="py-2.5 px-2"><span class="px-2 py-0.5 rounded-full text-xs font-extrabold ${st.done ? 'bg-emerald-100 text-emerald-800' : (st.isDelayed ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800')}">${st.done ? 'جاهز' : (st.isDelayed ? 'متأخر' : 'قيد التنفيذ')}</span></td>
                <td class="py-2.5 px-3 whitespace-nowrap">
                    <button type="button" onclick="window.completeAllOrderStages('${o.id}')" class="px-2 py-1 rounded bg-blue-700 text-white text-xs font-bold">100%</button>
                    <button type="button" onclick="window.handleDispatch('${o.id}','ajil')" class="px-2 py-1 rounded bg-amber-500 text-white text-xs font-bold">عاجل</button>
                    <button type="button" onclick="window.handleDispatch('${o.id}','tamm')" class="px-2 py-1 rounded bg-emerald-600 text-white text-xs font-bold">تم</button>
                </td>
                <td class="py-2.5 px-3 text-xs">${o.notes || '-'}</td>
                <td class="py-2.5 px-3 whitespace-nowrap">
                    <button type="button" onclick="window.editClientByFileNo('${o.fileNo}')" class="px-2 py-1 rounded bg-blue-100 text-blue-800 text-xs font-bold">تعديل</button>
                    <button type="button" onclick="window.deleteClientByFileNo('${o.fileNo}')" class="px-2 py-1 rounded bg-red-100 text-red-800 text-xs font-bold">حذف</button>
                </td>
            </tr>`;
        }).join('');

        renderReadyStrip(readyCardsList);
    };

    window.renderClients = function () {
        const cards = document.getElementById('clients-cards');
        const tbody = document.getElementById('clients-tbody');
        const searchQ = (document.getElementById('clients-search')?.value || '').trim().toLowerCase();
        const sortMode = (document.getElementById('clients-sort')?.value) || 'newest';

        const filteredClients = AJ.state.clients.filter(c => {
            if (!searchQ) return true;
            const colorTxt = AJ.getColorSummaryText(c).toLowerCase();
            return String(c.fileNo || '').toLowerCase().includes(searchQ) ||
                   String(c.clientName || '').toLowerCase().includes(searchQ) ||
                   colorTxt.includes(searchQ);
        }).sort((a, b) => {
            if (sortMode === 'oldest') return (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0);
            if (sortMode === 'file') return String(a.fileNo).localeCompare(String(b.fileNo), undefined, { numeric: true });
            if (sortMode === 'name') return String(a.clientName).localeCompare(String(b.clientName), 'ar');
            return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0);
        });

        cards.innerHTML = filteredClients.map(c => {
            const tot = (Number(c.flatDoors) || 0) + (Number(c.uDoors) || 0);
            const cDate = c.dateStr || AJ.formatDateFromTs(c.createdAt);
            return `
            <div class="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                    <span class="px-2.5 py-0.5 rounded-full bg-slate-900 text-amber-300 text-xs font-black">#${c.fileNo}</span>
                    <span class="text-[11px] font-bold text-slate-500"><i class="fa-regular fa-calendar ml-1"></i>${cDate}</span>
                    <span class="text-xs font-black text-slate-600">الإجمالي: ${tot} باب</span>
                </div>
                ${AJ.renderColorChipsHtml(c)}
                <h3 class="text-base font-black text-slate-900">${c.clientName}</h3>
                <p class="text-xs font-bold text-slate-600">فلات: ${c.flatDoors || 0} | U: ${c.uDoors || 0} | حلق: ${tot * 2.5} | برواز: ${tot * 5}</p>
                <div class="flex gap-2 pt-1">
                    <button type="button" onclick="window.pushClientToProduction('${c.id}')" class="flex-1 py-2 rounded-xl bg-blue-700 text-white text-xs font-extrabold">إرسال للتصنيع</button>
                    <button type="button" onclick="window.openOrderModal('${c.id}')" class="px-3 py-2 rounded-xl bg-white border text-xs font-bold">تعديل</button>
                    <button type="button" onclick="window.deleteClient('${c.id}')" class="px-3 py-2 rounded-xl bg-red-50 text-red-700 text-xs font-bold">حذف</button>
                </div>
            </div>`;
        }).join('') || '<div class="col-span-full text-center text-slate-500 py-6 font-bold">لا يوجد عملاء مطابقون للبحث</div>';

        tbody.innerHTML = filteredClients.map(c => {
            const tot = (Number(c.flatDoors) || 0) + (Number(c.uDoors) || 0);
            const cDate = c.dateStr || AJ.formatDateFromTs(c.createdAt);
            return `
            <tr>
                <td class="py-2.5 px-3 font-black">#${c.fileNo}</td>
                <td class="py-2.5 px-4 text-right font-extrabold">${c.clientName}</td>
                <td class="py-2.5 px-3 font-black text-xs sm:text-sm text-amber-950">${AJ.getColorSummaryText(c)}</td>
                <td class="py-2.5 px-3">${c.flatDoors || 0}</td>
                <td class="py-2.5 px-3">${c.uDoors || 0}</td>
                <td class="py-2.5 px-3 font-black">${tot}</td>
                <td class="py-2.5 px-3 text-slate-500">${cDate}</td>
                <td class="py-2.5 px-4 whitespace-nowrap">
                    <button type="button" onclick="window.pushClientToProduction('${c.id}')" class="px-2.5 py-1 rounded bg-blue-700 text-white text-xs font-bold">تصنيع</button>
                    <button type="button" onclick="window.openOrderModal('${c.id}')" class="px-2.5 py-1 rounded bg-slate-200 text-xs font-bold">تعديل</button>
                    <button type="button" onclick="window.deleteClient('${c.id}')" class="px-2.5 py-1 rounded bg-red-100 text-red-700 text-xs font-bold">حذف</button>
                </td>
            </tr>`;
        }).join('');
    };

    function renderReport() {
        const curDate = AJ.todayStr();
        AJ.lastObservedDateStr = curDate;
        document.getElementById('report-subtitle').textContent = `تاريخ اليوم: ${curDate} (${AJ.dayNameAr()})`;
        const resetRepBtn = document.getElementById('btn-reset-report');
        if (resetRepBtn) resetRepBtn.classList.toggle('hidden', !(AJ.currentUser && AJ.currentUser.isSuperAdmin));

        const cleanReport = AJ.getTodayOnlyReport(AJ.state.report);
        const sum = cleanReport.reduce((a, r) => {
            a.cutFlat += Number(r.cutFlat) || 0;
            a.cutU += Number(r.cutU) || 0;
            a.doneSharit += Number(r.doneSharit) || 0;
            a.doneSanfara += Number(r.doneSanfara) || 0;
            a.doneTalbees += Number(r.doneTalbees) || 0;
            a.doneHaluq += Number(r.doneHaluq) || 0;
            a.doneBarwaz += Number(r.doneBarwaz) || 0;
            a.doneU += Number(r.doneU) || 0;
            a.doneCheck += Number(r.doneCheck) || 0;
            return a;
        }, { cutFlat: 0, cutU: 0, doneSharit: 0, doneSanfara: 0, doneTalbees: 0, doneHaluq: 0, doneBarwaz: 0, doneU: 0, doneCheck: 0 });

        document.getElementById('report-summary-card').innerHTML = `
            <div class="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2 bg-slate-50 p-3 rounded-2xl border text-center text-xs">
                <div><div class="text-slate-500 font-bold">منشار فلات</div><div class="text-base font-black">${sum.cutFlat}</div></div>
                <div><div class="text-slate-500 font-bold">منشار U</div><div class="text-base font-black">${sum.cutU}</div></div>
                <div><div class="text-slate-500 font-bold">شريط</div><div class="text-base font-black">${sum.doneSharit}</div></div>
                <div><div class="text-slate-500 font-bold">صنفرة</div><div class="text-base font-black">${sum.doneSanfara}</div></div>
                <div><div class="text-slate-500 font-bold">تلبيس</div><div class="text-base font-black">${sum.doneTalbees}</div></div>
                <div><div class="text-slate-500 font-bold">حلق</div><div class="text-base font-black">${sum.doneHaluq}</div></div>
                <div><div class="text-slate-500 font-bold">برواز</div><div class="text-base font-black">${sum.doneBarwaz}</div></div>
                <div><div class="text-slate-500 font-bold">مولدينج U</div><div class="text-base font-black">${sum.doneU}</div></div>
                <div><div class="text-slate-500 font-bold">تشييك</div><div class="text-base font-black">${sum.doneCheck}</div></div>
            </div>`;

        document.getElementById('report-cards').innerHTML = cleanReport.map(r => `
            <div class="bg-white rounded-2xl p-4 border border-slate-200 space-y-2 text-xs">
                <div class="flex justify-between font-black"><span>#${r.fileNo} - ${r.clientName}</span><span class="text-slate-500">${r.dateStr}</span></div>
                <div class="text-sm font-black text-amber-950 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg">الألوان: ${AJ.getColorSummaryText(r)}</div>
                <div class="grid grid-cols-3 gap-1.5 bg-slate-50 p-2 rounded-xl font-bold">
                    <div>منشار فلات: ${r.cutFlat || 0}</div><div>منشار U: ${r.cutU || 0}</div><div>شريط: ${r.doneSharit || 0}</div>
                    <div>صنفرة: ${r.doneSanfara || 0}</div><div>تلبيس: ${r.doneTalbees || 0}</div><div>حلق: ${r.doneHaluq || 0}</div>
                    <div>برواز: ${r.doneBarwaz || 0}</div><div>مولدينج U: ${r.doneU || 0}</div><div>تشييك: ${r.doneCheck || 0}</div>
                </div>
            </div>`).join('') || '<div class="col-span-full text-center text-slate-500 py-6 font-bold">لا توجد بيانات إنتاج مسجلة اليوم</div>';

        document.getElementById('report-tbody').innerHTML = cleanReport.map((r, i) => `
            <tr>
                <td class="py-2 px-2">${i + 1}</td>
                <td class="py-2 px-2.5 font-black">#${r.fileNo}</td>
                <td class="py-2 px-3 text-right font-extrabold">${r.clientName}</td>
                <td class="py-2 px-2 font-black text-sm sm:text-base text-amber-950 print-hide-col">${AJ.getColorSummaryText(r)}</td>
                <td class="py-2 px-2">${r.cutFlat || 0}</td>
                <td class="py-2 px-2">${r.cutU || 0}</td>
                <td class="py-2 px-2">${r.doneSharit || 0}</td>
                <td class="py-2 px-2">${r.doneSanfara || 0}</td>
                <td class="py-2 px-2">${r.doneTalbees || 0}</td>
                <td class="py-2 px-2">${r.doneHaluq || 0}</td>
                <td class="py-2 px-2">${r.doneBarwaz || 0}</td>
                <td class="py-2 px-2">${r.doneU || 0}</td>
                <td class="py-2 px-2">${r.doneCheck || 0}</td>
                <td class="py-2 px-2.5 print-hide-col">${r.dateStr}</td>
                <td class="py-2 px-2.5 print-hide-col">${r.dayName}</td>
            </tr>`).join('');

        document.getElementById('report-tfoot').innerHTML = `
            <tr>
                <td colspan="3" class="py-2.5 px-3 text-right">الإجمالي</td>
                <td class="print-hide-col"></td>
                <td>${sum.cutFlat}</td><td>${sum.cutU}</td><td>${sum.doneSharit}</td><td>${sum.doneSanfara}</td><td>${sum.doneTalbees}</td>
                <td>${sum.doneHaluq}</td><td>${sum.doneBarwaz}</td><td>${sum.doneU}</td><td>${sum.doneCheck}</td>
                <td class="print-hide-col"></td><td class="print-hide-col"></td>
            </tr>`;
    }

    function renderWarehouse() {
        const sortedWh = [...AJ.state.warehouse].sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
        document.getElementById('wh-cards').innerHTML = sortedWh.map(w => `
            <div class="bg-white rounded-2xl p-4 border border-slate-200 space-y-2 text-xs">
                <div class="flex justify-between items-center">
                    <span class="font-black text-sm">#${w.fileNo} - ${w.clientName}</span>
                    <span class="px-2.5 py-0.5 rounded-full font-extrabold ${w.type.includes('عاجل') ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}">${w.type}</span>
                </div>
                <p class="font-bold text-slate-600">اللون: <strong class="text-sm sm:text-base text-amber-950 font-black">${AJ.getColorSummaryText(w)}</strong> | فلات: ${w.flatQty || 0} | U: ${w.uQty || 0} | حلق: ${w.haluq || 0} | برواز: ${w.barwaz || 0}</p>
                <p class="text-slate-400 font-bold">${w.dateStr} - ${w.dayName}</p>
            </div>`).join('') || '<div class="col-span-full text-center text-slate-500 py-6 font-bold">المستودع فارغ حالياً</div>';

        document.getElementById('wh-tbody').innerHTML = sortedWh.map((w, i) => `
            <tr>
                <td class="py-2 px-2">${i + 1}</td><td class="py-2 px-3 font-black">#${w.fileNo}</td>
                <td class="py-2 px-4 text-right font-extrabold">${w.clientName}</td><td class="py-2 px-2 font-black text-sm sm:text-base text-amber-950">${AJ.getColorSummaryText(w)}</td>
                <td class="py-2 px-3">${w.flatQty || 0}</td><td class="py-2 px-3">${w.uQty || 0}</td>
                <td class="py-2 px-3">${w.haluq || 0}</td><td class="py-2 px-3">${w.barwaz || 0}</td>
                <td class="py-2 px-3 font-black">${w.totalDoors || 0}</td><td class="py-2 px-3">${w.type}</td>
                <td class="py-2 px-3">${w.dateStr}</td><td class="py-2 px-3">${w.dayName}</td>
            </tr>`).join('');
    }

    function renderSettingsDeleteLists() {
        const prodCountEl = document.getElementById('cfg-prod-count');
        const whCountEl = document.getElementById('cfg-wh-count');
        const prodListEl = document.getElementById('cfg-prod-list');
        const whListEl = document.getElementById('cfg-wh-list');
        if (!prodListEl || !whListEl) return;

        if (prodCountEl) prodCountEl.textContent = AJ.state.production.length;
        if (whCountEl) whCountEl.textContent = AJ.state.warehouse.length;

        prodListEl.innerHTML = AJ.state.production.map(o => `
            <div class="flex items-center justify-between gap-2 bg-white p-2.5 rounded-xl border border-slate-200 text-xs">
                <div>
                    <span class="font-black text-slate-900">#${o.fileNo} - ${o.clientName}</span>
                    <span class="text-slate-600 font-extrabold mr-1">(${AJ.getOrderTotalDoors(o)} باب | لون: <strong class="text-sm text-amber-950">${AJ.getColorSummaryText(o)}</strong>)</span>
                </div>
                <button type="button" onclick="window.settingsDeleteProduction('${o.id}')" class="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-extrabold flex items-center gap-1 shrink-0">
                    <i class="fa-solid fa-trash"></i><span>حذف</span>
                </button>
            </div>`).join('') || '<div class="text-center text-slate-400 py-4 text-xs font-bold">لا توجد عناصر تحت التصنيع</div>';

        whListEl.innerHTML = AJ.state.warehouse.map(w => `
            <div class="flex items-center justify-between gap-2 bg-white p-2.5 rounded-xl border border-slate-200 text-xs">
                <div>
                    <span class="font-black text-slate-900">#${w.fileNo} - ${w.clientName}</span>
                    <span class="text-slate-500 font-bold mr-1">(${w.totalDoors || 0} باب | ${w.type})</span>
                </div>
                <button type="button" onclick="window.settingsDeleteWarehouse('${w.id}')" class="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-extrabold flex items-center gap-1 shrink-0">
                    <i class="fa-solid fa-trash"></i><span>حذف</span>
                </button>
            </div>`).join('') || '<div class="text-center text-slate-400 py-4 text-xs font-bold">المستودع فارغ حالياً</div>';
    }

    window.renderUsers = function () {
        const monthlyTotal = AJ.getReadyDoorsTotal();
        const mValEl = document.getElementById('usr-monthly-val');
        if (mValEl) mValEl.textContent = monthlyTotal;

        const repCountEl = document.getElementById('usr-report-count');
        if (repCountEl) repCountEl.textContent = AJ.getTodayOnlyReport(AJ.state.report).length;

        renderSettingsDeleteLists();

        const box = document.getElementById('usr-perms-box');
        if (box && !box.dataset.built) {
            box.dataset.built = '1';
            box.innerHTML = AJ.PERM_GROUPS.map(grp => `
                <div class="space-y-1.5">
                    <div class="text-[11px] font-black text-blue-900">${grp.title}</div>
                    <div class="grid grid-cols-2 gap-1.5">
                        ${grp.items.map(it => `
                            <label class="flex items-center gap-1.5 bg-white p-2 rounded-xl border text-xs font-bold cursor-pointer">
                                <input type="checkbox" value="${it.key}" class="perm-chk w-4 h-4">
                                <span>${it.label}</span>
                            </label>`).join('')}
                    </div>
                </div>`).join('');
        }

        const searchQ = (document.getElementById('usr-search')?.value || '').trim().toLowerCase();
        const tbody = document.getElementById('usr-tbody');
        const users = AJ.getUsersList().filter(u => {
            if (!searchQ) return true;
            const nameMatch = String(u.name || '').toLowerCase().includes(searchQ);
            const userMatch = String(u.username || '').toLowerCase().includes(searchQ);
            const workMatch = getUserWorkNamesList(u).some(w => String(w).toLowerCase().includes(searchQ));
            return nameMatch || userMatch || workMatch;
        });

        tbody.innerHTML = users.map(u => {
            const isProtected = u.isSuperAdmin || String(u.username).toLowerCase() === 'aj';
            return `
            <tr class="hover:bg-slate-50">
                <td class="py-2.5 px-3 text-right">
                    <div class="font-black text-slate-900 text-sm">${u.name}</div>
                    <div class="text-[11px] text-slate-500 font-bold">يوزر: <span class="font-mono" dir="ltr">${u.username}</span></div>
                </td>
                <td class="py-2.5 px-2 font-mono text-xs" dir="ltr">${u.username}</td>
                <td class="py-2.5 px-2 font-mono text-xs" dir="ltr">${u.password}</td>
                <td class="py-2.5 px-3 text-right">${getUserWorkSummary(u)}</td>
                <td class="py-2.5 px-3 whitespace-nowrap">
                    <button type="button" onclick="window.editUser('${u.id}')" class="px-2.5 py-1 rounded bg-blue-100 text-blue-800 text-xs font-bold">تعديل</button>
                    ${!isProtected ? `<button type="button" onclick="window.deleteUser('${u.id}')" class="px-2.5 py-1 rounded bg-red-100 text-red-800 text-xs font-bold">حذف</button>` : ''}
                </td>
            </tr>`;
        }).join('') || '<tr><td colspan="5" class="py-6 text-slate-500 font-bold">لا يوجد مستخدمون مطابقون للبحث</td></tr>';
    };

    function updateKPIs() {
        const activeCount = AJ.state.production.length;
        const remainingDoors = AJ.state.production.reduce((s, o) => s + AJ.getOrderTotalDoors(o), 0);
        const totalDoors = AJ.getTotalDoorsCount();
        const readyOrders = AJ.state.production.filter(o => AJ.calcOrderStats(o).done);
        const readyCount = readyOrders.length;
        const readyOrdersDoors = readyOrders.reduce((s, o) => s + AJ.getOrderTotalDoors(o), 0);
        const whCount = AJ.state.warehouse.length;
        const whDoorsTotal = AJ.state.warehouse.reduce((s, w) => s + (Number(w.totalDoors) || ((Number(w.flatQty) || 0) + (Number(w.uQty) || 0))), 0);
        const readyDoorsTotal = AJ.getReadyDoorsTotal();

        document.getElementById('kpi-active').textContent = activeCount;
        document.getElementById('kpi-doors').textContent = remainingDoors;
        document.getElementById('kpi-ready').textContent = readyCount;
        document.getElementById('kpi-wh').textContent = whCount;
        document.getElementById('kpi-monthly').textContent = readyDoorsTotal;

        document.getElementById('kpi-sub-active').textContent = `إجمالي الأبواب: ${remainingDoors}`;
        document.getElementById('kpi-sub-doors').textContent = `إجمالي الأبواب: ${remainingDoors}`;
        document.getElementById('kpi-sub-ready').textContent = `إجمالي الأبواب: ${readyOrdersDoors}`;
        document.getElementById('kpi-sub-wh').textContent = `إجمالي الأبواب: ${whDoorsTotal}`;
        document.getElementById('kpi-sub-monthly').textContent = `الأبواب الجاهزة: ${readyDoorsTotal} / ${totalDoors}`;

        document.getElementById('cnt-production').textContent = activeCount;
        document.getElementById('cnt-clients').textContent = AJ.state.clients.length;
        document.getElementById('cnt-warehouse').textContent = whCount;
    }

    AJ.renderAll = function () {
        AJ.state.report = AJ.getTodayOnlyReport(AJ.state.report);
        updateKPIs();
        window.renderProduction();
        window.renderClients();
        renderReport();
        renderWarehouse();
        window.renderUsers();
    };

    setInterval(() => {
        AJ.enforceDailyReportRollover(false).catch(() => {});
    }, 30000);

    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
            AJ.enforceDailyReportRollover(false).catch(() => {});
        }
    });

    document.addEventListener('DOMContentLoaded', () => {
        AJ.enforceDailyReportRollover(true).catch(() => {});
        try {
            const raw = localStorage.getItem(AJ.SESSION_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.username) {
                    const found = AJ.getUsersList().find(x => String(x.username).trim().toLowerCase() === String(parsed.username).trim().toLowerCase());
                    if (found) AJ.activateUserSession(found, true);
                }
            }
        } catch (e) {}
        AJ.renderAll();
    });
})();
