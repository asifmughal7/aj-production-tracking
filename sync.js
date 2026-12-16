(() => {
    const MAX_COLORS_PER_TYPE = 4;
    const STORAGE_KEY = 'aj_prod_tracker_v2_state';
    const SESSION_KEY = 'aj_prod_tracker_v2_session';

    const DEFAULT_USERS = [
        {
            id: 'usr_admin',
            name: 'آصف جاوید',
            username: 'admin',
            password: '123',
            perms: ['*']
        }
    ];

    window.__ajState = {
        users: DEFAULT_USERS.slice(),
        clients: [],
        production: [],
        report: [],
        warehouse: [],
        monthlyReadyDoors: 0,
        layouts: {
            production: 'cards',
            clients: 'cards',
            report: 'cards',
            warehouse: 'cards'
        }
    };

    window.__ajSession = null;
    let __cloudPushFn = null;

    window.__ajRegisterCloudSync = function (pushFn) {
        __cloudPushFn = typeof pushFn === 'function' ? pushFn : null;
    };

    window.__ajToast = function (msg, type = 'ok') {
        const box = document.getElementById('toast-box');
        if (!box) return;
        const el = document.createElement('div');
        const cls = type === 'err'
            ? 'bg-red-600 text-white'
            : type === 'warn'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-900 text-white';
        el.className = `px-4 py-2.5 rounded-2xl shadow-lg text-xs font-extrabold ${cls}`;
        el.textContent = msg;
        box.appendChild(el);
        setTimeout(() => el.remove(), 3200);
    };

    window.__ajConfirm = function (msg) {
        return new Promise(resolve => {
            const modal = document.getElementById('confirm-modal');
            const msgEl = document.getElementById('confirm-msg');
            const yesBtn = document.getElementById('confirm-yes');
            const noBtn = document.getElementById('confirm-no');
            if (!modal || !msgEl || !yesBtn || !noBtn) return resolve(false);

            msgEl.textContent = msg;
            modal.classList.remove('hidden');

            const cleanup = (val) => {
                modal.classList.add('hidden');
                yesBtn.onclick = null;
                noBtn.onclick = null;
                resolve(val);
            };

            yesBtn.onclick = () => cleanup(true);
            noBtn.onclick = () => cleanup(false);
        });
    };

    function saveLocalState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(window.__ajState));
        } catch (_) {}
    }

    window.__ajSaveStateLocal = saveLocalState;

    window.__ajLoadStateLocal = function () {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                window.__ajState = {
                    ...window.__ajState,
                    ...parsed,
                    users: Array.isArray(parsed.users) && parsed.users.length ? parsed.users : DEFAULT_USERS.slice(),
                    clients: Array.isArray(parsed.clients) ? parsed.clients : [],
                    production: Array.isArray(parsed.production) ? parsed.production : [],
                    report: Array.isArray(parsed.report) ? parsed.report : [],
                    warehouse: Array.isArray(parsed.warehouse) ? parsed.warehouse : [],
                    layouts: { ...window.__ajState.layouts, ...(parsed.layouts || {}) }
                };
            }
        } catch (_) {}
    };

    window.syncDoc = async function (collectionName, docObj) {
        saveLocalState();
        if (__cloudPushFn && docObj && docObj.id) {
            try {
                await __cloudPushFn('upsert', collectionName, docObj);
            } catch (_) {}
        }
    };

    window.__ajDeleteDoc = async function (collectionName, docId) {
        saveLocalState();
        if (__cloudPushFn && docId) {
            try {
                await __cloudPushFn('delete', collectionName, { id: docId });
            } catch (_) {}
        }
    };

    window.__ajGetColorSummaryText = function (item) {
        const flatList = Array.isArray(item?.flatColors) ? item.flatColors : [];
        const uList = Array.isArray(item?.uColors) ? item.uColors : [];
        const parts = [];
        flatList.forEach(r => {
            if (r.color || r.qty) parts.push(`فلات ${r.color || '-'}: ${r.qty || 0}`);
        });
        uList.forEach(r => {
            if (r.color || r.qty) parts.push(`U ${r.color || '-'}: ${r.qty || 0}`);
        });
        if (parts.length) return parts.join(' | ');
        return item?.color || '-';
    };

    window.__ajRenderColorChipsHtml = function (item) {
        const txt = window.__ajGetColorSummaryText(item);
        return `<div class="text-xs font-black text-amber-950 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1.5">${txt}</div>`;
    };

    window.__ajBuildInitialStageColorMap = function (item) {
        const flatList = Array.isArray(item?.flatColors) ? item.flatColors : [];
        const uList = Array.isArray(item?.uColors) ? item.uColors : [];
        const firstColor = (flatList[0]?.color) || (uList[0]?.color) || item?.color || '-';
        return {
            flatSaw: firstColor,
            uSaw: firstColor,
            band: firstColor,
            sand: firstColor,
            lam: firstColor,
            frame: firstColor,
            arch: firstColor,
            uMolding: firstColor,
            check: firstColor
        };
    };

    window.switchTab = function (tabName) {
        const tabs = ['production', 'clients', 'report', 'warehouse', 'users'];
        tabs.forEach(t => {
            const sec = document.getElementById(`sec-${t}`);
            if (sec) sec.classList.toggle('hidden', t !== tabName);
        });
        document.querySelectorAll('.nav-tab').forEach(btn => {
            const active = btn.getAttribute('data-tab') === tabName;
            btn.classList.toggle('bg-blue-700', active);
            btn.classList.toggle('text-white', active);
            btn.classList.toggle('text-slate-300', !active);
        });
        window.renderAll();
    };

    window.setLayout = function (section, mode) {
        window.__ajState.layouts[section] = mode;
        saveLocalState();
        document.querySelectorAll(`.layout-btn[data-layout^="${section}:"]`).forEach(btn => {
            const isMatch = btn.getAttribute('data-layout') === `${section}:${mode}`;
            btn.classList.toggle('bg-blue-700', isMatch);
            btn.classList.toggle('text-white', isMatch);
            btn.classList.toggle('text-slate-600', !isMatch);
        });
        const cardsEl = document.getElementById(`${section}-cards`) || document.getElementById(`${section}-cards-wrap`);
        const tableWrap = document.getElementById(`${section}-table-wrap`);
        if (cardsEl) cardsEl.classList.toggle('hidden', mode !== 'cards');
        if (tableWrap) tableWrap.classList.toggle('hidden', mode !== 'table');
        window.renderAll();
    };

    let modalFlatColors = [{ color: '', qty: 0 }];
    let modalUColors = [{ color: '', qty: 0 }];

    function renderColorRowsUI() {
        const flatWrap = document.getElementById('flat-color-rows');
        const uWrap = document.getElementById('u-color-rows');
        let flatSum = 0;
        let uSum = 0;

        if (flatWrap) {
            flatWrap.innerHTML = modalFlatColors.map((row, idx) => {
                flatSum += Number(row.qty) || 0;
                return `
                <div class="flex gap-2 items-center">
                    <input type="text" value="${row.color || ''}" oninput="window.__ajUpdateColorRow('flat', ${idx}, 'color', this.value)" placeholder="لون الفلات" class="flex-1 px-2.5 py-1.5 rounded-xl border bg-white text-xs font-bold" />
                    <input type="number" step="0.5" min="0" value="${row.qty || 0}" oninput="window.__ajUpdateColorRow('flat', ${idx}, 'qty', this.value)" placeholder="العدد" class="w-24 px-2.5 py-1.5 rounded-xl border bg-white text-xs font-bold text-center" />
                    ${modalFlatColors.length > 1 ? `<button type="button" onclick="window.__ajRemoveColorRow('flat', ${idx})" class="px-2 py-1 rounded-lg bg-red-100 text-red-700 text-xs font-black">✕</button>` : ''}
                </div>`;
            }).join('');
        }

        if (uWrap) {
            uWrap.innerHTML = modalUColors.map((row, idx) => {
                uSum += Number(row.qty) || 0;
                return `
                <div class="flex gap-2 items-center">
                    <input type="text" value="${row.color || ''}" oninput="window.__ajUpdateColorRow('u', ${idx}, 'color', this.value)" placeholder="لون U" class="flex-1 px-2.5 py-1.5 rounded-xl border bg-white text-xs font-bold" />
                    <input type="number" step="0.5" min="0" value="${row.qty || 0}" oninput="window.__ajUpdateColorRow('u', ${idx}, 'qty', this.value)" placeholder="العدد" class="w-24 px-2.5 py-1.5 rounded-xl border bg-white text-xs font-bold text-center" />
                    ${modalUColors.length > 1 ? `<button type="button" onclick="window.__ajRemoveColorRow('u', ${idx})" class="px-2 py-1 rounded-lg bg-red-100 text-red-700 text-xs font-black">✕</button>` : ''}
                </div>`;
            }).join('');
        }

        const fEl = document.getElementById('ord-flat');
        const uEl = document.getElementById('ord-u');
        if (fEl) fEl.textContent = flatSum;
        if (uEl) uEl.textContent = uSum;

        const tot = flatSum + uSum;
        const hbTot = document.getElementById('modal-hb-totals');
        if (hbTot) hbTot.textContent = `حلق: ${tot * 2.5} | برواز: ${tot * 5}`;
    }

    window.__ajUpdateColorRow = function (type, idx, field, val) {
        const arr = type === 'flat' ? modalFlatColors : modalUColors;
        if (!arr[idx]) return;
        arr[idx][field] = field === 'qty' ? Number(val) || 0 : val;
        renderColorRowsUI();
    };

    window.__ajRemoveColorRow = function (type, idx) {
        if (type === 'flat' && modalFlatColors.length > 1) modalFlatColors.splice(idx, 1);
        if (type === 'u' && modalUColors.length > 1) modalUColors.splice(idx, 1);
        renderColorRowsUI();
    };

    window.addColorRow = function (type) {
        if (type === 'flat' && modalFlatColors.length < MAX_COLORS_PER_TYPE) {
            modalFlatColors.push({ color: '', qty: 0 });
        } else if (type === 'u' && modalUColors.length < MAX_COLORS_PER_TYPE) {
            modalUColors.push({ color: '', qty: 0 });
        }
        renderColorRowsUI();
    };

    window.openOrderModal = function (editId = null) {
        const modal = document.getElementById('order-modal');
        const titleEl = document.getElementById('order-modal-title');
        const idInp = document.getElementById('edit-cli-id');
        const oldFileInp = document.getElementById('edit-old-file-no');
        const fileInp = document.getElementById('ord-file');
        const nameInp = document.getElementById('ord-client');
        if (!modal) return;

        if (editId) {
            const cli = (window.__ajState.clients || []).find(c => String(c.id) === String(editId));
            if (cli) {
                if (titleEl) titleEl.textContent = `تعديل عميل (#${cli.fileNo})`;
                if (idInp) idInp.value = cli.id;
                if (oldFileInp) oldFileInp.value = cli.fileNo || '';
                if (fileInp) fileInp.value = cli.fileNo || '';
                if (nameInp) nameInp.value = cli.clientName || '';
                modalFlatColors = Array.isArray(cli.flatColors) && cli.flatColors.length
                    ? cli.flatColors.map(x => ({ ...x }))
                    : [{ color: cli.color || '', qty: cli.flatDoors || 0 }];
                modalUColors = Array.isArray(cli.uColors) && cli.uColors.length
                    ? cli.uColors.map(x => ({ ...x }))
                    : [{ color: '', qty: cli.uDoors || 0 }];
            }
        } else {
            if (titleEl) titleEl.textContent = 'إضافة طلب عميل جديد';
            if (idInp) idInp.value = '';
            if (oldFileInp) oldFileInp.value = '';
            if (fileInp) fileInp.value = '';
            if (nameInp) nameInp.value = '';
            modalFlatColors = [{ color: '', qty: 0 }];
            modalUColors = [{ color: '', qty: 0 }];
        }

        renderColorRowsUI();
        modal.classList.remove('hidden');
    };

    window.closeOrderModal = function () {
        const modal = document.getElementById('order-modal');
        if (modal) modal.classList.add('hidden');
    };

    window.handleOrderSubmit = async function (e) {
        e.preventDefault();
        const state = window.__ajState;
        const editId = document.getElementById('edit-cli-id')?.value || '';
        const oldFileNo = String(document.getElementById('edit-old-file-no')?.value || '').trim().toLowerCase();
        const fileNo = String(document.getElementById('ord-file')?.value || '').trim();
        const clientName = String(document.getElementById('ord-client')?.value || '').trim();

        if (!fileNo || !clientName) return;

        if (typeof window.__ajValidateClientDuplicate === 'function') {
            const isDup = window.__ajValidateClientDuplicate(fileNo, clientName, editId, oldFileNo);
            if (isDup) return;
        }

        const cleanFlatColors = modalFlatColors
            .slice(0, MAX_COLORS_PER_TYPE)
            .map(r => ({ color: String(r.color || '').trim(), qty: Math.max(0, Number(r.qty) || 0) }))
            .filter(r => r.qty > 0 || r.color);

        const cleanUColors = modalUColors
            .slice(0, MAX_COLORS_PER_TYPE)
            .map(r => ({ color: String(r.color || '').trim(), qty: Math.max(0, Number(r.qty) || 0) }))
            .filter(r => r.qty > 0 || r.color);

        const flatDoors = Number(cleanFlatColors.reduce((s, r) => s + (Number(r.qty) || 0), 0).toFixed(2));
        const uDoors = Number(cleanUColors.reduce((s, r) => s + (Number(r.qty) || 0), 0).toFixed(2));
        const firstColor = (cleanFlatColors[0] && cleanFlatColors[0].color) || (cleanUColors[0] && cleanUColors[0].color) || '-';
        const color = window.__ajGetColorSummaryText({ color: firstColor, flatColors: cleanFlatColors, uColors: cleanUColors, flatDoors, uDoors });

        const cleanFile = fileNo.toLowerCase();

        if (editId) {
            const existing = state.clients.find(x => x.id === editId);
            const prevFlat = existing ? (Number(existing.flatDoors) || 0) : 0;
            const prevU = existing ? (Number(existing.uDoors) || 0) : 0;
            const updatedCli = {
                id: editId, fileNo, clientName, color, flatDoors, uDoors,
                flatColors: cleanFlatColors, uColors: cleanUColors
            };
            state.clients = state.clients.filter(x => x.id !== editId && String(x.fileNo).toLowerCase() !== cleanFile);
            state.clients.unshift(updatedCli);

            const tasks = [window.syncDoc('clients', updatedCli)];
            const prodOrder = state.production.find(o => String(o.fileNo).toLowerCase() === oldFileNo || String(o.fileNo).toLowerCase() === cleanFile);
            if (prodOrder) {
                const prevTot = prevFlat + prevU;
                const newTot = flatDoors + uDoors;
                prodOrder.fileNo = fileNo;
                prodOrder.clientName = clientName;
                prodOrder.color = color;
                prodOrder.flatDoors = flatDoors;
                prodOrder.uDoors = uDoors;
                prodOrder.flatColors = cleanFlatColors;
                prodOrder.uColors = cleanUColors;
                prodOrder.remF = Math.max(0, Number(((prodOrder.remF || 0) + (flatDoors - prevFlat)).toFixed(2)));
                prodOrder.remG = Math.max(0, Number(((prodOrder.remG || 0) + (uDoors - prevU)).toFixed(2)));
                prodOrder.remK = Math.max(0, Number(((prodOrder.remK || 0) + ((newTot - prevTot) * 2.5)).toFixed(2)));
                prodOrder.remL = Math.max(0, Number(((prodOrder.remL || 0) + ((newTot - prevTot) * 5)).toFixed(2)));
                prodOrder.stageColors = window.__ajBuildInitialStageColorMap({ color, flatColors: cleanFlatColors, uColors: cleanUColors, flatDoors, uDoors });
                tasks.push(window.syncDoc('production', prodOrder));
            }

            e.target.reset();
            window.closeOrderModal();
            window.renderAll();
            window.__ajToast(`تم تحديث ملف #${fileNo}`);
            await Promise.all(tasks);
            return;
        }

        const cli = {
            id: `cli_${fileNo}_${Date.now()}`, fileNo, clientName, color, flatDoors, uDoors,
            flatColors: cleanFlatColors, uColors: cleanUColors
        };
        state.clients.unshift(cli);
        e.target.reset();
        window.closeOrderModal();
        window.renderAll();
        window.__ajToast('تم حفظ الطلب في العملاء بنجاح');
        await window.syncDoc('clients', cli);
    };

    window.deleteClient = async function (id) {
        const ok = await window.__ajConfirm('هل أنت متأكد من حذف هذا العميل؟');
        if (!ok) return;
        window.__ajState.clients = (window.__ajState.clients || []).filter(c => c.id !== id);
        await window.__ajDeleteDoc('clients', id);
        window.renderAll();
        window.__ajToast('تم حذف العميل');
    };

    window.renderAll = function () {
        const state = window.__ajState;
        const cntProd = document.getElementById('cnt-production');
        const cntCli = document.getElementById('cnt-clients');
        const cntWh = document.getElementById('cnt-warehouse');
        if (cntProd) cntProd.textContent = (state.production || []).length;
        if (cntCli) cntCli.textContent = (state.clients || []).length;
        if (cntWh) cntWh.textContent = (