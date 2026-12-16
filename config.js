// config.js
(() => {
    window.AJCfg = {
        adminUser: 'aj',
        adminUserPass: 'ajaj',
        stageKeys: ['remF', 'remH', 'remI', 'remJ', 'remK', 'remL', 'remN'],
        stages: {
            remF: { title: 'منشار (Sawing)', next: 'remH' },
            remH: { title: 'شریڈنگ (Shredding)', next: 'remI' },
            remI: { title: 'سنفرہ (Sanding)', next: 'remJ' },
            remJ: { title: 'تل ویس (Skinning)', next: 'remK' },
            remK: { title: 'حلق (Haluq)', next: 'remL' },
            remL: { title: 'برواز (Barwaz)', next: 'remN' },
            remN: { title: 'تشییک (Check)', next: null }
        }
    };
})();
