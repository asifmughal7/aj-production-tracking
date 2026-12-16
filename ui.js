// ui.js
(() => {
    window.renderMainInterface = function() {
        const root = document.getElementById('app-root');
        if (!root) return;
        root.innerHTML = '';
        
        const user = localStorage.getItem('aj_currentUser') || 'Admin';
        
        const header = document.createElement('header');
        header.className = 'p-4 bg-slate-900 text-white flex justify-between items-center';
        header.innerHTML = `
            <div class="flex items-center gap-3">
                <div class="p-2 bg-amber-600 rounded-lg text-xl font-bold">AJ</div>
                <div>
                    <h1 class="text-lg font-bold">نظامِ متابعۃ الإنتاج</h1>
                </div>
            </div>
            <button onclick="logout()" class="px-3 py-1 bg-red-600 text-white text-xs rounded">خروج</button>
        `;
        root.appendChild(header);

        const container = document.createElement('div');
        container.className = 'p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4';
        
        const orders = window.AJStore?.orders || [];
        orders.forEach(order => {
            if (order) container.appendChild(createOrderCard(order));
        });

        root.appendChild(container);
    };

    function createOrderCard(o) {
        const card = document.createElement('div');
        card.className = 'border rounded-lg p-4 bg-white shadow-sm flex flex-col justify-between';

        const stats = window.AJStore?.calcStrictStats ? window.AJStore.calcStrictStats(o) : { tot: 0, pct: 0 };
        
        card.innerHTML = `
            <div class="flex justify-between items-start border-b pb-2 mb-3">
                <div>
                    <span class="text-xs text-slate-400 font-bold">فائل نمبر: ${o.fileNo || ''}</span>
                    <h3 class="text-base font-bold text-slate-800">${o.customerName || ''}</h3>
                </div>
                <span class="px-2 py-0.5 text-xs rounded bg-slate-100">${stats.tot}</span>
            </div>
            <div class="mb-4">
                <div class="flex justify-between text-xs text-slate-600 mb-1">
                    <span>پیش رفت</span>
                    <span class="font-bold">${stats.pct}%</span>
                </div>
                <div class="w-full bg-slate-200 rounded-full h-2">
                    <div class="${stats.done ? 'bg-amber-600' : 'bg-blue-600'} h-2 rounded-full" style="width: ${stats.pct}%"></div>
                </div>
            </div>
            <div class="space-y-2 text-xs">
                ${createRow('منشار', o.remF || 0)}
                ${o.flatDoors > 0 ? createRow('شریڈنگ', o.remH || 0) : ''}
                ${createRow('سنفرہ', o.remI || 0)}
                ${createRow('تل ویس', o.remJ || 0)}
                <div class="p-2 bg-amber-50 rounded border border-amber-200">
                    حلق: ${o.remK || 0} | برواز: ${o.remL || 0}
                </div>
                ${createRow('تشییک', o.remN || 0)}
            </div>
        `;
        return card;
    }

    function createRow(label, qty) {
        return `
            <div class="flex justify-between items-center py-1 border-b">
                <span>${label}</span>
                <span class="font-mono font-bold px-2 py-0.5 bg-slate-100 rounded">${qty}</span>
            </div>
        `;
    }
})();
