

import { initializeApp }       from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth }             from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { initializeFirestore,persistentLocalCache, persistentMultipleTabManager} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ── YOUR FIREBASE CONFIG ──────────────────────────
const firebaseConfig = {
  apiKey:            "AIzaSyBvyubNW9FEuBWBb_Ep4JQ8VAhkHW-qLsc",
  authDomain:        "diaryapp-2eae9.firebaseapp.com",
  projectId:         "diaryapp-2eae9",
  storageBucket:     "diaryapp-2eae9.firebasestorage.app",
  messagingSenderId: "16096638828",
  appId:             "G-BFX4SN2CQ9"
};

// ── INITIALISE ────────────────────────────────────
const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

// initializeFirestore with persistentLocalCache replaces the deprecated
// enableIndexedDbPersistence() call. This gives offline support AND
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager()
  })
});
