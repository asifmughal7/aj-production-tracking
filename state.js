// state.js
(() => {
    const C = window.AJCfg || {};
    const S = window.AJStore = window.AJStore || {};

    S.orders = JSON.parse(localStorage.getItem('aj_orders_v1') || '[]');

    S.saveAll = function() {
        localStorage.setItem('aj_orders_v1', JSON.stringify(S.orders));
        if (typeof window.AJFirebase?.pushOrders === 'function') {
            window.AJFirebase.pushOrders(S.orders);
        }
    };

    S.addOrder = function(orderData) {
        const flat = Number(orderData.flatDoors) || 0;
        const u = Number(orderData.uDoors) || 0;
        const newOrder = {
            id: 'ord_' + Date.now(),
            fileNo: String(orderData.fileNo || '').trim(),
            customerName: String(orderData.customerName || '').trim(),
            doorColor: String(orderData.doorColor || 'أبيض').trim(),
            flatDoors: flat,
            uDoors: u,
            remF: flat + u, // منشار يبدأ بكل الأبواب
            remH: 0,        // شريدنج (فلات فقط)
            remI: 0,        // سنفرة
            remJ: 0,        // تلبيس
            remJ_flat: 0,
            remJ_u: 0,
            remK: 0,        // حلق (محسوب تلقائيا)
            remL: 0,        // برواز (محسوب تلقائيا)
            remN: 0,        // تشييك
            updated_at: Date.now()
        };
        S.orders.unshift(newOrder);
        S.saveAll();
        return newOrder;
    };

    S.deleteOrder = function(id) {
        if (!confirm('هل أنت متأكد من حذف هذا الطلب؟')) return;
        S.orders = S.orders.filter(o => String(o.id) !== String(id));
        S.saveAll();
        if (typeof window.renderMainInterface === 'function') window.renderMainInterface();
    };

    S.calculateDynamicFrames = function(order) {
        const passedTalwes = Number(order.remJ) || 0;
        order.remK = Math.ceil(passedTalwes * 2.5);
        order.remL = Number((passedTalwes * 5).toFixed(2));
    };

    S.moveStage = function(orderId, fromStage, toStage, qty) {
        const order = S.orders.find(o => String(o.id) === String(orderId));
        if (!order) return false;

        const avail = Number(order[fromStage]) || 0;
        const moveQty = Math.min(Number(qty) || 0, avail);
        if (moveQty <= 0) return false;

        order[fromStage] = avail - moveQty;
        order[toStage] = (Number(order[toStage]) || 0) + moveQty;
        order.updated_at = Date.now();

        if (toStage === 'remJ') {
            S.calculateDynamicFrames(order);
        }

        S.saveAll();
        return true;
    };

    S.calcStrictStats = function(o) {
        const totalDoors = (Number(o.flatDoors) || 0) + (Number(o.uDoors) || 0);
        if (totalDoors <= 0) return { tot: 0, pct: 0, done: false };

        if ((Number(o.remN) || 0) >= totalDoors) {
            return { tot: totalDoors, pct: 100, done: true };
        }

        const weights = { remF: 0.1, remH: 0.3, remI: 0.5, remJ: 0.75, remN: 1.0 };
        let earned = 0;
        earned += (Number(o.remF) || 0) * weights.remF;
        earned += (Number(o.remH) || 0) * weights.remH;
        earned += (Number(o.remI) || 0) * weights.remI;
        earned += (Number(o.remJ) || 0) * weights.remJ;
        earned += (Number(o.remN) || 0) * weights.remN;

        const pct = Math.min(99, Math.round((earned / totalDoors) * 100));
        return { tot: totalDoors, pct: pct, done: false };
    };
})();
