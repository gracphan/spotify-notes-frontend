import { initializeApp } from "firebase/app";
import { getAuth, signInWithCustomToken } from "firebase/auth";

const firebaseConfig = {
    apiKey: "AIzaSyCmAX-OlyFG9OjdOum6SayjktemcB9H5zU",
    authDomain: "spotify-notes-extension.firebaseapp.com",
    projectId: "spotify-notes-extension",
    storageBucket: "spotify-notes-extension.firebasestorage.app",
    messagingSenderId: "297682486311",
    appId: "1:297682486311:web:56f1efc004acc09f19fa02",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

export async function loginWithCustomToken(spotifyUserId) {
    try {
        const response = await fetch("https://spotify-notes-backend-production.up.railway.app/auth/custom-token", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ spotifyUserId })
        });

        const { token } = await response.json();
        if (!token) throw new Error("No token returned");

        const userCredential = await signInWithCustomToken(auth, token);
        //console.log("Logged into Firebase with custom token:", userCredential.user.uid);

        return userCredential.user;
    } catch (err) {
        console.error("Firebase login failed", err);
        throw err;
    }
}

export { auth };
