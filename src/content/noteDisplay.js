import { state } from "./globals.js";
import { getSongIdFromRow, getScrollParent, removeCurrentNoteIfAny, createLockIcon } from "./utils.js";
import { saveNote, deleteNote } from "./noteFunctions.js";

/*
From main.js: if Ctrl+click, displayNote

displayNote(): parameter for inMenuMode

createNote(): parameter for inMenuMode

inMenuMode means note doesn't disappear with hover and new notes cannot be displayed with showOnHover
*/

function createElementWithClass(tag, className) {
    const el = document.createElement(tag);
    el.className = className;
    return el;
}

function createButton(label, onClick) {
    const btn = document.createElement("button");
    btn.textContent = label;
    btn.addEventListener("click", onClick);
    return btn;
}

function buildEditable(text) {
    const editable = createElementWithClass("div", "spotify-note-text");
    editable.contentEditable = false;
    editable.innerText = text || "";
    return editable;
}

function buildHeader({ displayName, isOwner, wrapper, editable, songRow, isNew, isPublic }) {
    const label = createElementWithClass("div", "spotify-note-label");
    label.textContent = displayName;

    const actionMenu = createElementWithClass("div", "spotify-note-actions");
    actionMenu.style.display = "none";

    const editBtn = createButton("Edit", () => enterEditMode());
    const saveBtn = createButton("Save", () => saveChanges());
    const cancelBtn = createButton("Cancel", () => cancelEdit());
    const deleteBtn = createButton("Delete", () => deleteNoteFromButton());

    const visibilityIcon = createElementWithClass("div", "spotify-note-visibility-icon");

    saveBtn.style.display = "none";
    cancelBtn.style.display = "none";
    deleteBtn.style.marginLeft = "10px";

    let originalText = editable.innerText;
    let originalVisibility = isPublic;

    // Visibility icon
    function updateIcon() {
        while (visibilityIcon.firstChild) {
            visibilityIcon.removeChild(visibilityIcon.firstChild);
        }
        const svg = createLockIcon(isPublic);
        visibilityIcon.appendChild(svg);
        visibilityIcon.title = isPublic ? "public" : "private";
    }

    visibilityIcon.addEventListener("click", () => {
        isPublic = !isPublic;
        updateIcon();
    });

    // Shows save/cancel buttons
    function enterEditMode() {
        state.inEditMode = true;
        wrapper.classList.add("editing");
        actionMenu.style.display = "flex";
        editable.contentEditable = true;
        label.style.display = "none";
        updateIcon();
        editable.focus();
        toggleButtons({ showEditDel: false, showSaveCancel: true });
    }

    function deleteNoteFromButton() {
        state.inEditMode = false;
        state.isHoveringNote = false;
        deleteNote(songRow);
    }

    // When save button is pressed
    function saveChanges() {
        const newText = editable.innerText.trim();
        // Allow save if text or visibility has changed
        if ((newText && newText !== originalText) || isPublic !== originalVisibility) {
            console.log("")
            saveNote(songRow, newText, visibilityIcon.title);
            originalText = newText;
        }

        editable.contentEditable = false;
        label.style.display = "block";
        actionMenu.style.display = "none";
        menu.style.display = "block";
        wrapper.classList.remove("editing");
        state.isCreatingNote = false;
        state.inEditMode = false;

        toggleButtons({ showEdit: true });
    }

    // When cancel button is pressed
    function cancelEdit() {
        editable.innerText = originalText;
        editable.contentEditable = false;
        state.inEditMode = false;

        if (isNew) {
            wrapper.remove();
            state.isCreatingNote = false;
            state.isHoveringNote = false;
        } else {
            wrapper.classList.remove("editing");
            actionMenu.style.display = "none";
            menu.style.display = "block";
            label.style.display = "block";
            toggleButtons({ showEditDel: true });
        }
    }

    function toggleButtons({ showEditDel = false, showSaveCancel = false }) {
        editBtn.style.display = showEditDel ? "inline" : "none";
        deleteBtn.style.display = showEditDel ? "inline" : "none";
        saveBtn.style.display = showSaveCancel ? "inline" : "none";
        cancelBtn.style.display = showSaveCancel ? "inline" : "none";
        visibilityIcon.style.display = showSaveCancel ? "inline" : "none";
    }

    actionMenu.append(editBtn, saveBtn, cancelBtn, deleteBtn, visibilityIcon);

    const menu = createElementWithClass("div", "spotify-note-menu");
    menu.textContent = "• • •";
    menu.addEventListener("click", () => {
        menu.style.display = "none";
        actionMenu.style.display = "flex";
        label.style.display = "none";
        
        toggleButtons({ showEditDel: true });
    });

    const header = createElementWithClass("div", "spotify-note-header");
    header.append(label);

    // Only show menu if current user is owner of note
    if (isOwner) {
        header.append(actionMenu, menu);
    }
    
    if (isNew) {
        //wrapper.classList.add("editing");
        requestAnimationFrame(() => enterEditMode());
    };

    return header;
}

