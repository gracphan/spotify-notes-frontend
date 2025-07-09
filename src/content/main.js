// import eventlisteners noteDisplay

import { state } from "./globals.js";
import { showNoteOnHover, addNewNote, hideNote, positionNoteAboveRow } from "./noteDisplay.js";
import { saveNote } from "./noteFunctions.js";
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

// For the public/private buttons on editor
function createLabeledRadio(name, value, text, checked = false) {
    const label = document.createElement("label");
    if (text.includes(" ")) label.style.marginLeft = "10px";

    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = name;
    radio.value = value;
    radio.checked = checked;

    label.appendChild(radio);
    label.appendChild(document.createTextNode(" " + text));
    return label;
}

function showNoteEditor(songRow, x, y) {
    const existing = document.getElementById("spotify-note-editor");
    if (existing) existing.remove();

    const editor = document.createElement("div");
    editor.className = "spotify-note-editor";
    editor.id = "spotify-note-editor";
    editor.style.left = `${x}px`;
    editor.style.top = `${y}px`;

    const label = document.createElement("label");
    label.textContent = "Note:";
    const textarea = document.createElement("textarea");
    textarea.id = "note-text";
    textarea.rows = 4;
    textarea.style.width = "100%";
    textarea.style.marginTop = "5px";

    const privacyContainer = document.createElement("div");
    privacyContainer.style.marginTop = "10px";
    privacyContainer.appendChild(createLabeledRadio("privacy", "private", "Private", true));
    privacyContainer.appendChild(createLabeledRadio("privacy", "public", "Public"));

    const buttonContainer = document.createElement("div");
    buttonContainer.style.marginTop = "10px";

    const saveBtn = document.createElement("button");
    saveBtn.textContent = "Save";

    const cancelBtn = document.createElement("button");
    cancelBtn.textContent = "Cancel";
    cancelBtn.style.marginLeft = "10px";

    buttonContainer.appendChild(saveBtn);
    buttonContainer.appendChild(cancelBtn);

    editor.appendChild(label);
    editor.appendChild(document.createElement("br"));
    editor.appendChild(textarea);
    editor.appendChild(privacyContainer);
    editor.appendChild(buttonContainer);

    document.body.appendChild(editor);

    saveBtn.addEventListener("click", () => {
        const text = textarea.value.trim();
        const visibility = editor.querySelector('input[name="privacy"]:checked').value;
        saveNote(songRow, text, visibility);
        editor.remove();
    });

    cancelBtn.addEventListener("click", () => {
        editor.remove();
    });
}


// ------- EVENT LISTENERS -------
// When mouse hovers over a song
document.addEventListener("mouseover", (event) => {
    // Skip if not an Element (safety check)
    if (!(event.target instanceof Element)) return;

    // Find the nearest song row container from the hovered element
    const songRow = event.target.closest('div[data-testid="tracklist-row"]');
    if (!songRow) return;

    // Avoid retriggering hover behavior
    if (songRow.dataset._noteHovered) return;
    songRow.dataset._noteHovered = "true";

    showNoteOnHover(songRow);
});

document.addEventListener("mouseout", (event) => {
    if (!(event.target instanceof Element)) return;

    const from = event.target.closest('div[data-testid="tracklist-row"]');
    const toElement = event.relatedTarget;

    if (from && toElement) {
        // Don't hide if moving into a note or hover bridge
        if (
            toElement.closest('.spotify-note-wrapper') ||
            toElement.closest('.spotify-note-hover-bridge')
        ) {
            return;
        }
    }

    if (from) {
        delete from.dataset._noteHovered;
        hideNote(from);
    }
});


// So note stays attached to song when scrolling
window.addEventListener("scroll", () => {
    if (!state.currentNote) return;
    positionNoteAboveRow(currentNoteWrapper, currentNoteRow);
}, { passive: true });



// MutationObserver to keep script active after Spotify updates the page
let observer = new MutationObserver(() => {
    console.log("DOM updated, keeping script active.");
});
observer.observe(document.body, { childList: true, subtree: true });

console.log("Spotify Notes: Note script running!");