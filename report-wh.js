(() => {
    window.renderReport = function () {
        const state = window.__ajState;
        if (!state) return;

        const records = Array.isArray(state.report) ? state.report : [];
        const subEl = document.getElementById('report-subtitle');
        if (subEl) subEl.textContent = `إجمالي السجلات المسجلة: ${records.length}`;

        const cardsEl = document.getElementById('report-cards');
        if (cardsEl) {
            cardsEl.innerHTML = records.map((r, idx) => `
            <div class="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2">
                <div class="flex items-center justify-between text-xs font-black">
                    <span>#${idx + 1} | ملف #${r.fileNo || '-'}</span>
                    <span class="text-slate-500">${r.date || '-'}</span>
                </div>
                <div class="text-sm font-black text-slate-900">${r.clientName || '-'}</div>
                <div class="text-xs font-bold text-slate-600">${r.note || r.color || '-'}</div>
            </div>`).join('') || '<div class="col-span-full text-center text-slate-500 py-6 font-bold">لا توجد سجلات في تقرير الإنتاج حالياً</div>';
        }

        const tbody = document.getElementById('report-tbody');
        if (tbody) {
            tbody.innerHTML = records.map((r, idx) => `
            <tr>
                <td class="py-2 px-2">${idx + 1}</td>
                <td class="py-2 px-2.5 font-black">#${r.fileNo || '-'}</td>
                <td class="py-2 px-3 text-right">${r.clientName || '-'}</td>
                <td class="py-2 px-2 print-hide-col">${r.color || '-'}</td>
                <td class="py-2 px-2">${r.flatSaw || 0}</td>
                <td class="py-2 px-2">${r.uSaw || 0}</td>
                <td class="py-2 px-2">${r.band || 0}</td>
                <td class="py-2 px-2">${r.sand || 0}</td>
                <td class="py-2 px-2">${r.lam || 0}</td>
                <td class="py-2 px-2">${r.frame || 0}</td>
                <td class="py-2 px-2">${r.arch || 0}</td>
                <td class="py-2 px-2">${r.uMolding || 0}</td>
                <td class="py-2 px-2">${r.check || 0}</td>
                <td class="py-2 px-2.5 print-hide-col">${r.date || '-'}</td>
                <td class="py-2 px-2.5 print-hide-col">${r.day || '-'}</td>
            </tr>`).join('');
        }
    };

    window.renderWarehouse = function () {
        const state = window.__ajState;
        if (!state) return;

        const items = Array.isArray(state.warehouse) ? state.warehouse : [];
        const cardsEl = document.getElementById('wh-cards');
        if (cardsEl) {
            cardsEl.innerHTML = items.map((w, idx) => {
                const tot = (Number(w.flatDoors) || 0) + (Number(w.uDoors) || 0);
                return `
                <div class="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2">
                    <div class="flex items-center justify-between text-xs font-black">
                        <span>#${idx + 1} | ملف #${w.fileNo || '-'}</span>
                        <span class="text-emerald-700">${tot} باب</span>
                    </div>
                    <div class="text-sm font-black text-slate-900">${w.clientName || '-'}</div>
                    <div class="text-xs font-bold text-slate-600">فلات: ${w.flatDoors || 0} | U: ${w.uDoors || 0} | التاريخ: ${w.date || '-'}</div>
                </div>`;
            }).join('') || '<div class="col-span-full text-center text-slate-500 py-6 font-bold">لا توجد دفعات في المستودع حالياً</div>';
        }

        const tbody = document.getElementById('wh-tbody');
        if (tbody) {
            tbody.innerHTML = items.map((w, idx) => {
                const tot = (Number(w.flatDoors) || 0) + (Number(w.uDoors) || 0);
                return `
                <tr>
                    <td class="py-2 px-2">${idx + 1}</td>
                    <td class="py-2 px-3 font-black">#${w.fileNo || '-'}</td>
                    <td class="py-2 px-4 text-right">${w.clientName || '-'}</td>
                    <td class="py-2 px-2">${w.color || '-'}</td>
                    <td class="py-2 px-3">${w.flatDoors || 0}</td>
                    <td class="py-2 px-3">${w.uDoors || 0}</td>
                    <td class="py-2 px-3">${w.frame || 0}</td>
                    <td class="py-2 px-3">${w.arch || 0}</td>
                    <td class="py-2 px-3 font-black">${tot}</td>
                    <td class="py-2 px-3">${w.type || 'جاهز'}</td>
                    <td class="py-2 px-3">${w.date || '-'}</td>
                    <td class="py-2 px-3">${w.day || '-'}</td>
                </tr>`;
            }).join('');
        }
    };

    window.exportCSV = function () {
        const rows = Array.isArray(window.__ajState?.report) ? window.__ajState.report : [];
        const headers = ['FileNo', 'Client', 'Color', 'Date', 'Day'];
        const lines = [
            headers.join(','),
            ...rows.map(r => [r.fileNo || '', r.clientName || '', r.color || '', r.date || '', r.day || ''].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
        ];
        const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'production-report.csv';
        a.click();
        URL.revokeObjectURL(url);
        window.__ajToast?.('تم تصدير ملف CSV');
    };

    window.printReport = function () {
        window.print();
    };

    window.resetReportRecords = async function () {
        const ok = await window.__ajConfirm('هل تريد تصفير سجلات تقرير الإنتاج؟');
        if (!ok) return;
        window.__ajState.report = [];
        window.__ajSaveStateLocal?.();
        window.renderAll?.();
        window.__ajToast?.('تم تصفير سجل التقرير');
    };
})();