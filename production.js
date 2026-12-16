(() => {
    function getTotalDoors(order) {
        return (Number(order?.flatDoors) || 0) + (Number(order?.uDoors) || 0);
    }

    function calcOrderPercent(order) {
        const tot = getTotalDoors(order);
        if (tot <= 0) return 0;
        const remF = Math.max(0, Number(order?.remF) || 0);
        const remG = Math.max(0, Number(order?.remG) || 0);
        const remK = Math.max(0, Number(order?.remK) || 0);
        const remL = Math.max(0, Number(order?.remL) || 0);

        const doneF = Math.max(0, (Number(order?.flatDoors) || 0) - remF);
        const doneG = Math.max(0, (Number(order?.uDoors) || 0) - remG);
        const doneK = Math.max(0, (tot * 2.5) - remK);
        const doneL = Math.max(0, (tot * 5) - remL);

        const totalUnits = (Number(order?.flatDoors) || 0) + (Number(order?.uDoors) || 0) + (tot * 2.5) + (tot * 5);
        if (totalUnits <= 0) return 0;
        const doneUnits = doneF + doneG + doneK + doneL;
        return Math.min(100, Math.max(0, Math.round((doneUnits / totalUnits) * 100)));
    }

    window.pushClientToProduction = async function (clientId) {
        const state = window.__ajState;
        if (!state) return;
        const cli = (state.clients || []).find(c => String(c.id) === String(clientId));
        if (!cli) return;

        const exists = (state.production || []).some(o => String(o.fileNo).toLowerCase() === String(cli.fileNo).toLowerCase());
        if (exists) {
            window.__ajToast?.(`الملف #${cli.fileNo} موجود بالفعل في تحت التصنيع`, 'warn');
            return;
        }

        const tot = (Number(cli.flatDoors) || 0) + (Number(cli.uDoors) || 0);
        const prodObj = {
            id: `prod_${cli.fileNo}_${Date.now()}`,
            fileNo: cli.fileNo,
            clientName: cli.clientName,
            color: cli.color || '-',
            flatDoors: Number(cli.flatDoors) || 0,
            uDoors: Number(cli.uDoors) || 0,
            flatColors: Array.isArray(cli.flatColors) ? cli.flatColors : [],
            uColors: Array.isArray(cli.uColors) ? cli.uColors : [],
            remF: Number(cli.flatDoors) || 0,
            remG: Number(cli.uDoors) || 0,
            remK: Number((tot * 2.5).toFixed(2)),
            remL: Number((tot * 5).toFixed(2)),
            stageColors: window.__ajBuildInitialStageColorMap ? window.__ajBuildInitialStageColorMap(cli) : {},
            createdAt: new Date().toISOString()
        };

        state.production.unshift(prodObj);
        window.renderAll();
        window.__ajToast?.(`تم إرسال ملف #${cli.fileNo} إلى تحت التصنيع`);
        await window.syncDoc?.('production', prodObj);
    };

    window.handleQuickFetch = async function (e) {
        e.preventDefault();
        const inp = document.getElementById('quick-file-input');
        const fileNo = String(inp?.value || '').trim();
        if (!fileNo) return;

        const cli = (window.__ajState?.clients || []).find(c => String(c.fileNo || '').trim().toLowerCase() === fileNo.toLowerCase());
        if (!cli) {
            window.__ajToast?.(`لم يتم العثور على ملف رقم (${fileNo}) في العملاء`, 'err');
            return;
        }

        await window.pushClientToProduction(cli.id);
        if (inp) inp.value = '';
    };

    window.renderProduction = function () {
        const state = window.__ajState;
        if (!state) return;

        const q = String(document.getElementById('prod-search')?.value || '').trim().toLowerCase();
        const filterVal = String(document.getElementById('prod-filter')?.value || 'all');

        const list = (Array.isArray(state.production) ? state.production : []).filter(o => {
            const pct = calcOrderPercent(o);
            if (filterVal === 'ready' && pct < 100) return false;
            if (filterVal === 'active' && pct >= 100) return false;
            if (!q) return true;
            const fMatch = String(o.fileNo || '').toLowerCase().includes(q);
            const nMatch = String(o.clientName || '').toLowerCase().includes(q);
            const cMatch = (window.__ajGetColorSummaryText ? window.__ajGetColorSummaryText(o) : (o.color || '')).toLowerCase().includes(q);
            return fMatch || nMatch || cMatch;
        });

        const cardsEl = document.getElementById('prod-cards');
        if (cardsEl) {
            cardsEl.innerHTML = list.map(o => {
                const pct = calcOrderPercent(o);
                const tot = getTotalDoors(o);
                return `
                <div class="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2.5">
                    <div class="flex items-center justify-between gap-2">
                        <span class="px-2.5 py-0.5 rounded-full bg-slate-900 text-amber-300 text-xs font-black">#${o.fileNo}</span>
                        <span class="text-xs font-black ${pct >= 100 ? 'text-emerald-600' : 'text-blue-700'}">${pct}% جاهز</span>
                    </div>
                    <h3 class="text-base font-black text-slate-900">${o.clientName}</h3>
                    ${window.__ajRenderColorChipsHtml ? window.__ajRenderColorChipsHtml(o) : `<div class="text-xs font-bold">${o.color || '-'}</div>`}
                    <div class="text-xs font-bold text-slate-600">
                        فلات: ${o.flatDoors || 0} (متبقي: ${o.remF ?? 0}) | U: ${o.uDoors || 0} (متبقي: ${o.remG ?? 0})
                    </div>
                    <div class="text-xs font-bold text-slate-500">
                        حلق متبقي: ${o.remK ?? 0} | برواز متبقي: ${o.remL ?? 0} | إجمالي الأبواب: ${tot}
                    </div>
                </div>`;
            }).join('') || '<div class="col-span-full text-center text-slate-500 py-6 font-bold">لا توجد طلبات مطابقة في تحت التصنيع</div>';
        }

        const tbody = document.getElementById('prod-tbody');
        if (tbody) {
            tbody.innerHTML = list.map(o => {
                const pct = calcOrderPercent(o);
                return `
                <tr>
                    <td class="py-2 px-2.5 font-black">#${o.fileNo}</td>
                    <td class="py-2 px-3 text-right font-extrabold">${o.clientName}</td>
                    <td class="py-2 px-2">${window.__ajGetColorSummaryText ? window.__ajGetColorSummaryText(o) : (o.color || '-')}</td>
                    <td class="py-2 px-2">${o.flatDoors || 0}</td>
                    <td class="py-2 px-2">${o.uDoors || 0}</td>
                    <td class="py-2 px-2">${o.remF ?? 0}</td>
                    <td class="py-2 px-2">${o.remG ?? 0}</td>
                    <td class="py-2 px-2">${o.remK ?? 0}</td>
                    <td class="py-2 px-2">${o.remL ?? 0}</td>
                    <td class="py-2 px-2">-</td>
                    <td class="py-2 px-2">-</td>
                    <td class="py-2 px-2">-</td>
                    <td class="py-2 px-2">-</td>
                    <td class="py-2 px-2">-</td>
                    <td class="py-2 px-2 font-black">${pct}%</td>
                    <td class="py-2 px-2">${pct >= 100 ? 'جاهز' : 'قيد التنفيذ'}</td>
                    <td class="py-2 px-3">-</td>
                    <td class="py-2 px-3">-</td>
                    <td class="py-2 px-3">-</td>
                </tr>`;
            }).join('');
        }
    };
})();