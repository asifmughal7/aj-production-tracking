import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInAnonymously, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
    getFirestore, collection, doc, setDoc, deleteDoc, onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const FIREBASE_CONFIG = {
    apiKey: "AIzaSyCamSNgU3Tj6pxf25oZmVjmGcGxdfopAKw",
    authDomain: "aj-production-f97b9.firebaseapp.com",
    projectId: "aj-production-f97b9",
    storageBucket: "aj-production-f97b9.firebasestorage.app",
    messagingSenderId: "510781622759",
    appId: "1:510781622759:web:874a9a687280e1fb751542",
    measurementId: "G-HR3DHHRD74"
};

const COLS = ['users', 'clients', 'production', 'report', 'warehouse', 'settings'];

if (FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey && !FIREBASE_CONFIG.apiKey.includes('YOUR_')) {
    const app = initializeApp(FIREBASE_CONFIG);
    const auth = getAuth(app);
    const db = getFirestore(app);

    window.__ajSyncDoc = async function (colName, item) {
        if (!item || !item.id) return;
        await setDoc(doc(db, colName, String(item.id)), item, { merge: true });
    };

    window.__ajRemoveDoc = async function (colName, id) {
        if (!id) return;
        await deleteDoc(doc(db, colName, String(id)));
    };

    let listenersStarted = false;
    function startListeners() {
        if (listenersStarted) return;
        listenersStarted = true;
        window.__ajSetSyncStatus?.(true, 'متصل بـ Firestore - مزامنة فورية');
        COLS.forEach(colName => {
            onSnapshot(collection(db, colName), async snap => {
                const seed = window.__ajGetDefaultSeed?.();
                if (colName === 'users') {
                    const existingDocs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                    const toDelete = existingDocs.filter(d => window.__ajIsLegacyRemovedUser?.(d));
                    if (toDelete.length > 0) {
                        await Promise.all(toDelete.map(d => deleteDoc(doc(db, 'users', String(d.id)))));
                    }
                    const cleanDocs = existingDocs.filter(d => !window.__ajIsLegacyRemovedUser?.(d));
                    const ajDoc = cleanDocs.find(d => String(d.username || '').trim().toLowerCase() === 'aj');
                    if (!ajDoc && seed && Array.isArray(seed.users) && seed.users[0]) {
                        await setDoc(doc(db, 'users', 'u_aj'), seed.users[0], { merge: true });
                    }
                    window.__ajApplyCloudSnapshot?.('users', cleanDocs);
                    return;
                }
                const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                window.__ajApplyCloudSnapshot?.(colName, docs);
            }, () => {
                window.__ajSetSyncStatus?.(false, 'تحقق من قواعد Firestore');
            });
        });
    }

    onAuthStateChanged(auth, user => {
        if (user) {
            startListeners();
        } else {
            signInAnonymously(auth).catch(() => {
                startListeners();
            });
        }
    });
} else {
    window.__ajSetSyncStatus?.(false, 'أضف FIREBASE_CONFIG للمزامنة السحابية');
}