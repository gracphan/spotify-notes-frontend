// import eventlisteners noteDisplay

import { state } from "./globals.js";
import { showNoteOnHover, addNewNote, hideNote } from "./noteDisplay.js";
import { positionNoteAboveRow } from "./noteRenderer.js";
import { getCurrentPlaylistId } from "./utils.js";
console.log("Spotify Notes extension loaded!");

// Get userId and displayName of current user
chrome.storage.local.get(["firebase_uid", "spotify_display_name"], (result) => {
    state.currentUserId = result.firebase_uid;
    state.currentUserDisplayName = result.spotify_display_name;
});

// When page loads, get users in playlist
state.playlistId = getCurrentPlaylistId();
chrome.runtime.sendMessage(
    { action: "fetchCollaborators", playlistId: state.playlistId },
    (response) => {
        if (response?.success) {
            const userIds = response.userIds;
            state.collaboratorCache = userIds;
            console.log("Fetched collaborators:", userIds);
        } else {
            console.warn("No collaborators found or failed to fetch:", response?.error);
            state.collaboratorCache = [];
        }
    }
)

// Ctrl + click to show note editor
document.addEventListener('click', (event) => {
    if (!event.ctrlKey) return;

    const songRow = event.target.closest('div[data-testid="tracklist-row"]');
    if (!songRow) return;

    addNewNote(songRow);

    // newNote flag = true
    // createNote with flag. If flag is true, pressing cancel button removes note. saveNote just saves like normal
});
/*
// ------- EVENT LISTENERS -------
// When mouse hovers over a song
document.addEventListener("mouseover", (event) => {
    // Skip if not an element
    if (!(event.target instanceof Element)) return;

    // Find the nearest song row container from the hovered element
    const songRow = event.target.closest('div[data-testid="tracklist-row"]');
    if (!songRow) return;

    // Avoid retriggering hover behavior
    if (songRow.dataset._noteHovered) return;
    songRow.dataset._noteHovered = "true";

    showNoteOnHover(songRow);
});*/
let lastHoveredRow = null;

document.addEventListener("mouseenter", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const songRow = target.closest('div[data-testid="tracklist-row"]');
    if (!songRow || target !== songRow) return;

    if (lastHoveredRow === songRow) return;
    lastHoveredRow = songRow;

    showNoteOnHover(songRow);
}, true);

document.addEventListener("mouseleave", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const songRow = target.closest('div[data-testid="tracklist-row"]');
    if (!songRow || target !== songRow) return;

    const toElement = event.relatedTarget;

    if (
        toElement instanceof Element &&
        (
            toElement.closest(".spotify-note-wrapper") ||
            toElement.closest(".spotify-note-hover-bridge") ||
            toElement.closest(".arrow-container")
        )
    ) {
        return;
    }

    delete songRow.dataset._noteHovered;
    hideNote(songRow);

    if (lastHoveredRow === songRow) {
        lastHoveredRow = null;
    }
}, true);


/*
// So note stays attached to song when scrolling
window.addEventListener("scroll", () => {
    if (!state.currentSongRow || !state.currentNote) return;

    const entry = state.notesMap.get(state.currentSongRow);
    if (!entry || !entry.megaWrapper) return;

    positionNoteAboveRow(entry.megaWrapper, state.currentSongRow);
}, { passive: true });
*/


// MutationObserver to keep script active after Spotify updates the page
let observer = new MutationObserver(() => {
    console.log("DOM updated, keeping script active.");
});
observer.observe(document.body, { childList: true, subtree: true });

console.log("Spotify Notes: Note script running!");