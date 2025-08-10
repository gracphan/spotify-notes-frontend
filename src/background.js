// Description: Gets Spotify token

const clientId = "e4ae39e4f5ce4591b4330297dcfe700a";
const redirectUri = chrome.identity.getRedirectURL("auth.html");
const scope = "user-read-email playlist-read-private";

const generateRandomString = (length) => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    return Array.from(crypto.getRandomValues(new Uint8Array(length)))
        .map(x => chars[x % chars.length])
        .join('');
};

const base64encode = (str) => {
    return btoa(String.fromCharCode(...new Uint8Array(str)))
        .replace(/=+$/, "")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");
};

const sha256 = async (plain) => {
    const encoder = new TextEncoder();
    const data = encoder.encode(plain);
    return crypto.subtle.digest("SHA-256", data);
};

// Exchanges one-time auth code for access_token and refresh_token
const getSpotifyToken = async (code) => {
    const { code_verifier } = await new Promise(resolve =>
        chrome.storage.local.get(["code_verifier"], resolve)
    );

    const body = new URLSearchParams({
        client_id: clientId,
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        code_verifier
    });

    const response = await fetch("https://accounts.spotify.com/api/token", {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body
    });

    const data = await response.json();

    if (data.access_token && data.refresh_token) {
        await chrome.storage.local.set({
            access_token: data.access_token,
            refresh_token: data.refresh_token,
            token_timestamp: Date.now()
        });
    }

    return data.access_token;
};

// Uses refresh_token to get new access_token when it expires
const refreshAccessToken = async () => {
    const { refresh_token } = await new Promise(resolve =>
        chrome.storage.local.get(["refresh_token"], resolve)
    );

    if (!refresh_token) {
        console.error("No refresh token available");
        return null;
    }

    const body = new URLSearchParams({
        client_id: clientId,
        grant_type: "refresh_token",
        refresh_token
    });

    const response = await fetch("https://accounts.spotify.com/api/token", {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body
    });

    const data = await response.json();

    if (data.access_token) {
        await chrome.storage.local.set({
            access_token: data.access_token,
            token_timestamp: Date.now()
        });
        return data.access_token;
    } else {
        console.error("Failed to refresh token", data);
        return null;
    }
}

// Checks if current token is expired and refreshes if needed
const getValidAccessToken = async () => {
    const { access_token, token_timestamp } = await new Promise(resolve =>
        chrome.storage.local.get(["access_token", "token_timestamp"], resolve)
    );

    const isExpired = !access_token || (Date.now() - token_timestamp > 3600 * 1000);

    if (isExpired) {
        return await refreshAccessToken();
    }
    return access_token;
}

// Returns userId and displayName
const getUserProfile = async () => {
    const { access_token } = await new Promise(resolve =>
        chrome.storage.local.get(["access_token"], resolve)
    );

    if (!access_token) {
        console.error("No access token available");
        return null;
    }

    const response = await fetch("https://api.spotify.com/v1/me", {
        headers: { Authorization: `Bearer ${access_token}` }
    });

    const data = await response.json();

    if (response.ok) {
        const userId = data.id;
        const displayName = data.display_name;

        // Sync with backend
        try {
            const res = await fetch("https://spotify-notes-backend-production.up.railway.app/users/sync-profile", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ userId, displayName })
            });

            const data = await res.json();

            if (res.ok && data.lastFetched) {
                await chrome.storage.local.set({ last_fetched: data.lastFetched });
                console.log("Synced user profile with backend and updated lastFetched locally");
            } else {
                console.warn("Sync worked but no lastFetched returned:", data);
            }

        } catch (err) {
            console.error("Failed to sync user profile:", err);
        }
        return { userId, displayName };
    } else {
        console.error("Failed to fetch user profile", data);
        return null;
    }
};

const checkLoginStatus = () => {
    chrome.storage.local.get(["firebase_uid"], (result) => {
        const firebaseUid = result.firebase_uid;

        if (firebaseUid) {
            console.log("Firebase UID already stored");
        } else {
            console.log("Firebase UID missing — triggering Spotify auth...");
            startSpotifyAuth();
        }
    });
}

