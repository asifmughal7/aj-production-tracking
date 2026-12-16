/**
 * AJ Production Tracking System - Complete State & Engine
 */
(() => {
    const C = window.AJCfg;
    const S = window.AJStore = window.AJStore || {};

    // ==========================================
    // 1. DATA SYNCHRONIZATION (Login Support)
    // ==========================================
    S.synclusers = function(list) {
        const m = new Map();
        (list || []).forEach(r => {
            if (!r) return;
            const k = String(r.fileNo || '').trim() + '_' + String(r.dateStr || '').trim();
            if (m.has(k)) {
                if ((m.get(k).updated_at || 0) < (r.updated_at || 0)) {
                    m.set(k, { ...r });
                }
            } else {
                m.set(k, { ...r });
            }
        });
        return Array.from(m.values());
    };

    S.deduphepop = function(list) {
        const m = new Map();
        (list || []).forEach(r => {
            if (!r) return;
            const k = String(r.fileNo || '').trim();
            if (!k) return;
            if (m.has(k)) {
                if ((m.get(k).updated_at || 0) < (r.updated_at || 0)) {
                    m.set(k, { ...r });
                }
            } else {
                m.set(k, { ...r });
            }
        });
        return Array.from(m.values());
    };

    // ==========================================
    // 2. SEQUENTIAL WORKFLOW & DYNAMIC FRAMES
    // ==========================================
    const FLAT_PIPELINE = ['remF', 'remH', 'remI', 'remJ', 'remK', 'remL', 'remN'];
    const U_PIPELINE = ['remG', 'remI', 'remJ', 'remK', 'remL', 'remM', 'remN'];

    function calculateDynamicFrames(order) {
        const flatProgressed = Math.max(0, (order.flatDoors || 0) - (order.remJ_flat || order.remJ || 0));
        const uProgressed = Math.max(0, (order.uDoors || 0) - (order.remJ_u || order.remJ || 0));
        const activeDoors = flatProgressed + uProgressed;

        order.remK = Math.ceil(activeDoors * 2.5); // Haluq
        order.remL = Number((activeDoors * 5).toFixed(2)); // Barwaz
    }

    function executeSequentialTransition(order, sourceStage, targetStage, quantity) {
        const currentSrc = Number(order[sourceStage]) || 0;
        const currentTarget = Number(order[targetStage]) || 0;
        const moveQty = Math.min(quantity, currentSrc);

        if (moveQty <= 0) return false;

        order[sourceStage] = currentSrc - moveQty;
        order[targetStage] = currentTarget + moveQty;

        if (sourceStage === 'remJ' || targetStage === 'remJ') {
            calculateDynamicFrames(order);
        }

        return true;
    }

    function calcStrictStats(o) {
        const totalDoors = (Number(o.flatDoors) || 0) + (Number(o.uDoors) || 0);
        if (totalDoors <= 0) return { tot: 0, pct: 0, done: false, isDelayed: false };

        let flatStep = 0;
        if (o.remN <= 0) flatStep = 4;
        else if (o.remJ <= 0) flatStep = 3;
        else if (o.remI <= 0) flatStep = 2;
        else if (o.remH <= 0) flatStep = 1;

        let uStep = 0;
        if (o.remN <= 0) uStep = 4;
        else if (o.remM <= 0) uStep = 3;
        else if (o.remJ <= 0) uStep = 2;
        else if (o.remI <= 0) uStep = 1;

        const stepWeights = [0, 25, 50, 75, 100];
        const flatPct = stepWeights[flatStep] * (o.flatDoors / totalDoors);
        const uPct = stepWeights[uStep] * (o.uDoors / totalDoors);

        const pct = Math.round(flatPct + uPct);
        const done = (o.remN <= 0 && totalDoors > 0);

        return {
            tot: totalDoors,
            pct: done ? 100 : Math.min(99, pct),
            done: done,
            isDelayed: false
        };
    }

    // Expose engine to global AJStore
    S.processSequentialTransition = executeSequentialTransition;
    S.calculateDynamicFrames = calculateDynamicFrames;
    S.calcStrictStats = calcStrictStats;
})();
