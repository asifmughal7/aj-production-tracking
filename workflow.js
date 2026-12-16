// workflow.js
(() => {
    const S = window.AJStore = window.AJStore || {};

    S.calculateDynamicFrames = function(order) {
        const flatProgressed = Math.max(0, (order.flatDoors || 0) - (Number(order.remJ_flat) || 0));
        const uProgressed = Math.max(0, (order.uDoors || 0) - (Number(order.remJ_u) || 0));
        const activeDoors = flatProgressed + uProgressed;

        order.remK = Math.ceil(activeDoors * 2.5);
        order.remL = Number((activeDoors * 5).toFixed(2));
    };

    S.processSequentialTransition = function(order, sourceStage, targetStage, quantity) {
        const currentSrc = Number(order[sourceStage]) || 0;
        const currentTarget = Number(order[targetStage]) || 0;
        const moveQty = Math.min(quantity, currentSrc);

        if (moveQty <= 0) return false;

        order[sourceStage] = currentSrc - moveQty;
        order[targetStage] = currentTarget + moveQty;

        if (targetStage === 'remJ') {
            if (sourceStage === 'remI') {
                order.remJ_flat = (Number(order.remJ_flat) || 0) + moveQty;
            } else if (sourceStage === 'remG') {
                order.remJ_u = (Number(order.remJ_u) || 0) + moveQty;
            }
            S.calculateDynamicFrames(order);
        }

        return true;
    };

    S.calcStrictStats = function(o) {
        const totalDoors = (Number(o.flatDoors) || 0) + (Number(o.uDoors) || 0);
        if (totalDoors <= 0) return { tot: 0, pct: 0, done: false };

        let flatStep = 0;
        if (o.remN > 0) flatStep = 4;
        else if (o.remJ > 0) flatStep = 3;
        else if (o.remI > 0) flatStep = 2;
        else if (o.remH > 0) flatStep = 1;

        let uStep = 0;
        if (o.remN > 0) uStep = 4;
        else if (o.remM > 0) uStep = 3;
        else if (o.remJ > 0) uStep = 2;
        else if (o.remI > 0) uStep = 1;

        const stepWeights = [0, 25, 50, 75, 100];
        const flatPct = stepWeights[flatStep] * (o.flatDoors / totalDoors);
        const uPct = stepWeights[uStep] * (o.uDoors / totalDoors);

        const pct = Math.round(flatPct + uPct);
        const done = (o.remN > 0);

        return {
            tot: totalDoors,
            pct: done ? 100 : Math.min(99, pct),
            done: done
        };
    };
})();
