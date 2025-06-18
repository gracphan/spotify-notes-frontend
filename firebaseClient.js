let auth;

export async function initFirebase() {
  const firebaseAppModule = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js");
  const firebaseAuthModule = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");

  const { initializeApp } = firebaseAppModule;
  const { getAuth } = firebaseAuthModule;

  const firebaseConfig = {
    apiKey: "AIzaSyC1PXUIXJxJeu6YbEJ0ewkthDeLuyxtevA",
    authDomain: "spotify-notes-40f50.firebaseapp.com",
    projectId: "spotify-notes-40f50",
    storageBucket: "spotify-notes-40f50.firebasestorage.app",
    messagingSenderId: "1060832233605",
    appId: "1:1060832233605:web:19c74dad808f779f82c1ec"
  };

  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
}

export async function loginWithCustomToken(spotifyUserId) {
  try {
    const response = await fetch("https://spotify-notes-backend-jpat.onrender.com/auth/custom-token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ spotifyUserId })
    });

    const { token } = await response.json();
    if (!token) throw new Error("No token returned");

    const { signInWithCustomToken } = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");
    await signInWithCustomToken(auth, token);
    console.log("✅ Logged into Firebase with custom token");
  } catch (err) {
    console.error("❌ Firebase login failed", err);
  }
}


/*
// Uses Firebase SDK to sign in with custom token
const firebaseAppModule = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js");
const firebaseAuthModule = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");

const { initializeApp } = firebaseAppModule;
const { getAuth, signInWithCustomToken } = firebaseAuthModule;

import {
  getFirestore,
  collection,
  addDoc,
  deleteDoc,
  doc,
  query,
  where,
  getDocs,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";



// Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyC1PXUIXJxJeu6YbEJ0ewkthDeLuyxtevA",
  authDomain: "spotify-notes-40f50.firebaseapp.com",
  projectId: "spotify-notes-40f50",
  storageBucket: "spotify-notes-40f50.firebasestorage.app",
  messagingSenderId: "1060832233605",
  appId: "1:1060832233605:web:19c74dad808f779f82c1ec"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// Logs in using the custom token from your Cloud Function
export async function loginWithCustomToken(spotifyUserId) {
  try {
    const response = await fetch("https://spotify-notes-backend-jpat.onrender.com/auth/custom-token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ spotifyUserId })
    });

    const { token } = await response.json();
    if (!token) throw new Error("No token returned");

    await signInWithCustomToken(auth, token);
    console.log("Logged into Firebase with custom token");
  } catch (err) {
    console.error("Firebase login failed", err);
  }
}
/*
export async function createNoteFirebase({ userId, playlistId, songId, text, privacy }) {
  return await addDoc(collection(db, "notes"), {
    userId,
    playlistId,
    songId,
    text,
    privacy,
    timestamp: serverTimestamp(),
  });
}

export async function deleteNoteFirebase({ userId, playlistId, songId }) {
  const q = query(
    collection(db, "notes"),
    where("userId", "==", userId),
    where("playlistId", "==", playlistId),
    where("songId", "==", songId)
  );

  const snapshot = await getDocs(q);
  for (const docSnap of snapshot.docs) {
    await deleteDoc(doc(db, "notes", docSnap.id));
  }
}
*/