// Description: Handles saving, deleting, and editing notes

import { state } from "./globals.js";
import { getCurrentPlaylistName, getSongIdFromRow, getSongNameFromRow, removeCurrentNoteIfAny } from "./utils.js";

// TODO: should only attach display name of current user to note
export function saveNote(songRow, text, visibility) {
    const playlistName = getCurrentPlaylistName();
    const songId = getSongIdFromRow(songRow);
    const songName = "Song name doesn't work :(";//getSongNameFromRow(songRow);
    if (!state.playlistId || !songId) return;

    chrome.storage.local.get(["firebase_uid", "spotify_display_name"], (result) => {
        const userId = result.firebase_uid;
        const displayName = result.spotify_display_name;
        if (!userId) {
            console.error("No Firebase UID found in storage");
            return;
        }
        const noteObj = { userId, playlistId: state.playlistId, playlistName, songId, songName, text, visibility };
        console.log("Saving note:", noteObj);

        chrome.runtime.sendMessage({ action: "saveNote", data: noteObj }, (response) => {
            if (response?.success) {
                console.log("Note saved!");
                // Update cache
                state.noteCache[`${state.playlistId}::${songId}`] = { displayName, text, visibility };
            } else {
                console.error("Failed to save note:", response?.error);
            }
        })
    });
}

export function deleteNote(songRow) {
    const songId = getSongIdFromRow(songRow);
    playlistId = state.playlistId;
    if (!playlistId || !songId) return;

    chrome.storage.local.get(["firebase_uid"], (result) => {
        const userId = result.firebase_uid;
        if (!userId) {
            console.error("No Firebase UID found in storage");
            return;
        }

        console.log("Delete request for:", { userId, playlistId, songId });
        chrome.runtime.sendMessage({
            action: "deleteNote",
            userId,
            playlistId,
            songId
        }, (response) => {
            if (response?.success) {
                console.log("Note deleted successfully");

                // Update local cache
                const cacheKey = `${playlistId}::${songId}`;
                delete state.noteCache[cacheKey];

                removeCurrentNoteIfAny();
            } else {
                console.error("Failed to delete note:", response?.error);
            }
        });
    });
}
