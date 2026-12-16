// auth-ui.js
(() => {
    const C = window.AJCfg || {};
    const S = window.AJStore || {};

    window.handleLoginSubmit = function(e) {
        if (e) e.preventDefault();
        const uEl = document.getElementById('login-username');
        const pEl = document.getElementById('login-password');
        const errEl = document.getElementById('login-error');
        if (!uEl || !pEl) return;

        const u = uEl.value.trim().toLowerCase();
        const p = pEl.value.trim();

        const matched = (C.users || []).find(acc => acc.username.toLowerCase() === u && acc.pass === p);
        if (matched || (u === 'aj' && p === 'ajaj')) {
            localStorage.setItem('aj_loggedIn', 'true');
            localStorage.setItem('aj_currentUser', matched ? matched.name : u);
            window.renderMainInterface();
        } else if (errEl) {
            errEl.textContent = 'اسم المستخدم أو كلمة المرور غير صحيحة';
            errEl.classList.remove('hidden');
        }
    };

    window.logout = function() {
        localStorage.removeItem('aj_loggedIn');
        localStorage.removeItem('aj_currentUser');
        window.renderLoginView();
    };

    window.renderLoginView = function() {
        const root = document.getElementById('app-root');
        if (!root) return;
        root.innerHTML = `
            <div class="min-h-screen flex items-center justify-center p-4 bg-slate-900">
                <div class="bg-white rounded-2xl shadow-xl w-full max-w-md p-8">
                    <div class="text-center mb-6">
                        <div class="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-600 text-white text-2xl font-black mb-3">AJ</div>
                        <h1 class="text-2xl font-bold text-slate-800">نظام متابعة الإنتاج</h1>
                        <p class="text-sm text-slate-500 mt-1">تسجيل الدخول لإدارة خطوط الإنتاج</p>
                    </div>
                    <form onsubmit="handleLoginSubmit(event)" class="space-y-4">
                        <div>
                            <label class="block text-sm font-bold text-slate-700 mb-1">اسم المستخدم</label>
                            <input id="login-username" type="text" required placeholder="aj" class="w-full px-4 py-2.5 border rounded-lg focus:ring-2 focus:ring-amber-500 outline-none" />
                        </div>
                        <div>
                            <label class="block text-sm font-bold text-slate-700 mb-1">كلمة المرور</label>
                            <input id="login-password" type="password" required placeholder="••••" class="w-full px-4 py-2.5 border rounded-lg focus:ring-2 focus:ring-amber-500 outline-none" />
                        </div>
                        <p id="login-error" class="hidden text-red-600 text-xs font-bold text-center"></p>
                        <button type="submit" class="w-full py-3 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg transition">
                            دخول النظام
                        </button>
                    </form>
                </div>
            </div>
        `;
    };

    window.handleNewOrder = function(e) {
        e.preventDefault();
        const fileNo = document.getElementById('new-fileNo').value;
        const customerName = document.getElementById('new-customer').value;
        const doorColor = document.getElementById('new-color').value;
        const flatDoors = document.getElementById('new-flat').value;
        const uDoors = document.getElementById('new-u').value;

        S.addOrder({ fileNo, customerName, doorColor, flatDoors, uDoors });
        window.renderMainInterface();
    };

    window.quickAdvance = function(orderId, fromStage, toStage) {
        const inp = document.getElementById(`qty_${orderId}_${fromStage}`);
        const qty = inp ? parseInt(inp.value, 10) : 1;
        if (S.moveStage(orderId, fromStage, toStage, qty)) {
            window.renderMainInterface();
        }
    };

    window.renderMainInterface = function() {
        const root = document.getElementById('app-root');
        if (!root) return;
        const user = localStorage.getItem('aj_currentUser') || 'AJ';
        const orders = S.orders || [];

        const cardsHtml = orders.length === 0
            ? `<div class="col-span-full text-center py-12 bg-white rounded-xl border text-slate-400">لا توجد طلبات حالياً. أضف طلباً جديداً من الأعلى.</div>`
            : orders.map(o => {
                const stats = S.calcStrictStats(o);
                return `
                    <div class="bg-white rounded-xl shadow-sm border p-4 flex flex-col justify-between">
                        <div>
                            <div class="flex justify-between items-start border-b pb-2 mb-3">
                                <div>
                                    <span class="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">ملف #${o.fileNo}</span>
                                    <h3 class="text-base font-bold text-slate-800 mt-1">${o.customerName}</h3>
                                </div>
                                <span class="text-xs font-bold px-2 py-1 bg-slate-100 rounded">الإجمالي: ${stats.tot}</span>
                            </div>
                            <div class="mb-4">
                                <div class="flex justify-between text-xs mb-1">
                                    <span class="text-slate-500">نسبة الإنجاز</span>
                                    <span class="font-bold">${stats.pct}%</span>
                                </div>
                                <div class="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                                    <div class="${stats.done ? 'bg-emerald-600' : 'bg-amber-600'} h-2" style="width:${stats.pct}%"></div>
                                </div>
                            </div>
                            <div class="space-y-2 text-xs">
                                ${renderStageLine(o.id, 'منشار', o.remF, 'remF', o.flatDoors > 0 ? 'remH' : 'remI')}
                                ${o.flatDoors > 0 ? renderStageLine(o.id, 'شريدنج (فلات)', o.remH, 'remH', 'remI') : ''}
                                ${renderStageLine(o.id, 'سنفرة', o.remI, 'remI', 'remJ')}
                                ${renderStageLine(o.id, 'تلبيس', o.remJ, 'remJ', 'remN')}
                                <div class="p-2 bg-amber-50 border border-amber-200 rounded flex justify-between font-bold text-amber-900">
                                    <span>حلق: ${o.remK || 0}</span>
                                    <span>برواز: ${o.remL || 0}</span>
                                </div>
                                ${renderStageLine(o.id, 'تشييك جاهز', o.remN, 'remN', null)}
                            </div>
                        </div>
                        <div class="mt-4 pt-2 border-t flex justify-between items-center text-xs text-slate-500">
                            <span>اللون: ${o.doorColor}</span>
                            <button onclick="AJStore.deleteOrder('${o.id}')" class="text-red-600 hover:underline font-bold">حذف</button>
                        </div>
                    </div>
                `;
            }).join('');

        root.innerHTML = `
            <header class="bg-slate-900 text-white px-6 py-4 flex justify-between items-center shadow">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 bg-amber-600 rounded-lg flex items-center justify-center font-black text-lg">AJ</div>
                    <div>
                        <h1 class="font-bold text-lg">نظام متابعة الإنتاج</h1>
                        <p class="text-xs text-slate-400">إدارة خطوط التصنيع والأبواب</p>
                    </div>
                </div>
                <div class="flex items-center gap-4">
                    <span class="text-xs bg-slate-800 px-3 py-1.5 rounded-full">المستخدم: ${user}</span>
                    <button onclick="logout()" class="bg-red-600 hover:bg-red-700 px-3 py-1.5 rounded-lg text-xs font-bold">خروج</button>
                </div>
            </header>

            <main class="max-w-7xl mx-auto p-4 space-y-6">
                <form onsubmit="handleNewOrder(event)" class="bg-white p-4 rounded-xl shadow-sm border grid grid-cols-2 md:grid-cols-6 gap-3 items-end">
                    <div>
                        <label class="block text-xs font-bold mb-1">رقم الملف</label>
                        <input id="new-fileNo" required placeholder="1024" class="w-full px-3 py-2 border rounded-lg text-sm" />
                    </div>
                    <div>
                        <label class="block text-xs font-bold mb-1">اسم العميل</label>
                        <input id="new-customer" required placeholder="اسم العميل" class="w-full px-3 py-2 border rounded-lg text-sm" />
                    </div>
                    <div>
                        <label class="block text-xs font-bold mb-1">اللون</label>
                        <input id="new-color" value="أبيض" class="w-full px-3 py-2 border rounded-lg text-sm" />
                    </div>
                    <div>
                        <label class="block text-xs font-bold mb-1">أبواب فلات</label>
                        <input id="new-flat" type="number" min="0" value="0" class="w-full px-3 py-2 border rounded-lg text-sm" />
                    </div>
                    <div>
                        <label class="block text-xs font-bold mb-1">أبواب U</label>
                        <input id="new-u" type="number" min="0" value="0" class="w-full px-3 py-2 border rounded-lg text-sm" />
                    </div>
                    <button type="submit" class="bg-amber-600 hover:bg-amber-700 text-white font-bold py-2 px-4 rounded-lg text-sm">
                        + إضافة طلب
                    </button>
                </form>

                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    ${cardsHtml}
                </div>
            </main>
        `;
    };

    function renderStageLine(orderId, label, count, stageKey, nextKey) {
        const qty = Number(count) || 0;
        const actionBtn = (nextKey && qty > 0)
            ? `<div class="flex items-center gap-1">
                <input id="qty_${orderId}_${stageKey}" type="number" min="1" max="${qty}" value="${qty}" class="w-12 px-1 py-0.5 border rounded text-center font-mono" />
                <button onclick="quickAdvance('${orderId}', '${stageKey}', '${nextKey}')" class="px-2 py-0.5 bg-blue-600 text-white rounded hover:bg-blue-700">نقل ←</button>
               </div>`
            : '';
        return `
            <div class="flex justify-between items-center py-1 border-b border-slate-100">
                <span class="font-medium text-slate-700">${label}: <strong class="font-mono text-slate-900">${qty}</strong></span>
                ${actionBtn}
            </div>
        `;
    }

    // Boot application immediately
    function boot() {
        if (localStorage.getItem('aj_loggedIn') === 'true') {
            window.renderMainInterface();
        } else {
            window.renderLoginView();
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
