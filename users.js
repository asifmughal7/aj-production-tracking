(() => {
    const PERM_OPTIONS = [
        { key: 'production', label: 'تحت التصنيع' },
        { key: 'clients', label: 'العملاء' },
        { key: 'report', label: 'تقرير الإنتاج' },
        { key: 'warehouse', label: 'المستودع' },
        { key: 'users', label: 'العمل / المستخدمون' }
    ];

    function renderPermsBox(selectedPerms = []) {
        const box = document.getElementById('usr-perms-box');
        if (!box) return;
        const hasAll = Array.isArray(selectedPerms) && selectedPerms.includes('*');
        box.innerHTML = PERM_OPTIONS.map(p => {
            const checked = hasAll || selectedPerms.includes(p.key);
            return `
            <label class="flex items-center gap-2 text-xs font-extrabold text-slate-700 cursor-pointer py-1">
                <input type="checkbox" value="${p.key}" ${checked ? 'checked' : ''} class="usr-perm-chk rounded border-slate-300" />
                <span>${p.label}</span>
            </label>`;
        }).join('');
    }

    window.toggleAllPerms = function (stateFlag) {
        document.querySelectorAll('.usr-perm-chk').forEach(chk => {
            chk.checked = Boolean(stateFlag);
        });
    };

    window.resetUserForm = function () {
        const idEl = document.getElementById('edit-usr-id');
        const titleEl = document.getElementById('usr-form-title');
        const cancelBtn = document.getElementById('btn-cancel-usr');
        const form = document.getElementById('usr-form');
        if (form) form.reset();
        if (idEl) idEl.value = '';
        if (titleEl) titleEl.textContent = 'إضافة عمل / مستخدم';
        if (cancelBtn) cancelBtn.classList.add('hidden');
        renderPermsBox(['production']);
    };

    window.editUser = function (userId) {
        const usr = (window.__ajState?.users || []).find(u => String(u.id) === String(userId));
        if (!usr) return;
        const idEl = document.getElementById('edit-usr-id');
        const nameEl = document.getElementById('usr-name');
        const userEl = document.getElementById('usr-username');
        const passEl = document.getElementById('usr-password');
        const titleEl = document.getElementById('usr-form-title');
        const cancelBtn = document.getElementById('btn-cancel-usr');

        if (idEl) idEl.value = usr.id;
        if (nameEl) nameEl.value = usr.name || '';
        if (userEl) userEl.value = usr.username || '';
        if (passEl) passEl.value = usr.password || '';
        if (titleEl) titleEl.textContent = `تعديل مستخدم (${usr.name})`;
        if (cancelBtn) cancelBtn.classList.remove('hidden');
        renderPermsBox(usr.perms || []);
    };

    window.handleUserSubmit = async function (e) {
        e.preventDefault();
        const state = window.__ajState;
        if (!state) return;

        const editId = document.getElementById('edit-usr-id')?.value || '';
        const name = String(document.getElementById('usr-name')?.value || '').trim();
        const username = String(document.getElementById('usr-username')?.value || '').trim();
        const password = String(document.getElementById('usr-password')?.value || '').trim();
        const perms = Array.from(document.querySelectorAll('.usr-perm-chk:checked')).map(c => c.value);

        if (!name || !username || !password) return;

        if (editId) {
            const idx = (state.users || []).findIndex(u => String(u.id) === String(editId));
            if (idx > -1) {
                const updated = { ...state.users[idx], name, username, password, perms: perms.length ? perms : ['production'] };
                state.users[idx] = updated;
                await window.syncDoc?.('users', updated);
                window.__ajToast?.('تم تحديث بيانات المستخدم');
            }
        } else {
            const newUser = {
                id: `usr_${Date.now()}`,
                name,
                username,
                password,
                perms: perms.length ? perms : ['production']
            };
            state.users.unshift(newUser);
            await window.syncDoc?.('users', newUser);
            window.__ajToast?.('تمت إضافة المستخدم بنجاح');
        }

        window.resetUserForm();
        window.renderAll?.();
    };

    window.deleteUser = async function (userId) {
        if (String(userId) === 'usr_admin') {
            window.__ajToast?.('لا يمكن حذف الحساب الرئيسي للمدير', 'err');
            return;
        }
        const ok = await window.__ajConfirm('هل أنت متأكد من حذف هذا المستخدم؟');
        if (!ok) return;
        window.__ajState.users = (window.__ajState.users || []).filter(u => String(u.id) !== String(userId));
        await window.__ajDeleteDoc?.('users', userId);
        window.renderAll?.();
        window.__ajToast?.('تم حذف المستخدم');
    };

    window.renderUsers = function () {
        const state = window.__ajState;
        if (!state) return;

        if (!document.getElementById('usr-perms-box')?.innerHTML) {
            renderPermsBox(['production']);
        }

        const q = String(document.getElementById('usr-search')?.value || '').trim().toLowerCase();
        const users = (Array.isArray(state.users) ? state.users : []).filter(u => {
            if (!q) return true;
            return String(u.name || '').toLowerCase().includes(q) || String(u.username || '').toLowerCase().includes(q);
        });

        const tbody = document.getElementById('usr-tbody');
        if (tbody) {
            tbody.innerHTML = users.map(u => {
                const permText = (u.perms || []).includes('*') ? 'كامل الصلاحيات' : (u.perms || []).join('، ');
                return `
                <tr>
                    <td class="py-2 px-3 text-right font-extrabold">${u.name}</td>
                    <td class="py-2 px-2">${u.username}</td>
                    <td class="py-2 px-2">${u.password}</td>
                    <td class="py-2 px-3 text-right">${permText}</td>
                    <td class="py-2 px-3 whitespace-nowrap">
                        <button type="button" onclick="window.editUser('${u.id}')" class="px-2.5 py-1 rounded bg-slate-200 text-xs font-bold">تعديل</button>
                        ${u.id !== 'usr_admin' ? `<button type="button" onclick="window.deleteUser('${u.id}')" class="px-2.5 py-1 rounded bg-red-100 text-red-700 text-xs font-bold">حذف</button>` : ''}
                    </td>
                </tr>`;
            }).join('');
        }

        const mVal = document.getElementById('usr-monthly-val');
        const rCnt = document.getElementById('usr-report-count');
        if (mVal) mVal.textContent = Number(state.monthlyReadyDoors) || 0;
        if (rCnt) rCnt.textContent = (state.report || []).length;
    };

    window.handleLoginSubmit = function (e) {
        e.preventDefault();
        const uInp = String(document.getElementById('login-user')?.value || '').trim();
        const pInp = String(document.getElementById('login-pass')?.value || '').trim();
        const errEl = document.getElementById('login-err');

        const users = Array.isArray(window.__ajState?.users) ? window.__ajState.users : [];
        const found = users.find(u => String(u.username || '').trim() === uInp && String(u.password || '').trim() === pInp);

        if (!found) {
            if (errEl) {
                errEl.textContent = 'اسم المستخدم أو كلمة المرور غير صحيحة';
                errEl.classList.remove('hidden');
            }
            return;
        }

        if (errEl) errEl.classList.add('hidden');
        window.__ajInitSessionUI?.(found);
    };

    window.doLogout = function () {
        try { localStorage.removeItem('aj_prod_tracker_v2_session'); } catch (_) {}
        window.__ajSession = null;
        document.getElementById('app-shell')?.classList.add('hidden');
        document.getElementById('login-screen')?.classList.remove('hidden');
    };

    window.resetMonthlyTarget = async function () {
        const ok = await window.__ajConfirm('هل تريد تصفير عداد الأبواب الجاهزة للشهر؟');
        if (!ok) return;
        window.__ajState.monthlyReadyDoors = 0;
        window.__ajSaveStateLocal?.();
        window.renderAll?.();
        window.__ajToast?.('تم تصفير عداد الشهر');
    };

    window.openKpiDetails = function (type) {
        const modal = document.getElementById('kpi-modal');
        const titleEl = document.getElementById('kpi-modal-title');
        const bodyEl = document.getElementById('kpi-modal-body');
        if (!modal || !titleEl || !bodyEl) return;
        const map = {
            active: 'تفاصيل الطلبات قيد التصنيع',
            doors: 'تفاصيل الأبواب تحت التصنيع',
            ready: 'تفاصيل الطلبات الجاهزة',
            wh: 'تفاصيل دفعات المستودع',
            monthly: 'تفاصيل الأبواب الجاهزة للشهر'
        };
        titleEl.textContent = map[type] || 'تفاصيل';
        bodyEl.innerHTML = `<div class="text-xs font-bold text-slate-600 p-2">عدد الطلبات: ${(window.__ajState?.production || []).length} | عدد العملاء: ${(window.__ajState?.clients || []).length}</div>`;
        modal.classList.remove('hidden');
    };

    window.closeKpiModal = function () {
        document.getElementById('kpi-modal')?.classList.add('hidden');
    };
})();