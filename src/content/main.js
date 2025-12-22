import { state } from "./globals.js";
import { showNoteOnHover, addNewNote, hideNote } from "./noteDisplay.js";
import { positionAllNotes } from "./notePosition.js";
import { getCurrentPlaylistId, getCurrentPlaylistName } from "./utils.js";
console.log("Spotify Notes extension loaded!");

function waitForFirebaseUid() {
    return new Promise((resolve) => {
        chrome.storage.local.get("firebase_uid", (res) => {
            if (res.firebase_uid) {
                resolve(res.firebase_uid);
                return;
            }

            const listener = (changes, area) => {
                if (area === "local" && changes.firebase_uid?.newValue) {
                    chrome.storage.onChanged.removeListener(listener);
                    resolve(changes.firebase_uid.newValue);
                }
            };

            chrome.storage.onChanged.addListener(listener);
        });
    });
}


// Get userId and displayName of current user
(async () => {
    state.currentUserId = await waitForFirebaseUid();
    console.log("Firebase UID ready:", state.currentUserId);

    chrome.storage.local.get("spotify_display_name", (result) => {
        state.currentUserDisplayName = result.spotify_display_name;
    });
})();


chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;

    if (changes.firebase_uid) {
        state.currentUserId = changes.firebase_uid.newValue;
        console.log("Updated currentUserId:", state.currentUserId);
    }

    if (changes.spotify_display_name) {
        state.currentUserDisplayName = changes.spotify_display_name.newValue;
    }
});

function fetchCollaborators() {
    const newId = getCurrentPlaylistId();
    if (newId && newId !== state.playlistId) {
        state.playlistId = newId;

        chrome.runtime.sendMessage(
            { action: "fetchPlaylistInfo", playlistId: newId },
            (response) => {
                if (response?.success) {
                    const playlistOwnerId = response.playlistOwnerId;
                    const userIds = response.userIds;
                    state.playlistOwnerId = playlistOwnerId;
                    state.collaboratorCache = userIds;
                    console.log("Fetched playlist owner:", playlistOwnerId);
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

    const playlistId = state.playlistId;
    if (!playlistId) return;

    // If we don't have the owner ID yet, fetch it
    if (!state.playlistOwnerId) {
        chrome.runtime.sendMessage(
            {
                action: "forceFetchPlaylistInfo",
                playlistId: playlistId
            },
            (response) => {
                if (response.success) {
                    console.log("Playlist Owner ID:", response.playlistOwnerId);
                    state.playlistOwnerId = response.playlistOwnerId;
                    if (state.currentUserId === state.playlistOwnerId) {
                        addNewNote(songRow);
                    }
                } else {
                    console.error("Error fetching playlist info:", response.error);
                }
            }
        );
    } else {
        if (state.currentUserId === state.playlistOwnerId) {
            console.log("Adding new note! Displaying editor");
            addNewNote(songRow);
        }
    }
});

// ------- EVENT LISTENERS -------
// When mouse hovers over a song
document.addEventListener("mouseenter", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const songRow = target.closest('div[data-testid="tracklist-row"]');
    if (!songRow) return;

    if (state.lastHoveredRow === songRow) {
        const mapEntry = state.notesMap.get(songRow);
        if (!mapEntry || parseFloat(mapEntry.megaWrapper?.style.opacity || "0") < 0.9) {
            // Force re-showing the note
            showNoteOnHover(songRow);
        }
        return;
    }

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
            toElement.closest(".spotify-note-hover-bridge")
            //toElement.closest(".arrow-container")
        )
    ) {
        return;
    }

    // If note is already gone, skip hiding again
    const mapEntry = state.notesMap.get(songRow);
    if (!mapEntry) {
        return;
    }

    state.lastHoveredRow = null;
    delete songRow.dataset._noteHovered;
    hideNote(songRow);

}, true);

// So note stays attached to song when scrolling
window.addEventListener("scroll", () => {
    positionAllNotes();
}, { passive: true });



// MutationObserver to keep script active after Spotify updates the page
let observer = new MutationObserver(() => {
    console.log("DOM updated, keeping script active.");
});
observer.observe(document.body, { childList: true, subtree: true });

console.log("Spotify Notes: Note script running!");