import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInAnonymously, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, doc, setDoc, deleteDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const FIREBASE_CONFIG = {
    apiKey: "AIzaSyCamSNgU3Tj6pxf25oZmVjmGcGxdfopAKw", authDomain: "aj-production-f97b9.firebaseapp.com",
    projectId: "aj-production-f97b9", storageBucket: "aj-production-f97b9.firebasestorage.app",
    messagingSenderId: "510781622759", appId: "1:510781622759:web:874a9a687280e1fb751542", measurementId: "G-HR3DHHRD74"
};
const COLS = ['users', 'clients', 'production', 'report', 'warehouse', 'settings'];

window.__ajSetSyncStatus = (ok, txt) => {
    const t = document.getElementById('sync-tick'); if (!t) return; t.title = txt || '';
    t.className = ok ? 'w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[10px] shadow' : 'w-4 h-4 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center text-[10px]';
    t.innerHTML = ok ? '<i class="fa-solid fa-check"></i>' : '<i class="fa-solid fa-exclamation"></i>';
};

if (FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey && !FIREBASE_CONFIG.apiKey.includes('YOUR_')) {
    const app = initializeApp(FIREBASE_CONFIG), auth = getAuth(app), db = getFirestore(app);
    window.__ajSyncDoc = async (col, item) => { if (item && item.id) await setDoc(doc(db, col, String(item.id)), item, { merge: true }); };
    window.__ajRemoveDoc = async (col, id) => { if (id) await deleteDoc(doc(db, col, String(id))); };
    let started = false;
    const start = () => {
        if (started) return; started = true;
        window.__ajSetSyncStatus?.(true, 'متصل بـ Firestore - مزامنة فورية');
        COLS.forEach(col => onSnapshot(collection(db, col), async snap => {
            const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            if (col === 'users') {
                const del = docs.filter(d => window.__ajIsLegacyRemovedUser?.(d));
                if (del.length) await Promise.all(del.map(d => deleteDoc(doc(db, 'users', String(d.id)))));
                const clean = docs.filter(d => !window.__ajIsLegacyRemovedUser?.(d)), seed = window.__ajGetDefaultSeed?.();
                if (!clean.some(d => String(d.username || '').trim().toLowerCase() === 'aj') && seed?.users?.[0]) await setDoc(doc(db, 'users', 'u_aj'), seed.users[0], { merge: true });
                window.__ajApplyCloudSnapshot?.('users', clean); return;
            }
            window.__ajApplyCloudSnapshot?.(col, docs);
        }, () => window.__ajSetSyncStatus?.(false, 'تحقق من قواعد Firestore')));
    };
    onAuthStateChanged(auth, u => u ? start() : signInAnonymously(auth).catch(start));
} else window.__ajSetSyncStatus?.(false, 'أضف FIREBASE_CONFIG للمزامنة السحابية');