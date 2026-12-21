import { loginWithCustomToken, auth } from "./firebaseClient.js";
import { onAuthStateChanged } from "firebase/auth";

// Get the Spotify access token from the background worker
function getSpotifyAccessToken() {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: "GET_SPOTIFY_ACCESS_TOKEN" }, (response) => {
      resolve(response?.accessToken);
    });
  });
}

(async () => {
    console.log("Offscreen auth started");

    const spotifyAccessToken = await getSpotifyAccessToken();
    
    if (!spotifyAccessToken) {
        console.error("No Spotify access token available");
        chrome.runtime.sendMessage({ type: "FIREBASE_LOGIN_FAILED", error: "No Spotify access token" });
        return;
    }

    try {
        const user = await loginWithCustomToken(spotifyAccessToken);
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
