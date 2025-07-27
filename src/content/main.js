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

function fetchCollaborators() {
    const newId = getCurrentPlaylistId();
    if (newId && newId !== state.playlistId) {
        state.playlistId = newId;

        chrome.runtime.sendMessage(
            { action: "fetchCollaborators", playlistId: newId },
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
        );
    }
}

// Watch for URL changes
function onUrlChange(callback) {
    let currentUrl = location.href;
    const observer = new MutationObserver(() => {
        if (location.href !== currentUrl) {
            currentUrl = location.href;
            callback();
        }
    });
    observer.observe(document, { subtree: true, childList: true });
}

fetchCollaborators();

onUrlChange(fetchCollaborators);

// Ctrl + click to show note editor
document.addEventListener('click', (event) => {
    if (!event.ctrlKey) return;

    const songRow = event.target.closest('div[data-testid="tracklist-row"]');
    if (!songRow) return;
    
    //const isCollaborator = state.collaboratorCache.includes(state.currentUserId);
    //if (!isCollaborator) return;
    addNewNote(songRow);
});

// ------- EVENT LISTENERS -------
// When mouse hovers over a song
document.addEventListener("mouseenter", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const songRow = target.closest('div[data-testid="tracklist-row"]');
    if (!songRow || target !== songRow) return;

    if (state.lastHoveredRow === songRow) return;
    state.lastHoveredRow = songRow;

    showNoteOnHover(songRow);
}, true);

document.addEventListener("mouseleave", (event) => {
    if (state.inEditMode || state.isCreatingNote) return;

    const target = event.target;
    if (!(target instanceof Element)) return;

    const songRow = target.closest('div[data-testid="tracklist-row"]');
    if (!songRow || target !== songRow) return;

    const toElement = event.relatedTarget;

    // If entering note or anything inside it, don't hide
    if (
        toElement instanceof Element &&
        (
            toElement.closest("div[data-testid='tracklist-row']") === songRow ||
            toElement.closest(".spotify-note-wrapper") ||
            toElement.closest(".spotify-note-hover-bridge") ||
            toElement.closest(".arrow-container")
        )
    ) {
        return;
    }

    // If note is already gone or faded, skip hiding again
    const mapEntry = state.notesMap.get(songRow);
    if (!mapEntry || !mapEntry.megaWrapper || mapEntry.megaWrapper.style.opacity === "0") return;

    delete songRow.dataset._noteHovered;
    hideNote(songRow);

    if (state.lastHoveredRow === songRow) {
        state.lastHoveredRow = null;
    }
}, true);



// So note stays attached to song when scrolling
window.addEventListener("scroll", () => {
    if (!state.currentSongRow || !state.currentNote) return;

    const entry = state.notesMap.get(state.currentSongRow);
    if (!entry || !entry.megaWrapper) return;

    positionNoteAboveRow(entry.megaWrapper, state.currentSongRow);
}, { passive: true });



// MutationObserver to keep script active after Spotify updates the page
let observer = new MutationObserver(() => {
    console.log("DOM updated, keeping script active.");
});
observer.observe(document.body, { childList: true, subtree: true });

console.log("Spotify Notes: Note script running!");