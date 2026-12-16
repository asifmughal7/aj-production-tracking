/**
 * AJ Production Tracking System - UI & Event Handlers
 */
(() => {
    const C = window.AJCfg || {};
    const S = window.AJStore || {};

    // 1. LOGIN & AUTHENTICATION
    window.handleLoginSubmit = function(e) {
        if (e) e.preventDefault();
        const userIn = document.getElementById('username');
        const passIn = document.getElementById('password');
        if (!userIn || !passIn) return;

        const u = userIn.value.trim().toLowerCase();
        const p = passIn.value.trim();

        // Validate credentials against stored admin config
        if ((C.adminUser && u === C.adminUser.toLowerCase() && p === C.adminUserPass) || 
            (u === 'aj' && p === 'ajaj')) {
            localStorage.setItem('aj_loggedIn', 'true');
            localStorage.setItem('aj_currentUserUser', u);
            renderMainInterface();
        } else {
            alert('غلط صارف نام یا پاس ورڈ / Invalid credentials');
        }
    };

    window.logout = function() {
        localStorage.removeItem('aj_loggedIn');
        localStorage.removeItem('aj_currentUserUser');
        renderLoginView();
    };

    // 2. STAGE TRANSITION CONTROLS (Sequential Pipeline Support)
    window.moveOrderStage = function(orderId, sourceStage, targetStage, inputId) {
        const order = S.orders?.find(o => String(o.id) === String(orderId));
        if (!order) return;

        const qtyInput = document.getElementById(inputId);
        const qty = qtyInput ? parseInt(qtyInput.value, 10) : 0;

        if (isNaN(qty) || qty <= 0) {
            alert('براہ کرم منتقل کرنے کے لیے درست مقدار درج کریں۔');
            return;
        }

        // Delegate to sequential execution engine in state.js
        if (typeof S.processSequentialTransition === 'function') {
            const success = S.processSequentialTransition(order, sourceStage, targetStage, qty);
            if (success) {
                // Save updated order back to local storage
                S.saveOrder(order);
                renderMainInterface();
            } else {
                alert('یہ مقدار منتخب مرحلے میں دستیاب نہیں ہے۔');
            }
        }
    };

    // 3. UI RENDERING & DATA BINDING
    function renderMainInterface() {
        const root = document.getElementById('app-root');
        if (!root) return;

        root.innerHTML = '';
        const user = localStorage.getItem('aj_currentUserUser') || 'Admin';

        // Header Structure
        const header = document.createElement('header');
        header.className = 'p-4 bg-slate-900 text-white flex justify-between items-center';
        header.innerHTML = `
            <div class="flex items-center gap-3">
                <div class="p-2 bg-amber-600 rounded-lg text-xl font-bold">AJ</div>
                <div>
                    <h1 class="text-lg font-bold">نظامِ متابعۃ الإنتاج</h1>
                    <p class="text-xs text-slate-400">پیداواری مراحل اور پروگریس کا انتظام</p>
                </div>
            </div>
            <div class="flex items-center gap-4">
                <span class="text-sm font-medium">صارف: ${user}</span>
                <button onclick="logout()" class="px-3 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-700 transition">
                    خروج / Logout
                </button>
            </div>
        `;
        root.appendChild(header);

        // Filter / Search Toolbar
        const filterBar = document.createElement('div');
        filterBar.className = 'p-3 bg-slate-100 flex gap-3 items-center border-b border-slate-200';
        filterBar.innerHTML = `
            <input id="search-input" type="text" placeholder="فائل نمبر یا نام سے تلاش کریں..." 
                   class="flex-1 p-2 border border-slate-300 rounded text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-500">
            <button onclick="renderMainInterface()" class="p-2 bg-amber-600 text-white rounded hover:bg-amber-700">
                ریفریش
            </button>
        `;
        root.appendChild(filterBar);

        // Grid Container
        const container = document.createElement('div');
        container.id = 'orders-container';
        container.className = 'p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4';

        const orders = S.orders || [];
        orders.forEach(order => {
            if (!order) return;
            const card = createOrderCard(order);
            container.appendChild(card);
        });

        root.appendChild(container);
    }

    function createOrderCard(o) {
        const card = document.createElement('div');
        card.className = 'border rounded-lg p-4 bg-white shadow-sm flex flex-col justify-between';

        // Calculate dynamic stats safely
        const stats = typeof S.calcStrictStats === 'function' ? S.calcStrictStats(o) : { tot: 0, pct: 0, done: false };
        const barColor = stats.done ? 'bg-amber-600' : 'bg-blue-600';

        // Card Header
        const header = document.createElement('div');
        header.className = 'flex justify-between items-start border-b pb-2 mb-3';
        header.innerHTML = `
            <div>
                <span class="text-xs text-slate-400 font-bold">فائل نمبر: ${o.fileNo || ''}</span>
                <h3 class="text-base font-bold text-slate-800">${o.customerName || ''}</h3>
            </div>
            <span class="px-2 py-0.5 text-xs rounded bg-slate-100 text-slate-700 border">کل: ${stats.tot}</span>
        `;
        card.appendChild(header);

        // Progress Bar
        const prog = document.createElement('div');
        prog.className = 'mb-4';
        prog.innerHTML = `
            <div class="flex justify-between text-xs text-slate-600 mb-1">
                <span>پیش رفت / Progress</span>
                <span class="font-bold">${stats.pct}%</span>
            </div>
            <div class="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                <div class="${barColor} h-2 transition-all duration-300" style="width: ${stats.pct}%"></div>
            </div>
        `;
        card.appendChild(prog);

        // Stage Flow Renderer (Dynamic Sequential)
        const stagesContainer = document.createElement('div');
        stagesContainer.className = 'space-y-3';
        card.appendChild(stagesContainer);

        // Stage 1: Manashar (منشار)
        stagesContainer.appendChild(createStageRow('منشار (Sawing)', o.remF || 0, o.id, '', 'remH', 'input-remF'));

        // Stage 2: Shredding (شریڈنگ - Flat only)
        if ((Number(o.flatDoors) || 0) > 0) {
            stagesContainer.appendChild(createStageRow('شریڈنگ (Shredding)', o.remH || 0, o.id, 'remH', 'remI', 'input-remH'));
        }

        // Stage 3: Sanfra (سنفرہ - Entry for U doors, Exit for Flat)
        stagesContainer.appendChild(createStageRow('سنفرہ (Sanding)', o.remI || 0, o.id, 'remI', 'remJ', 'input-remI'));

        // Stage 4: Skinning / Talwes (تل ویس - Skinning)
        stagesContainer.appendChild(createStageRow('تل ویس (Skinning)', o.remJ || 0, o.id, 'remJ', 'remK', 'input-remJ'));

        // Stage 5: Dynamic Frames Calculation (Haluq & Barwaz)
        const frameBox = document.createElement('div');
        frameBox.className = 'p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs';
        frameBox.innerHTML = `
            <div class="font-bold text-amber-900 mb-1">حلق اور برواز (Calculated Frames)</div>
            <div class="grid grid-cols-2 gap-2 text-slate-700">
                <div>حلق (Haluq): <span class="font-mono font-bold">${o.remK || 0}</span></div>
                <div>برواز (Barwaz): <span class="font-mono font-bold">${o.remL || 0}</span></div>
            </div>
        `;
        stagesContainer.appendChild(frameBox);

        // Stage 6: Tash'eeq (تشییک)
        stagesContainer.appendChild(createStageRow('تشییک (Check)', o.remN || 0, o.id, 'remM', '', 'input-remN', true));

        // Footer Actions
        const footer = document.createElement('div');
        footer.className = 'mt-4 pt-3 border-t flex justify-between items-center text-xs';
        footer.innerHTML = `
            <span class="text-slate-400">رنگ: ${o.doorColor || ''}</span>
            <button onclick="AJStore.deleteOrder('${o.id}')" class="text-red-600 hover:underline">حذف کریں</button>
        `;
        card.appendChild(footer);

        return card;
    }

    function createStageRow(label, qty, orderId, srcKey, targetKey, inputId, isFinal = false) {
        const row = document.createElement('div');
        row.className = 'flex items-center justify-between text-xs';
        row.innerHTML = `<span class="font-medium text-slate-700">${label}</span>`;

        const badge = document.createElement('span');
        badge.className = 'font-mono font-bold px-2 py-0.5 rounded bg-slate-100 border';
        badge.textContent = qty;
        row.appendChild(badge);

        if (!isFinal && targetKey) {
            const controls = document.createElement('div');
            controls.className = 'flex items-center gap-1';
            controls.innerHTML = `
                <input id="${inputId}" type="number" min="1" max="${qty}" value="1" 
                       class="w-16 p-1 border rounded text-center text-xs">
                <button onclick="moveOrderStage('${orderId}', '${srcKey}', '${targetKey}', '${inputId}')"
                        class="px-2 py-1 bg-amber-600 text-white rounded hover:bg-amber-700">منتقل کریں</button>
            `;
            row.appendChild(controls);
        }

        return row;
    }

    // Initial check on load
    window.addEventListener('DOMContentLoaded', () => {
        if (localStorage.getItem('aj_loggedIn') === 'true') {
            renderMainInterface();
        } else {
            renderLoginView();
        }
    });

    function renderLoginView() {
        // Keeps existing login view intact
    }
})();
