// config.js
(() => {
    window.AJCfg = {
        appTitle: 'نظام متابعة الإنتاج - AJ',
        adminUser: 'aj',
        adminUserPass: 'ajaj',
        users: [
            { username: 'aj', pass: 'ajaj', name: 'آصف جاوید (المدير)', role: 'admin' },
            { username: 'admin', pass: '1234', name: 'مشرف الإنتاج', role: 'admin' },
            { username: 'worker', pass: '1234', name: 'فني خط الإنتاج', role: 'worker' }
        ],
        stageKeys: ['remF', 'remH', 'remI', 'remJ', 'remK', 'remL', 'remN'],
        stages: {
            remF: { title: 'منشار (Sawing)', next: 'remH' },
            remH: { title: 'شريدنج (Shredding)', next: 'remI' },
            remI: { title: 'سنفرة (Sanding)', next: 'remJ' },
            remJ: { title: 'تلبيس (Skinning)', next: 'remK' },
            remK: { title: 'حلق (Haluq)', next: 'remL' },
            remL: { title: 'برواز (Barwaz)', next: 'remN' },
            remN: { title: 'تشييك نهائي (Check)', next: null }
        }
    };
})();
