# Spotify Notes

A Chrome extension that lets you attach notes to songs in your Spotify playlists. Hover over a track in the Spotify web player to read the note on it.

This repo is the extension. The API it talks to is in [spotify-notes-backend](https://github.com/gracphan/spotify-notes-backend).

## Features

- **Add a note** to a song in a playlist you own with Ctrl + click on its row
- **Read notes** by hovering over a song, with the author's display name shown on each one
- **Edit or delete** your own notes from the note's menu
- **Log in with Spotify**, with no separate account needed

## How it works

```
open.spotify.com                  Chrome extension                     Backend
┌────────────────┐    messages    ┌───────────────────┐    HTTPS     ┌─────────────────┐
│ content script │ ─────────────▶ │ background worker │ ───────────▶ │ Express API     │
│ (note UI)      │ ◀───────────── │ (auth, API calls) │ ◀─────────── │ + Firestore     │
└────────────────┘                └───────────────────┘              └─────────────────┘
                                            │
                                            ▼
                                  Spotify Accounts + Web API
```

- **Content script** (`src/content/`): finds track rows on the page, and draws and positions the notes.
- **Background service worker** (`src/background.js`): runs the Spotify login (Authorization Code with PKCE), refreshes tokens, and makes all backend requests.
- **Offscreen document** (`src/offScreenAuth.js`): signs in to Firebase, which needs a DOM that service workers don't have.

**Built with:** JavaScript, Chrome Extensions Manifest V3, Vite, Firebase Auth, Spotify Web API

## Running it locally

You need Node.js 18+ and Chrome.

```bash
git clone https://github.com/gracphan/spotify-notes-frontend.git
cd spotify-notes-frontend
npm install
npm run build
```

Then open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and select the `dist/` folder.

An unpacked copy gets its own extension ID, which the hosted backend and Spotify app don't recognize. To run the whole project yourself:

1. Set up your own copy of the [backend](https://github.com/gracphan/spotify-notes-backend).
2. Create an app in the [Spotify developer dashboard](https://developer.spotify.com/dashboard) and add `https://<your-extension-id>.chromiumapp.org/` as a redirect URI.
3. Put your Spotify client ID in `src/background.js`.
4. Put your Firebase web config in `src/firebaseClient.js`.
5. Replace the backend URL in `src/background.js`, `src/firebaseClient.js`, and `public/manifest.json`.
6. Run `npm run build` again and reload the extension.

---

Not affiliated with or endorsed by Spotify.