const startSpotifyAuth = async () => {
    const codeVerifier = generateRandomString(64);
    const hashed = await sha256(codeVerifier);
    const codeChallenge = base64encode(hashed);

    await chrome.storage.local.set({ code_verifier: codeVerifier });

    const authUrl = new URL("https://accounts.spotify.com/authorize");
    authUrl.search = new URLSearchParams({
        response_type: "code",
        client_id: clientId,
        scope,
        code_challenge_method: "S256",
        code_challenge: codeChallenge,
        redirect_uri: redirectUri
    }).toString();

    chrome.identity.launchWebAuthFlow(
        { url: authUrl.toString(), interactive: true },
        async (redirectUrl) => {
            if (chrome.runtime.lastError || !redirectUrl) {
                console.error("Auth failed", chrome.runtime.lastError);
                return;
            }

            const url = new URL(redirectUrl);
            const code = url.searchParams.get("code");

            if (!code) {
                console.error("No auth code found");
                return;
            }

            const token = await getSpotifyToken(code);
            if (!token) return;

            const userProfile = await getUserProfile();
            if (userProfile) {
                await chrome.storage.local.set({
                    spotify_user_id: userProfile.userId,
                    spotify_display_name: userProfile.displayName
                });
                console.log("Stored Spotify user profile");

                // Redirect to auth.html to complete Firebase login
                chrome.tabs.create({ url: chrome.runtime.getURL("auth.html") });
            } else {
                console.error("Failed to get Spotify user profile");
            }
        }
    );
};

// Entry point
checkLoginStatus();

// Backend endpoint to save, delete, fetch note
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === "saveNote") {
        fetch("https://spotify-notes-backend-production.up.railway.app/notes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(message.data),
        })
            .then((res) => res.json())
            .then((data) => sendResponse({ success: true, data }))
            .catch((err) => sendResponse({ success: false, error: err.message }));

        return true; // tells Chrome this is an async response
    }

    if (message.action === "fetchNote") {
        const { userId, playlistId, songId } = message;

        fetch(`https://spotify-notes-backend-production.up.railway.app/notes/${userId}/${playlistId}/${songId}`)
            .then((res) => res.json())
            .then((data) => sendResponse({ success: true, data }))
            .catch((err) => sendResponse({ success: false, error: err.message }));

        return true;
    }

    if (message.action === "deleteNote") {
        const { userId, playlistId, songId } = message;
        fetch(`https://spotify-notes-backend-production.up.railway.app/notes/${userId}/${playlistId}/${songId}`, {
            method: "DELETE"
        })
            .then(res => res.json().then(data => ({ ok: res.ok, data })))
            .then(({ ok, data }) => {
                if (ok) {
                    sendResponse({ success: true, data });
                } else {
                    sendResponse({ success: false, error: data.error });
                }
            })
            .catch(err => {
                sendResponse({ success: false, error: err.message });
            });

        return true;
    }

    if (message.action === "fetchPlaylistInfo") {
        const { playlistId } = message;

        fetch(`https://spotify-notes-backend-production.up.railway.app/users/playlist-info/${playlistId}`)
            .then((res) => res.json())
            .then((data) => {
                const playlistOwnerId = data.playlistOwnerId || null;
                const userIds = data.userIds || [];
                sendResponse({ success: true, playlistOwnerId, userIds });
            })
            .catch(err => {
                sendResponse({ success: false, error: err.message });
            });

        return true;
    }

    // If playlist isn't documented yet, call API for info
    if (message.action === "forceFetchPlaylistInfo") {
        (async () => {
            const { playlistId } = message;

            const accessToken = await getValidAccessToken();

            if (!accessToken) {
                console.error("Missing access token");
                sendResponse({ success: false, error: "Missing access token" });
                return;
            }

            try {
                const res = await fetch(`https://api.spotify.com/v1/playlists/${playlistId}`, {
                    headers: { Authorization: `Bearer ${accessToken}` },
                });

                if (!res.ok) {
                    throw new Error("Spotify fetch failed");
                }

                const data = await res.json();
                const playlistOwnerId = data.owner?.id;

                sendResponse({ success: true, playlistOwnerId });
            } catch (err) {
                console.error("Spotify API error:", err);
                sendResponse({ success: false, error: err.message });
            }
        })();

        return true;
    }
});
