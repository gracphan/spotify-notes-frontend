import { loginWithCustomToken, initFirebase } from "./firebaseClient.js";

(async () => {
  await initFirebase();

  // Try to get Spotify user ID from local storage
  const { spotify_user_id } = await new Promise((resolve) =>
    chrome.storage.local.get(["spotify_user_id"], resolve)
  );

  if (!spotify_user_id) {
    console.error("No Spotify user ID found in storage");
    return;
  }

  // Login to Firebase with the Spotify ID
  await loginWithCustomToken(spotify_user_id);

  // Optional: Close the auth.html tab
  window.close();
})();
