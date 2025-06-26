// Description: Handles saving, deleting, and editing notes

import { state } from "./globals.js";
import { getCurrentPlaylistId, getSongIdFromRow } from "./utils.js";

export function saveNote(songRow, text, visibility) {
    const playlistId = getCurrentPlaylistId();
    const songId = getSongIdFromRow(songRow);
    if (!playlistId || !songId) return;

    chrome.storage.local.get(["firebase_uid", "spotify_display_name"], (result) => {
        const userId = result.firebase_uid;
        const displayName = result.spotify_display_name;
        if (!userId) {
            console.error("No Firebase UID found in storage");
            return;
        }
        else if (!displayName) {
            console.error("No Spotify display name found in storage");
            return;
        }

        const noteObj = { userId, playlistId, songId, displayName, text, visibility };
        console.log("Saving note:", noteObj);

        chrome.runtime.sendMessage({ action: "saveNote", data: noteObj }, (response) => {
            if (response?.success) {
                console.log("Note saved!");
                // Update cache
                state.noteCache[`${playlistId}::${songId}`] = { displayName, text, visibility };
            } else {
                console.error("Failed to save note:", response?.error);
            }
        })
    });
}