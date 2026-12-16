import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
    getFirestore,
    collection,
    doc,
    setDoc,
    deleteDoc,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// جب آپ ٹیسٹنگ کے لیے اپنا Firebase کنفیگ لگائیں تو نیچے اپنی تفصیلات ڈال دیں
const FIREBASE_CONFIG = {
    apiKey: "",
    authDomain: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: ""
};

const COLLECTIONS = ['users', 'clients', 'production', 'report', 'warehouse'];

function setSyncStatus(ok, titleText) {
    const tick = document.getElementById('sync-tick');
    if (!tick) return;
    tick.title = titleText || '';
    if (ok) {
        tick.className = 'w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center text-[10px]';
        tick.innerHTML = '<i class="fa-solid fa-check"></i>';
    } else {
        tick.className = 'w-4 h-4 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center text-[10px]';
        tick.innerHTML = '<i class="fa-solid fa-exclamation"></i>';
    }
}

let db = null;

if (FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId) {
    try {
        const app = initializeApp(FIREBASE_CONFIG);
        db = getFirestore(app);

        window.__ajRegisterCloudSync(async (op, colName, payload) => {
            if (!db || !COLLECTIONS.includes(colName) || !payload?.id) return;
            const ref = doc(db, colName, String(payload.id));
            if (op === 'upsert') {
                await setDoc(ref, payload, { merge: true });
            } else if (op === 'delete') {
                await deleteDoc(ref);
            }
        });

        COLLECTIONS.forEach(colName => {
            onSnapshot(collection(db, colName), (snap) => {
                const items = [];
                snap.forEach(d => items.push({ id: d.id, ...d.data() }));
                if (items.length || colName !== 'users') {
                    window.__ajState[colName] = items;
                    window.__ajSaveStateLocal?.();
                    window.renderAll?.();
                }
                setSyncStatus(true, 'متصل بـ Firebase');
            }, () => {
                setSyncStatus(false, 'خطأ في مزامنة Firebase');
            });
        });
    } catch (_) {
        setSyncStatus(false, 'العمل محلي بدون اتصال سحابي');
    }
} else {
    setSyncStatus(false, 'العمل محلي - أضف بيانات Firebase في cloud.js');
}

// محفوظ سیشن بحال کریں اگر موجود ہو
try {
    const savedSess = JSON.parse(localStorage.getItem('aj_prod_tracker_v2_session') || 'null');
    if (savedSess && savedSess.username) {
        window.__ajInitSessionUI?.(savedSess);
    }
} catch (_) {}