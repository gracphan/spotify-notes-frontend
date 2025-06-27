// Description: Handles saving, deleting, and editing notes

import { state } from "./globals.js";
import { getCurrentPlaylistId, getCurrentPlaylistName, getSongIdFromRow, getSongNameFromRow } from "./utils.js";

// TODO: should only attach display name of current user to note
export function saveNote(songRow, text, visibility) {
    const playlistId = getCurrentPlaylistId();
    const playlistName = getCurrentPlaylistName();
    const songId = getSongIdFromRow(songRow);
    const songName = "Song name doesn't work :(";//getSongNameFromRow(songRow);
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

        const noteObj = { userId, playlistId, playlistName, songId, songName, text, visibility };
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