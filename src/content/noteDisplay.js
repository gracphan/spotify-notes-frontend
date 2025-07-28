import { state } from "./globals.js";
import { getSongIdFromRow, getScrollParent, getSongNameFromRow } from "./utils.js";
import { buildMegaWrapper, createNote, positionNoteAboveRow, showAlreadyExistsMessage } from "./noteRenderer.js";

// Sets up editor to create new note
export function addNewNote(songRow) {
    if (state.isCreatingNote || state.inEditMode) {
        console.log("Failed to add note: already creating or editing a note");
        return;
    }

    // Check if note already exists from this user for this song
    const songId = getSongIdFromRow(songRow);
    const cacheKey = `${state.playlistId}::${songId}`;
    const cacheEntry = state.noteCache[cacheKey];
    const notes = cacheEntry?.notesForSong || [];

    const hasNoteFromUser = notes.some(note => note.userId === state.currentUserId);
    if (hasNoteFromUser) {
        console.log("User already has note")
        showAlreadyExistsMessage(songRow);
        return;
    }

    state.isCreatingNote = true;

    dispName = state.currentUserDisplayName;
    userId = state.currentUserId;
    displayNote(songRow, "", dispName, userId, true, "public");
}

export function displayNote(songRow, text, displayName, noteOwnerId, isNew, visibility) {
    const isOwner = (noteOwnerId === state.currentUserId);
    const isPublic = (visibility === "public");

    // Find or create megaWrapper
    let mapEntry = state.notesMap.get(songRow);
    let megaWrapper;
    let hideTimeout = null;

    // If megaWrapper for that songRow exists
    if (mapEntry && mapEntry.megaWrapper) {
        megaWrapper = mapEntry.megaWrapper;
        hideTimeout = mapEntry.hideTimeout;

        // Remove previous activeNote if exists
        if (mapEntry.activeNote) {
            megaWrapper.removeChild(mapEntry.activeNote);
            mapEntry.activeNote = null;
        }
    } else {
        megaWrapper = buildMegaWrapper(songRow);

        document.body.appendChild(megaWrapper);
        requestAnimationFrame(() => {
            positionNoteAboveRow(megaWrapper, songRow);
        });
    }

    // Create note wrapper
    const { noteWrapper } = createNote(text, displayName, songRow, isOwner, isNew, isPublic);
    megaWrapper.appendChild(noteWrapper);

    noteWrapper.style.display = "block";
    state.currentNote = megaWrapper;

    requestAnimationFrame(() => {
        noteWrapper.style.opacity = "1";
    });

    // Update state
    state.currentNote = megaWrapper;
    state.currentSongRow = songRow;
    state.notesMap.set(songRow, { megaWrapper, activeNote: noteWrapper, hideTimeout });

    // Positions note as user scrolls
    const scrollParent = getScrollParent(songRow);
    if (scrollParent && !scrollParent.dataset._noteScrollListenerAttached) {
        scrollParent.addEventListener("scroll", () => {
            const mapEntry = state.notesMap.get(state.currentSongRow);
            const currentWrapper = mapEntry?.megaWrapper;

            // Position current note
            if (currentWrapper && document.body.contains(currentWrapper)) {
                requestAnimationFrame(() => {
                    positionNoteAboveRow(currentWrapper, state.currentSongRow);
                });
            }

            // Position fading note
            if (state.fadingNote && document.body.contains(state.fadingNote)) {
                requestAnimationFrame(() => {
                    positionNoteAboveRow(state.fadingNote, state.fadingRow);
                });
            }

            if (mapEntry && mapEntry.warningMessage && currentWrapper && document.body.contains(currentWrapper)) {
                const rect = currentWrapper.getBoundingClientRect();
                const warningMessage = mapEntry.warningMessage;
                warningMessage.style.left = `${rect.left + window.scrollX}px`;
                warningMessage.style.top = `${rect.top + window.scrollY - warningMessage.offsetHeight - 8}px`;
            }
        });
        scrollParent.dataset._noteScrollListenerAttached = "true";
    }
}

// Show note for a given song row
export function showNoteOnHover(songRow) {
    if (state.isHoveringNote || state.inEditMode || state.isCreatingNote) {
        console.log("isHoveringNote");
        return;
    }

    // Already showing note for this row or note for this row is already fading
    if (state.notesMap.has(songRow)) {
        console.log("already has note for songrow");
        return;
    }

    const songId = getSongIdFromRow(songRow);
    if (!state.playlistId || !songId) return;

    const cacheKey = `${state.playlistId}::${songId}`;
    let cacheEntry = state.noteCache[cacheKey];

    // If there is note in cache, use it
    if (cacheEntry) {
        const { notesForSong, activeIndex } = cacheEntry;
        if (notesForSong.length > 0) {
            const activeNote = notesForSong[activeIndex];

            displayNote(songRow, activeNote.text, activeNote.displayName, activeNote.userId, isNew = false, activeNote.visibility);
            return;
        }
        else if (notesForSong.length === 0) {
            return;
        }
    }

    // No cache entry exists for songRow, create one to avoid duplicate fetches
    state.noteCache[cacheKey] = { notesForSong: [], activeIndex: -1 };

    cacheEntry = state.noteCache[cacheKey];
    const { notesForSong } = cacheEntry;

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
                // So only one note shows up per user
                const alreadyExists = notesForSong.some(note => note.userId === response.data.userId);
                if (!alreadyExists) {
                    notesForSong.push(response.data);
                    cacheEntry.activeIndex = notesForSong.length - 1;

                    const noteData = notesForSong[cacheEntry.activeIndex];
                    displayNote(songRow, noteData.text, noteData.displayName, noteData.userId, false, noteData.visibility);
                }
            }
        });
    }
}

// Hide note for a given song row
export function hideNote(songRow) {
    const mapEntry = state.notesMap.get(songRow);
    if (!mapEntry || !mapEntry.megaWrapper) return;

    const { megaWrapper, activeNote } = mapEntry;

    megaWrapper.style.opacity = "0";

    // Clear existing to avoid duplicates
    clearTimeout(mapEntry.hideTimeout);

    state.fadingNote = megaWrapper;
    state.fadingRow = songRow;

    if (state.currentNote === megaWrapper) state.currentNote = null;
    if (state.currentSongRow === songRow) state.currentSongRow = null;
    if (state.lastHoveredRow === songRow) state.lastHoveredRow = null;

    delete songRow.dataset._noteHovered;
    state.isHoveringNote = false;
    state.isCreatingNote = false;
    state.inEditMode = false;

    state.notesMap.delete(songRow);

    // Allow fade animation before removing from DOM
    mapEntry.hideTimeout = setTimeout(() => {
        if (megaWrapper && megaWrapper.parentNode) {
            megaWrapper.remove();
        }
        if (mapEntry.warningMessage) {
            mapEntry.warningMessage.remove();
            mapEntry.warningMessage = null;
        }
        if (state.fadingWrapper) {
            state.fadingWrapper = null;
            state.fadingRow = null;
        }
    }, 300);
}
