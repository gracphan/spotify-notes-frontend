// Description: Functions to get note to appear on screen

import { state } from "./globals.js";
import { getCurrentPlaylistId, getSongIdFromRow, getScrollParent } from "./utils.js";

let isHoveringNote = false;

// Creates visible note object
function createNote(text, displayName) {
    const wrapper = document.createElement("div");
    wrapper.className = "spotify-note-wrapper";

    const note = document.createElement("div");
    note.className = "spotify-note";

    // Header container for label and menu
    const header = document.createElement("div");
    header.className = "spotify-note-header";

    // Display name label (top left)
    const label = document.createElement("div");
    label.className = "spotify-note-label"
    label.textContent = displayName;

    // Action menu (edit/delete)
    const actionMenu = document.createElement("div");
    actionMenu.className = "spotify-note-actions";
    actionMenu.style.display = "none";

    const editBtn = document.createElement("button");
    editBtn.textContent = "Edit";

    const deleteBtn = document.createElement("button");
    deleteBtn.textContent = "Delete";
    deleteBtn.style.marginLeft = "10px";

    actionMenu.appendChild(editBtn);
    actionMenu.appendChild(deleteBtn);

    // Dots menu (top right)
    const menu = document.createElement("div");
    menu.className = "spotify-note-menu"
    menu.textContent = "⋯";

    // Toggle visibility on menu click
    menu.addEventListener("click", () => {
        const showActions = actionMenu.style.display === "none";
        label.style.display = showActions ? "none" : "block";
        actionMenu.style.display = showActions ? "flex" : "none";
    });

    header.appendChild(label);
    header.appendChild(actionMenu);
    header.appendChild(menu);
    note.appendChild(header);

    // Editable content
    const editable = document.createElement("div");
    editable.className = "spotify-note-text";
    editable.contentEditable = true;
    editable.innerText = text || "Click to edit note!";
    note.appendChild(editable);

    const hoverBridge = document.createElement("div");
    hoverBridge.className = "spotify-note-hover-bridge";

    wrapper.appendChild(note);
    wrapper.appendChild(hoverBridge);

    return { wrapper, note, hoverBridge };
}

// Show note for a given song row
export function showNoteOnHover(songRow) {
    if (isHoveringNote) return; // if already hovering over note, don't need to run
    removeCurrentNoteIfAny();

    currentSongRow = songRow;

    const playlistId = getCurrentPlaylistId();
    const songId = getSongIdFromRow(songRow);
    if (!playlistId || !songId) return;

    const cacheKey = `${playlistId}::${songId}`;

    if (cacheKey in state.noteCache) {
        const cached = state.noteCache[cacheKey];
        if (cached && cached.text) {
            displayNote(songRow, cached.text, cached.displayName);
        }
        return;
    }

    // Otherwise, fetch from backend
    chrome.storage.local.get(["firebase_uid"], (result) => {
        console.log("Fetching note from backend");
        const userId = result.firebase_uid;
        if (!userId) return;

        chrome.runtime.sendMessage({
            action: "fetchNote",
            userId,
            playlistId,
            songId
        }, (response) => {
            if (response?.success) {
                state.noteCache[cacheKey] = response.data || null;
                if (response.data?.text) {
                    displayNote(songRow, response.data.text, response.data.displayName);
                }
            }
        });
    });
}

function displayNote(row, text, displayName) {
    // If row already has note currently displayed, reset timer
    if (state.notesMap.has(row)) {
        const { wrapper, hideTimeout } = state.notesMap.get(row);
        if (document.body.contains(wrapper)) {
            clearTimeout(hideTimeout);
            wrapper.style.opacity = "1";
            return;
        }
        state.notesMap.delete(row);
    }

    const { wrapper } = createNote(text, displayName);
    document.body.appendChild(wrapper);

    positionNoteAboveRow(wrapper, row);
    state.currentNote = wrapper;

    requestAnimationFrame(() => {
        wrapper.style.opacity = "1";
    });

    let hideTimeout;

    wrapper.addEventListener("mouseenter", () => {
        clearTimeout(hideTimeout);
        isHoveringNote = true;
    });

    wrapper.addEventListener("mouseleave", () => {
        isHoveringNote = false;
        hideTimeout = setTimeout(() => {
            hideNote(row);
        }, 300);
        clearTimeout(hideTimeout);
        if (state.notesMap.has(row)) {
            state.notesMap.get(row).hideTimeout = hideTimeout;
        }
    });

    const scrollParent = getScrollParent(row);
    if (scrollParent && !scrollParent.dataset._noteScrollListenerAttached) {
        scrollParent.addEventListener("scroll", () => {
            if (state.currentSongRow && state.currentNote) {
                positionNoteAboveRow(state.currentNote, state.currentSongRow);
            }
        });
        scrollParent.dataset._noteScrollListenerAttached = "true";
    }

    state.notesMap.set(row, { wrapper, hideTimeout });
}

// Hide note for a given song row
export function hideNote(songRow) {
    if (!state.notesMap.has(songRow)) return;

    const { wrapper } = state.notesMap.get(songRow);

    wrapper.style.opacity = "0";

    // Remove note after fade-out
    const hideTimeout = setTimeout(() => {
        wrapper.remove();
        state.notesMap.delete(songRow);
        if (state.currentNote === wrapper) state.currentNote = null;
        isHoveringNote = false;
    }, 300);

    // Store hideTimeout so it can be cleared if note is shown again quickly
    state.notesMap.get(songRow).hideTimeout = hideTimeout;
}

function removeCurrentNoteIfAny() {
    if (state.currentNote && document.body.contains(state.currentNote)) {
        state.currentNote.remove();
    }
    state.currentNote = null;
    isHoveringNote = false;
}

export function positionNoteAboveRow(wrapper, row) {
    const rect = row.getBoundingClientRect();

    // Temporarily show note invisibly to get height
    wrapper.style.visibility = "hidden";
    wrapper.style.display = "block";

    const wrapperHeight = wrapper.offsetHeight;
    wrapper.style.left = `${rect.left + window.scrollX + 20}px`;
    wrapper.style.top = `${rect.top + window.scrollY - wrapperHeight + 10}px`;

    wrapper.style.visibility = "";
}