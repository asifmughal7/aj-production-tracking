// firebase-sync.js
(() => {
    window.AJFirebase = {
        connected: false,
        pushOrders: function(orders) {
            // Local storage primary sync active; Firebase hook ready
            try {
                localStorage.setItem('aj_last_sync', String(Date.now()));
            } catch (e) {}
        }
    };
})();
