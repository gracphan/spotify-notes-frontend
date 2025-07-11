import { state } from "./globals.js";
import { createElementWithClass, getSongIdFromRow, getScrollParent, removeCurrentNoteIfAny, createArrowContainer } from "./utils.js";
import { createNote, positionNoteAboveRow } from "./noteRenderer.js";

// Sets up editor to create new note
export function addNewNote(songRow) {
    state.isCreatingNote = true;
    state.currentSongRow = songRow;
    dispName = state.currentUserDisplayName;
    userId = state.currentUserId;
    displayNote(songRow, "", dispName, userId, true, "public");
}

function displayNote(songRow, text, displayName, noteOwnerId, isNew, visibility) {
    const isOwner = (noteOwnerId === state.currentUserId);
    const isPublic = (visibility === "public");

    // Find or create megaWrapper
    let entry = state.notesMap.get(songRow);
    let megaWrapper, noteWrappers, activeIndex, hideTimeout;

    // If megaWrapper for that songRow exists
    if (entry && entry.megaWrapper) {
        megaWrapper = entry.megaWrapper;
        noteWrappers = entry.noteWrappers;
        activeIndex = entry.activeIndex;
        hideTimeout = entry.hideTimeout;
    } else {
        megaWrapper = createElementWithClass("div", "spotify-note-mega-wrapper");
        const arrowContainer = createArrowContainer(songRow);
        megaWrapper.appendChild(arrowContainer);
        noteWrappers = [];
        activeIndex = 0;

        document.body.appendChild(megaWrapper);
        positionNoteAboveRow(megaWrapper, songRow);

        state.notesMap.set(songRow, { megaWrapper, noteWrappers, activeIndex, hideTimeout: null });

        arrowContainer.addEventListener("mouseenter", () => {
            clearTimeout(hideTimeout);
            state.isHoveringNote = true;
        });

        arrowContainer.addEventListener("mouseleave", () => {
            if (state.inEditMode) return;
            state.isHoveringNote = false;
            clearTimeout(hideTimeout);
            hideTimeout = setTimeout(() => {
                hideNote(songRow);
            }, 1000);
        });
    }

    // Create note wrapper
    const { wrapper } = createNote(text, displayName, songRow, isOwner, isNew, isPublic);
    wrapper.style.display = "none";
    megaWrapper.appendChild(wrapper);
    noteWrappers.push(wrapper);

    // Hide all other notes
    noteWrappers.forEach(w => w.style.display = "none");

    // Show the new one
    wrapper.style.display = "block";

    // Update state
    state.notesMap.get(songRow).activeIndex = noteWrappers.length - 1;
    state.currentNote = wrapper;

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
        }, 1000);
    });

    requestAnimationFrame(() => {
        wrapper.style.opacity = "1";
    });

    // Positions note as user scrolls
    const scrollParent = getScrollParent(songRow);
    if (scrollParent && !scrollParent.dataset._noteScrollListenerAttached) {
        scrollParent.addEventListener("scroll", () => {
            if (megaWrapper && state.currentNote) {
                positionNoteAboveRow(megaWrapper, state.currentSongRow);
            }
        });
        scrollParent.dataset._noteScrollListenerAttached = "true";
    }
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
    if (cacheKey in state.noteCache && state.noteCache[cacheKey].length > 0) {
        const notes = state.noteCache[cacheKey];

        let entry = state.notesMap.get(songRow);
        let activeIndex = entry?.activeIndex ?? 0;
        activeIndex = Math.min(activeIndex, notes.length - 1); // to avoid out of bounds

        const cachedNote = notes[activeIndex];
        displayNote(songRow, cachedNote.text, cachedNote.displayName, cachedNote.userId, isNew = false, cachedNote.visibility);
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
            if (response?.success && response.data?.text) {
                if (!state.noteCache[cacheKey]) {
                    state.noteCache[cacheKey] = [];
                }

                // Avoid adding duplicate notes
                const existing = state.noteCache[cacheKey].some(
                    note => note.userId === response.data.userId
                );
                if (!existing) {
                    state.noteCache[cacheKey].push(response.data);

                    const notes = state.noteCache[cacheKey];
                    const activeIndex = notes.length - 1;
                    const noteData = notes[activeIndex];

                    displayNote(songRow, noteData.text, noteData.displayName, noteData.userId, false, noteData.visibility);
                }
            }
        });
    }
}

// Hide note for a given song row
export function hideNote(songRow) {
    const entry = state.notesMap.get(songRow);
    if (!entry || !entry.megaWrapper) return;

    const { megaWrapper, noteWrappers, activeIndex } = entry;

    megaWrapper.style.opacity = "0";

    // Remove megaWrapper after fade-out
    const hideTimeout = setTimeout(() => {
        megaWrapper.remove();
        state.notesMap.delete(songRow);

        const activeNote = noteWrappers?.[activeIndex];
        if (state.currentNote === activeNote) {
            state.currentNote = null;
        }
        state.isHoveringNote = false;
    }, 1000);

    // Store hideTimeout in map
    entry.hideTimeout = hideTimeout;
}