/* חיבור ל-Firebase: כניסה אנונימית ושמירת תוצאות ב-Firestore.
   הגדרות האפליקציה ציבוריות מטבען. ההגנה על הנתונים נעשית ב-firestore.rules. */
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  limit,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyD_W8XHNvYNAJFUYEze-YERuuegEdTTa2Y",
  authDomain: "dodge-game-88104.firebaseapp.com",
  projectId: "dodge-game-88104",
  storageBucket: "dodge-game-88104.firebasestorage.app",
  messagingSenderId: "521635712323",
  appId: "1:521635712323:web:30508c9c072ea76a3933f6",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

/* מחכה לכניסה אנונימית ומחזיר את המשתמש (פעם אחת בלבד) */
let userPromise = null;
export function ensureUser() {
  if (!userPromise) {
    userPromise = new Promise((resolve, reject) => {
      onAuthStateChanged(auth, (user) => user && resolve(user), reject);
      if (!auth.currentUser) signInAnonymously(auth).catch(reject);
    });
    userPromise.catch(() => { userPromise = null; });
  }
  return userPromise;
}

/* שומר תוצאה: uid, כינוי, זמן וחותמת זמן בלבד – בלי מידע אישי */
export async function saveScore(nickname, time) {
  const user = await ensureUser();
  await addDoc(collection(db, "scores"), {
    uid: user.uid,
    nickname,
    time,
    createdAt: serverTimestamp(),
  });
}

/* 10 התוצאות הטובות ביותר, תוצאה אחת לכל שחקן (הטובה ביותר שלו) */
export async function loadTopScores() {
  await ensureUser();
  const q = query(collection(db, "scores"), orderBy("time", "desc"), limit(50));
  const snap = await getDocs(q);
  const bestByUid = new Map();
  snap.forEach((doc) => {
    const d = doc.data();
    if (!bestByUid.has(d.uid)) bestByUid.set(d.uid, { uid: d.uid, nickname: d.nickname, time: d.time });
  });
  return [...bestByUid.values()].slice(0, 10);
}

export { db, auth };
