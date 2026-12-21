// Description: Gets Spotify token

const clientId = "e4ae39e4f5ce4591b4330297dcfe700a";
const redirectUri = chrome.identity.getRedirectURL();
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

// Shares one refresh between simultaneous requests, since Spotify may replace the refresh_token each time
let refreshPromise = null;
const refreshAccessToken = () => {
    refreshPromise ??= requestNewAccessToken().finally(() => { refreshPromise = null; });
    return refreshPromise;
};

// Uses refresh_token to get new access_token when it expires
const requestNewAccessToken = async () => {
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
            refresh_token: data.refresh_token || refresh_token,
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

// Headers that prove to the backend who the user is
const getAuthHeaders = async () => {
    const accessToken = await getValidAccessToken();
    if (!accessToken) throw new Error("Not logged in to Spotify");
    return { Authorization: `Bearer ${accessToken}` };
};

// Returns userId and displayName
const getUserProfile = async () => {
    const access_token = await getValidAccessToken();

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
            const res = await fetch("https://spotify-notes-backend-3ovo.onrender.com/users/sync-profile", {
                method: "POST",
                headers: { Authorization: `Bearer ${access_token}` }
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
async function ensureOffscreenDocument() {
    const hasDoc = await chrome.offscreen.hasDocument?.();
    if (!hasDoc) {
        await chrome.offscreen.createDocument({
            url: "offscreenAuth.html",
            reasons: ["DOM_PARSER"],
            justification: "Run Firebase login with custom token"
        });
    }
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
            if (!userProfile) {
                console.error("Failed to get Spotify user profile");
                return;
            }

            // Store Spotify profile info
            await chrome.storage.local.set({
                spotify_user_id: userProfile.userId,
                spotify_display_name: userProfile.displayName
            });
            console.log("Stored Spotify user profile");

            // Offscreen document to complete auth
            try {
                await ensureOffscreenDocument();
                console.log("ensureOffscreenDocument called successfully");
            } catch (err) {
                console.error("Failed to create offscreen document:", err);
            }

        }
    );
};

// Entry point
checkLoginStatus();

// Gives the offscreen document the access token, since it can't use chrome.storage
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === "GET_SPOTIFY_ACCESS_TOKEN") {
        getValidAccessToken()
            .then((accessToken) => sendResponse({ accessToken }))
            .catch(() => sendResponse({ accessToken: null }));
        return true; // Keep message channel open for async response
    }
});


// Auth message listeners
chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === "FIREBASE_LOGIN_SUCCESS") {
        chrome.storage.local.set({ firebase_uid: msg.uid }, () => {
            console.log("Firebase UID saved:", msg.uid);
        });
        chrome.offscreen.closeDocument();
    }

    if (msg.type === "FIREBASE_LOGIN_FAILED") {
        console.error("Firebase login failed:", msg.error);
        chrome.offscreen.closeDocument();
    }
});


// Backend endpoint to save, delete, fetch note
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === "saveNote") {
        getAuthHeaders()
            .then((authHeaders) => fetch("https://spotify-notes-backend-3ovo.onrender.com/notes", {
                method: "POST",
                headers: { "Content-Type": "application/json", ...authHeaders },
                body: JSON.stringify(message.data),
            }))
            .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
            .then(({ ok, data }) => sendResponse(ok ? { success: true, data } : { success: false, error: data.error }))
            .catch((err) => sendResponse({ success: false, error: err.message }));

        return true; // tells Chrome this is an async response
    }

    if (message.action === "fetchNote") {
        const { userId, playlistId, songId } = message;

        fetch(`https://spotify-notes-backend-3ovo.onrender.com/notes/${userId}/${playlistId}/${songId}`)
            .then((res) => res.json())
            .then((data) => sendResponse({ success: true, data }))
            .catch((err) => sendResponse({ success: false, error: err.message }));

        return true;
    }

    if (message.action === "deleteNote") {
        const { userId, playlistId, songId } = message;
        getAuthHeaders()
            .then((headers) => fetch(`https://spotify-notes-backend-3ovo.onrender.com/notes/${userId}/${playlistId}/${songId}`, {
                method: "DELETE",
                headers
            }))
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

        fetch(`https://spotify-notes-backend-3ovo.onrender.com/users/playlist-info/${playlistId}`)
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
