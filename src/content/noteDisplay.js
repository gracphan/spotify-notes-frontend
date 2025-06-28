// Description: Functions to get note to appear on screen

import { state } from "./globals.js";
import { getSongIdFromRow, getScrollParent, removeCurrentNoteIfAny } from "./utils.js";
import { deleteNote } from "./noteFunctions.js";

function createElementWithClass(tag, className) {
    const el = document.createElement(tag);
    el.className = className;
    return el;
}

function createActionButton(label, onClick) {
    const btn = document.createElement("button");
    btn.textContent = label;
    btn.addEventListener("click", onClick);
    return btn;
}

function buildEditable(text) {
    const editable = createElementWithClass("div", "spotify-note-text");
    editable.contentEditable = false;
    editable.innerText = text || "Click to edit note!";
    return editable;
}

function buildHeader({ displayName, isOwner, editable, songRow }) {
    const label = createElementWithClass("div", "spotify-note-label");
    label.textContent = displayName;

    const actionMenu = createElementWithClass("div", "spotify-note-actions");
    actionMenu.style.display = "none";

    const editBtn = createActionButton("Edit", () => enterEditMode());
    const saveBtn = createActionButton("Save", () => saveChanges());
    const cancelBtn = createActionButton("Cancel", () => cancelEdit());
    const deleteBtn = createActionButton("Delete", () => deleteNote(songRow));

    saveBtn.style.display = "none";
    cancelBtn.style.display = "none";
    deleteBtn.style.marginLeft = "10px";

    let originalText = editable.innerText;

    function enterEditMode() {
        editable.contentEditable = true;
        editable.focus();

        toggleButtons({ showEdit: false, showSaveCancel: true });
    }

    function saveChanges() {
        const newText = editable.innerText.trim();
        if (newText && newText !== originalText) {
            saveNote(songRow, newText, "public");
            originalText = newText;
        }

        editable.contentEditable = false;
        toggleButtons({ showEdit: true });
    }

    function cancelEdit() {
        editable.innerText = originalText;
        editable.contentEditable = false;
        toggleButtons({ showEdit: true });
    }

    function toggleButtons({ showEdit = false, showSaveCancel = false }) {
        editBtn.style.display = showEdit ? "inline" : "none";
        deleteBtn.style.display = showEdit ? "inline" : "none";
        saveBtn.style.display = showSaveCancel ? "inline" : "none";
        cancelBtn.style.display = showSaveCancel ? "inline" : "none";
    }

    actionMenu.append(editBtn, saveBtn, cancelBtn, deleteBtn);

    const menu = createElementWithClass("div", "spotify-note-menu");
    menu.textContent = "⋯";
    menu.addEventListener("click", () => {
        const show = actionMenu.style.display === "none";
        label.style.display = show ? "none" : "block";
        actionMenu.style.display = show ? "flex" : "none";
    });

    const header = createElementWithClass("div", "spotify-note-header");
    header.append(label)
    
    if (isOwner) {
        header.append(actionMenu, menu);
    }
    return header;
}

// Create note object
export function createNote(text, displayName, songRow, isOwner = false) {
    const wrapper = createElementWithClass("div", "spotify-note-wrapper");
    const note = createElementWithClass("div", "spotify-note");

    const editable = buildEditable(text);
    const header = buildHeader({ displayName, isOwner, editable, songRow });

    const hoverBridge = createElementWithClass("div", "spotify-note-hover-bridge");

    note.append(header, editable);
    wrapper.append(note, hoverBridge);

    return { wrapper, note, hoverBridge };
}

// Show note for a given song row
export function showNoteOnHover(songRow) {
    if (state.isHoveringNote) return; // if already hovering over note, don't need to run
    removeCurrentNoteIfAny();

    currentSongRow = songRow;

    const songId = getSongIdFromRow(songRow);
    if (!state.playlistId || !songId) return;

    const cacheKey = `${state.playlistId}::${songId}`;

    if (cacheKey in state.noteCache) {
        const cached = state.noteCache[cacheKey];
        if (cached && cached.text) {
            displayNote(songRow, cached.text, cached.displayName, cached.userId);
        }
        return;
    }

    // Otherwise, fetch from backend
    console.log("Fetching note from backend");
    // Iterate through collaborators
    for (const userId of state.collaboratorCache) {
        if (!userId) continue;

        chrome.runtime.sendMessage({
            action: "fetchNote",
            userId,
            playlistId: state.playlistId,
            songId
        }, (response) => {
            if (response?.success) {
                state.noteCache[cacheKey] = response.data || null;
                if (response.data?.text) {
                    displayNote(songRow, response.data.text, response.data.displayName, response.data.userId);
                }
            }
        });
    }
}

function displayNote(row, text, displayName, noteOwnerId) {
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

    const { wrapper } = createNote(text, displayName, row, noteOwnerId);
    document.body.appendChild(wrapper);

    positionNoteAboveRow(wrapper, row);
    state.currentNote = wrapper;

    requestAnimationFrame(() => {
        wrapper.style.opacity = "1";
    });

    let hideTimeout;

    wrapper.addEventListener("mouseenter", () => {
        clearTimeout(hideTimeout);
        state.isHoveringNote = true;
    });

    wrapper.addEventListener("mouseleave", () => {
        state.isHoveringNote = false;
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
        state.isHoveringNote = false;
    }, 300);

    // Store hideTimeout so it can be cleared if note is shown again quickly
    state.notesMap.get(songRow).hideTimeout = hideTimeout;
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