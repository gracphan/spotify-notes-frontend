// Description: Handles saving, deleting, and editing notes

import { state } from "./globals.js";
import { getCurrentPlaylistName, getSongIdFromRow, getSongNameFromRow, removeCurrentNoteIfAny } from "./utils.js";

export function saveNote(songRow, text) {
    const playlistName = getCurrentPlaylistName();
    //console.log("Playlist name:", playlistName);
    const songId = getSongIdFromRow(songRow);
    const songName = getSongNameFromRow(songRow);
    const playlistId = state.playlistId;
    if (!playlistId || !songId) return;

    const userId = state.currentUserId;
    const displayName = state.currentUserDisplayName;
    const playlistOwnerId = state.playlistOwnerId;
    
    if (!userId) {
        console.error("No Firebase UID found in storage");
        return;
    }
    const noteObj = { userId, playlistId, playlistName, songId, songName, text, playlistOwnerId };
    //console.log("Saving note:", noteObj);

    chrome.runtime.sendMessage({ action: "saveNote", data: noteObj }, (response) => {
        if (response?.success) {
            //console.log("Note saved!");
            // Update cache
            const cacheKey = `${state.playlistId}::${songId}`;
            const newNote = { displayName, text, userId };
            let cacheEntry = state.noteCache[cacheKey];

            // If cache does not have array for song, create
            if (!cacheEntry) {
                cacheEntry = { notesForSong: [], activeIndex: 0 };
                state.noteCache[cacheKey] = cacheEntry;
            }

            const { notesForSong, activeIndex } = cacheEntry;
            const existingIndex = notesForSong.findIndex(note => note.userId === userId);
            // If user already has note, update it
            if (existingIndex !== -1) {
                notesForSong[existingIndex] = newNote;
            } else { // Otherwise add to the end of 
                notesForSong.push(newNote);
            }
            const nextIndex = (activeIndex + 1) % notesForSong.length;
            cacheEntry.activeIndex = nextIndex;
        } else {
            console.error("Failed to save note:", response?.error);
        }
    })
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

    //console.log("Delete request for:", { userId, playlistId, songId });
    chrome.runtime.sendMessage({
        action: "deleteNote",
        userId,
        playlistId,
        songId
    }, (response) => {
        if (response?.success) {
            //console.log("Note deleted successfully");

            const cacheKey = `${playlistId}::${songId}`;

            const { notesForSong } = state.noteCache[cacheKey];
            if (Array.isArray(notesForSong)) {
                // Remove deleted note
                const filteredNotes = notesForSong.filter(note => note.userId !== userId);
                state.noteCache[cacheKey].notesForSong = filteredNotes;

                // If no notes are left, delete key. Otherwise just set activeIndex to most recent
                if (filteredNotes.length === 0) {
                    delete state.noteCache[cacheKey];
                } else {
                    state.noteCache[cacheKey].activeIndex = filteredNotes.length - 1;
                }
            }

            removeCurrentNoteIfAny();
        } else {
            console.error("Failed to delete note:", response?.error);
        }
    });
}
