import { loginWithCustomToken, auth } from "./firebaseClient.js";
import { onAuthStateChanged } from "firebase/auth";

(async () => {
    console.log("Starting auth.js");
    // Get Spotify user ID from local storage
    const { spotify_user_id } = await new Promise((resolve) =>
        chrome.storage.local.get(["spotify_user_id"], resolve)
    );

    if (!spotify_user_id) {
        console.error("No Spotify user ID found in storage");
        return;
    }
    console.log("Spotify user ID found:", spotify_user_id);
    // Login to Firebase with the Spotify ID
    try {
        const user = await loginWithCustomToken(spotify_user_id);
        chrome.storage.local.set({ firebase_uid: user.uid }, () => {
            console.log("Firebase UID saved to storage");
        });
    } catch (err) {
        console.error("Login failed", err);
    }

    // Optional: Close the auth.html tab
    //window.close();
})();

// Listens to login/logout changes
onAuthStateChanged(auth, (user) => {
    if (user) {
        chrome.storage.local.set({ firebase_uid: user.uid }, () => {
            console.log("Firebase UID refreshed in storage:", user.uid);
        });
    } else {
        chrome.storage.local.remove("firebase_uid", () => {
            console.log("User signed out — removed Firebase UID from storage");
        });
    }
});
