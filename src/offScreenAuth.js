import { loginWithCustomToken, auth } from "./firebaseClient.js";
import { onAuthStateChanged } from "firebase/auth";

// Get spotify_user_id from Chrome storage
function getSpotifyUserId() {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: "GET_SPOTIFY_USER_ID" }, (response) => {
      resolve(response?.spotify_user_id);
    });
  });
}

(async () => {
    console.log("Offscreen auth started");

    const spotify_user_id = await getSpotifyUserId();
    
    if (!spotify_user_id) {
        console.error("No Spotify user ID found in storage");
        chrome.runtime.sendMessage({ type: "FIREBASE_LOGIN_FAILED", error: "No spotify_user_id" });
        return;
    }

    try {
        const user = await loginWithCustomToken(spotify_user_id);
        chrome.runtime.sendMessage({
            type: "FIREBASE_LOGIN_SUCCESS",
            uid: user.uid
        });
    } catch (err) {
        chrome.runtime.sendMessage({ type: "FIREBASE_LOGIN_FAILED", error: err.message });
    }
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
