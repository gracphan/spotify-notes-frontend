// Description: Handles saving, deleting, and editing notes

import { state } from "./globals.js";
import { getCurrentPlaylistName, getSongIdFromRow, getSongNameFromRow, removeCurrentNoteIfAny } from "./utils.js";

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
                const cacheKey = `${state.playlistId}::${songId}`;
                const newNote = { displayName, text, visibility, userId };

                // If cache does not have array for song, create
                if (!state.noteCache[cacheKey]) {
                    state.noteCache[cacheKey] = [];
                }

                // TODO
                // Check if user already has a note, and update it if so
                const existingIndex = state.noteCache[cacheKey].findIndex(note => note.userId === userId);
                if (existingIndex !== -1) {
                    state.noteCache[cacheKey][existingIndex] = newNote;
                } else {
                    state.noteCache[cacheKey].push(newNote);
                }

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

    const userId = state.currentUserId;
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

            const notes = state.noteCache[cacheKey];
            if (Array.isArray(notes)) {
                // Remove deleted note
                state.noteCache[cacheKey] = notes.filter(note => note.userId !== userId);

                // If no notes are left, delete key
                if (state.noteCache[cacheKey].length === 0) {
                    delete state.noteCache[cacheKey];
                }
            }

            removeCurrentNoteIfAny();
        } else {
            console.error("Failed to delete note:", response?.error);
        }
    });
}
