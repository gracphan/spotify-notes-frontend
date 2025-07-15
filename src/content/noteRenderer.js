import { state } from "./globals.js";
import { createElementWithClass, createButton, createLockIcon, createArrowContainer } from "./utils.js";
import { saveNote, deleteNote } from "./noteFunctions.js";
import { hideNote } from "./noteDisplay.js";

export function buildMegaWrapper(songRow) {
    const megaWrapper = createElementWithClass("div", "spotify-note-mega-wrapper");
    const arrowContainer = createArrowContainer(songRow);
    megaWrapper.appendChild(arrowContainer);

    arrowContainer.addEventListener("mouseenter", () => onNoteMouseEnter(songRow));
    arrowContainer.addEventListener("mouseleave", () => onNoteMouseLeave(songRow));

    return megaWrapper;
}

function buildHeader({ displayName, isOwner, noteWrapper, editable, songRow, isNew, isPublic }) {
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
        noteWrapper.classList.add("editing");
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
        noteWrapper.classList.remove("editing");
        state.isCreatingNote = false;
        state.inEditMode = false;

        toggleButtons({ showEdit: true });
    }

    // When cancel button is pressed
    function cancelEdit() {
        state.inEditMode = false;

        if (isNew) {
            noteWrapper.remove();
            state.isCreatingNote = false;
            state.isHoveringNote = false;

            const songId = getSongIdFromRow(songRow);
            const cacheKey = `${state.playlistId}::${songId}`;
            const cacheEntry = state.noteCache[cacheKey];

            // If no other notes
            if (!cacheEntry || cacheEntry.notesForSong.length === 0) {
                const { megaWrapper } = state.notesMap.get(songRow);
                if (megaWrapper) {
                    megaWrapper.remove();
                    state.notesMap.delete(songRow);
                    if (state.currentNote === noteWrapper) {
                        state.currentNote = null;
                    }
                }            
            } else { // If yes other notes, display last known note or reset to 0 if out of bounds
                const { notesForSong, activeIndex } = cacheEntry.activeIndex;
                let index = activeIndex;

                if (index >= notesForSong.length) index = 0;
                cacheEntry.activeIndex = nextIndex;
                const nextNote = notes[nextIndex];
                displayNote(songRow, nextNote.text, nextNote.displayName, nextNote.userId, false, nextNote.visibility);
            }

        } else {
            editable.innerText = originalText;
            editable.contentEditable = false;
            noteWrapper.classList.remove("editing");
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
        requestAnimationFrame(() => enterEditMode());
    };

    return header;
}

function buildEditable(text) {
    const editable = createElementWithClass("div", "spotify-note-text");
    editable.contentEditable = false;
    editable.innerText = text || "";
    return editable;
}

export function createNote(text, displayName, songRow, isOwner, isNew, isPublic) {
    const noteWrapper = createElementWithClass("div", "spotify-note-wrapper");
    const note = createElementWithClass("div", "spotify-note");

    const editable = buildEditable(text);
    const header = buildHeader({ displayName, isOwner, noteWrapper, editable, songRow, isNew, isPublic });

    const hoverBridge = createElementWithClass("div", "spotify-note-hover-bridge");

    note.append(header, editable);
    noteWrapper.append(note, hoverBridge);

    noteWrapper.addEventListener("mouseenter", () => onNoteMouseEnter(songRow));
    noteWrapper.addEventListener("mouseleave", () => onNoteMouseLeave(songRow));

    return { noteWrapper, note, hoverBridge };
}

export function positionNoteAboveRow(megaWrapper, songRow) {
    const rect = songRow.getBoundingClientRect();

    megaWrapper.style.visibility = "hidden";
    megaWrapper.style.display = "flex";
    const height = megaWrapper.offsetHeight;

    const left = rect.left + window.scrollX + 20;
    const top = rect.top + window.scrollY - height + 10;

    megaWrapper.style.left = `${left}px`;
    megaWrapper.style.top = `${top}px`;

    megaWrapper.style.visibility = "";
}


function onNoteMouseEnter(songRow) {
    const mapEntry = state.notesMap.get(songRow);
    if (mapEntry && mapEntry.hideTimeout) {
        clearTimeout(mapEntry.hideTimeout);
        mapEntry.hideTimeout = null;
        mapEntry.megaWrapper.style.opacity = "1";
    }
    state.isHoveringNote = true;
}

function onNoteMouseLeave(songRow) {
    if (state.isCreatingNote || state.inEditMode) return;
    state.isHoveringNote = false;

    const mapEntry = state.notesMap.get(songRow);
    if (!mapEntry) return;

    clearTimeout(mapEntry.hideTimeout);
    mapEntry.hideTimeout = setTimeout(() => {
        if (!state.inEditMode && !state.isCreatingNote) {
            hideNote(songRow); // triggers fading
        }
    }, 300);
}