// Create note object
export function createNote(text, displayName, songRow, isOwner, isNew, isPublic) {

    const wrapper = createElementWithClass("div", "spotify-note-wrapper");
    const note = createElementWithClass("div", "spotify-note");

    const editable = buildEditable(text);
    const header = buildHeader({ displayName, isOwner, wrapper, editable, songRow, isNew, isPublic });

    const hoverBridge = createElementWithClass("div", "spotify-note-hover-bridge");

    note.append(header, editable);
    wrapper.append(note, hoverBridge);

    return { wrapper, note, hoverBridge };
}

// Sets up editor to create new note
export function addNewNote(songRow) {
    state.isCreatingNote = true;
    state.currentSongRow = songRow;
    dispName = state.currentUserDisplayName;
    userId = state.currentUserId;
    displayNote(songRow, "", dispName, userId, true, "public");
}

function displayNote(songRow, text, displayName, noteOwnerId, isNew, visibility) {
    // If row already has note currently displayed, reset timer
    if (state.notesMap.has(songRow)) {
        const { wrapper, hideTimeout } = state.notesMap.get(songRow);
        if (document.body.contains(wrapper)) {
            clearTimeout(hideTimeout);
            wrapper.style.opacity = "1";
            return;
        }
        state.notesMap.delete(songRow);
    }

    const isOwner = (noteOwnerId === state.currentUserId);
    const isPublic = (visibility === "public");
    const { wrapper } = createNote(text, displayName, songRow, isOwner, isNew, isPublic);
    document.body.appendChild(wrapper);

    positionNoteAboveRow(wrapper, songRow);
    state.currentNote = wrapper;

    let hideTimeout;

    // Mouse events after note is rendered and visible
    wrapper.addEventListener("mouseenter", () => {
        clearTimeout(hideTimeout);
        state.isHoveringNote = true;
    });

    wrapper.addEventListener("mouseleave", () => {
        if (state.inEditMode) return;
        state.isHoveringNote = false;
        clearTimeout(hideTimeout);
        hideTimeout = setTimeout(() => {
            hideNote(songRow);
        }, 300);
        if (state.notesMap.has(songRow)) {
            state.notesMap.get(songRow).hideTimeout = hideTimeout;
        }
    });

    requestAnimationFrame(() => {
        wrapper.style.opacity = "1";
    });

    // Positions note as user scrolls
    const scrollParent = getScrollParent(songRow);
    if (scrollParent && !scrollParent.dataset._noteScrollListenerAttached) {
        scrollParent.addEventListener("scroll", () => {
            if (state.currentSongRow && state.currentNote) {
                positionNoteAboveRow(state.currentNote, state.currentSongRow);
            }
        });
        scrollParent.dataset._noteScrollListenerAttached = "true";
    }
    state.notesMap.set(songRow, { wrapper, hideTimeout });
}

// Show note for a given song row
export function showNoteOnHover(songRow) {
    if (state.isCreatingNote || state.isHoveringNote) return;
    removeCurrentNoteIfAny();

    state.currentSongRow = songRow;

    const songId = getSongIdFromRow(songRow);
    if (!state.playlistId || !songId) return;

    const cacheKey = `${state.playlistId}::${songId}`;

    // Check if songRow has note already in cache
    if (cacheKey in state.noteCache) {
        const cached = state.noteCache[cacheKey];
        if (cached && cached.text) {
            displayNote(songRow, cached.text, cached.displayName, cached.userId, false, cached.visibility);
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
                    displayNote(songRow, response.data.text, response.data.displayName, response.data.userId, false, response.data.visibility);
                }
            }
        });
    }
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

    // Store hideTimeout in map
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