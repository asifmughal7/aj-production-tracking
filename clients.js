(() => {
    window.renderClients = function () {
        const state = window.__ajState;
        if (!state) return;

        const q = (document.getElementById('clients-search')?.value || '').trim().toLowerCase();
        const filteredClients = (Array.isArray(state.clients) ? state.clients : []).filter(c => {
            if (!q) return true;
            const fMatch = String(c.fileNo || '').toLowerCase().includes(q);
            const nMatch = String(c.clientName || '').toLowerCase().includes(q);
            const cMatch = window.__ajGetColorSummaryText(c).toLowerCase().includes(q);
            return fMatch || nMatch || cMatch;
        });

        const cards = document.getElementById('clients-cards');
        const tbody = document.getElementById('clients-tbody');
        if (!cards || !tbody) return;

        cards.innerHTML = filteredClients.map(c => {
            const tot = (Number(c.flatDoors) || 0) + (Number(c.uDoors) || 0);
            return `
            <div class="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                    <span class="px-2.5 py-0.5 rounded-full bg-slate-900 text-amber-300 text-xs font-black">#${c.fileNo}</span>
                    <span class="text-xs font-black text-slate-600">الإجمالي: ${tot} باب</span>
                </div>
                ${window.__ajRenderColorChipsHtml(c)}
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
            return `
            <tr>
                <td class="py-2.5 px-3 font-black">#${c.fileNo}</td>
                <td class="py-2.5 px-4 text-right font-extrabold">${c.clientName}</td>
                <td class="py-2.5 px-3 font-black text-sm sm:text-base text-amber-950">${window.__ajGetColorSummaryText(c)}</td>
                <td class="py-2.5 px-3">${c.flatDoors || 0}</td>
                <td class="py-2.5 px-3">${c.uDoors || 0}</td>
                <td class="py-2.5 px-3 font-black">${tot}</td>
                <td class="py-2.5 px-4 whitespace-nowrap">
                    <button type="button" onclick="window.pushClientToProduction('${c.id}')" class="px-2.5 py-1 rounded bg-blue-700 text-white text-xs font-bold">تصنيع</button>
                    <button type="button" onclick="window.openOrderModal('${c.id}')" class="px-2.5 py-1 rounded bg-slate-200 text-xs font-bold">تعديل</button>
                    <button type="button" onclick="window.deleteClient('${c.id}')" class="px-2.5 py-1 rounded bg-red-100 text-red-700 text-xs font-bold">حذف</button>
                </td>
            </tr>`;
        }).join('');
    };

    window.__ajValidateClientDuplicate = function (fileNo, clientName, editId, oldFileNo) {
        const state = window.__ajState;
        const toast = window.__ajToast;
        if (!state) return false;

        const cleanFile = String(fileNo || '').trim().toLowerCase();
        const cleanName = String(clientName || '').trim().toLowerCase();
        const cleanOldFile = String(oldFileNo || '').trim().toLowerCase();

        const otherClients = (Array.isArray(state.clients) ? state.clients : []).filter(c => {
            if (editId && String(c.id) === String(editId)) return false;
            if (cleanOldFile && String(c.fileNo || '').trim().toLowerCase() === cleanOldFile) return false;
            return true;
        });

        const dupFileCli = otherClients.find(c => String(c.fileNo || '').trim().toLowerCase() === cleanFile);
        if (dupFileCli) {
            toast?.(`رقم الملف (${fileNo}) مسجل مسبقاً للعميل (${dupFileCli.clientName}) ولا يمكن تكراره!`, 'err');
            return true;
        }

        const dupNameCli = otherClients.find(c => String(c.clientName || '').trim().toLowerCase() === cleanName);
        if (dupNameCli) {
            toast?.(`اسم العميل (${clientName}) مسجل مسبقاً (ملف #${dupNameCli.fileNo}) ولا يمكن تكراره!`, 'err');
            return true;
        }

        return false;
    };
})();