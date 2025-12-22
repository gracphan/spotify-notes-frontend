import { initializeApp } from "firebase/app";
import { getAuth, signInWithCustomToken } from "firebase/auth";

const firebaseConfig = {
    apiKey: "AIzaSyC1PXUIXJxJeu6YbEJ0ewkthDeLuyxtevA",
    authDomain: "spotify-notes-40f50.firebaseapp.com",
    projectId: "spotify-notes-40f50",
    storageBucket: "spotify-notes-40f50.firebasestorage.app",
    messagingSenderId: "1060832233605",
    appId: "1:1060832233605:web:19c74dad808f779f82c1ec"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

export async function loginWithCustomToken(spotifyUserId) {
    try {
        const response = await fetch("https://spotify-notes-backend-3ovo.onrender.com/auth/custom-token", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ spotifyUserId })
        });

        console.log("Backend response status:", response.status);
        const data = await response.json();
        console.log("Backend response JSON:", data);

        const { customToken } = data;
        if (!customToken) throw new Error("No token returned");

        const userCredential = await signInWithCustomToken(auth, customToken);
        //console.log("Logged into Firebase with custom token:", userCredential.user.uid);

        return userCredential.user;
    } catch (err) {
        console.error("Firebase login failed", err);
        throw err;
    }
}

export { auth };
