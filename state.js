/**
 * AJ Production Tracking System - Dynamic Workflow Engine
 */
(() => {
    const C = window.AJCfg, S = window.AJStore;

    // Define strict sequential pipelines
    const FLAT_PIPELINE = ['remF', 'remH', 'remI', 'remJ', 'remK', 'remL', 'remN'];
    const U_PIPELINE = ['remG', 'remI', 'remJ', 'remK', 'remL', 'remM', 'remN'];

    /**
     * Dynamically calculates dynamic frame dependencies (Haluq & Barwaz)
     * based strictly on the doors that have reached or passed skinning (remJ).
     */
    function calculateDynamicFrames(order) {
        // Assume doors that have PASSED remJ require frames.
        // We track this by the decrement from the initial pool.
        const flatProgressed = Math.max(0, order.flatDoors - (order.remJ_flat || order.remJ || 0));
        const uProgressed = Math.max(0, order.uDoors - (order.remJ_u || order.remJ || 0));
        const activeDoors = flatProgressed + uProgressed;

        order.remK = Math.ceil(activeDoors * 2.5); // Haluq
        order.remL = Number((activeDoors * 5).toFixed(2)); // Barwaz
    }

    /**
     * Executes a sequential stage transition.
     * Decrements the source stage and increments the destination stage,
     * ensuring materials flow logically without 'teleporting'.
     */
    function executeSequentialTransition(order, sourceStage, targetStage, quantity) {
        const currentSrc = Number(order[sourceStage]) || 0;
        const currentTarget = Number(order[targetStage]) || 0;
        const moveQty = Math.min(quantity, currentSrc);

        if (moveQty <= 0) return false;

        // Perform the shift
        order[sourceStage] = currentSrc - moveQty;
        order[targetStage] = currentTarget + moveQty;

        // Recalculate dynamic frames if skinning (remJ) state shifted
        if (sourceStage === 'remJ' || targetStage === 'remJ') {
            calculateDynamicFrames(order);
        }

        return true;
    }

    /**
     * Strict Percentage & Progress CalculationEngine.
     * Prevents premature 100% calculation.
     */
    function calcStrictStats(o) {
        const totalDoors = (Number(o.flatDoors) || 0) + (Number(o.uDoors) || 0);
        if (totalDoors <= 0) return { tot: 0, pct: 0, done: false, isDelayed: false };

        // Determine furthest reached stage for Flat Doors
        let flatStep = 0;
        if (o.remN <= 0) flatStep = 4; // Check done
        else if (o.remJ <= 0) flatStep = 3; // Skinning done
        else if (o.remI <= 0) flatStep = 2; // Sanding done
        else if (o.remH <= 0) flatStep = 1; // Edgebanding done

        // Determine furthest reached stage for U Doors
        let uStep = 0;
        if (o.remN <= 0) uStep = 4; // Check done
        else if (o.remM <= 0) uStep = 3; // Moudling done
        else if (o.remJ <= 0) uStep = 2; // Skinning done
        else if (o.remI <= 0) uStep = 1; // Sanding done

        // Calculate weighted percentage strictly based on stage completion
        const stepWeights = [0, 25, 50, 75, 100];
        const flatPct = stepWeights[flatStep] * (o.flatDoors / totalDoors);
        const uPct = stepWeights[uStep] * (o.uDoors / totalDoors);

        const pct = Math.round(flatPct + uPct);
        const done = (o.remN <= 0 && o.flatDoors > 0) || (o.remN <= 0 && o.uDoors > 0);

        return {
            tot: totalDoors,
            pct: done ? 100 : Math.min(99, pct), // Cap at 99% until strictly done (remN === 0)
            done: done,
            isDelayed: false
        };
    }

    // Expose the advanced engine to global AJStore
    S.processSequentialTransition = executeSequentialTransition;
    S.calculateDynamicFrames = calculateDynamicFrames;
    S.calcStrictStats = calcStrictStats;
})();
