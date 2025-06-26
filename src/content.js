/*// Description: interacts with Spotify page
console.log("Spotify Notes extension loaded!");

// Map to keep track of currently displayed notes
const notesMap = new Map();
// Stores fetched data
const noteCache = {};
let isHoveringNote = false;
let currentNote = null;
let currentSongRow = null;

// Click to show note editor
document.addEventListener('click', (event) => {
    if (!event.ctrlKey) return;

    const songRow = event.target.closest('div[data-testid="tracklist-row"]');
    if (!songRow) return;

    showNoteEditor(songRow, event.pageX, event.pageY);
});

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
function showNoteOnHover(songRow) {
    if (isHoveringNote) return; // if already hovering over note, don't need to run
    removeCurrentNoteIfAny();

    currentSongRow = songRow;

    const playlistId = getCurrentPlaylistId();
    const songId = getSongIdFromRow(songRow);
    if (!playlistId || !songId) return;

    const cacheKey = `${playlistId}::${songId}`;

    if (cacheKey in noteCache) {
        const cached = noteCache[cacheKey];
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
                noteCache[cacheKey] = response.data || null;
                if (response.data?.text) {
                    displayNote(songRow, response.data.text, response.data.displayName);
                }
            }
        });
    });
}

// Hide note for a given song row
function hideNote(songRow) {
    if (!notesMap.has(songRow)) return;

    const { wrapper } = notesMap.get(songRow);

    wrapper.style.opacity = "0";

    // Remove note after fade-out
    const hideTimeout = setTimeout(() => {
        wrapper.remove();
        notesMap.delete(songRow);
        if (currentNote === wrapper) currentNote = null;
        isHoveringNote = false;
    }, 300);

    // Store hideTimeout so it can be cleared if note is shown again quickly
    notesMap.get(songRow).hideTimeout = hideTimeout;
}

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

function saveNote(songRow, text, visibility) {
    const playlistId = getCurrentPlaylistId();
    const songId = getSongIdFromRow(songRow);
    if (!playlistId || !songId) return;

    chrome.storage.local.get(["firebase_uid", "spotify_display_name"], (result) => {
        const userId = result.firebase_uid;
        const displayName = result.spotify_display_name;
        if (!userId) {
            console.error("No Firebase UID found in storage");
            return;
        }
        else if (!displayName) {
            console.error("No Spotify display name found in storage");
            return;
        }

        const noteObj = { userId, playlistId, songId, displayName, text, visibility };
        console.log("Saving note:", noteObj);

        chrome.runtime.sendMessage({ action: "saveNote", data: noteObj }, (response) => {
            if (response?.success) {
                console.log("Note saved!");
                // Update cache
                noteCache[`${playlistId}::${songId}`] = { displayName, text, visibility };
            } else {
                console.error("Failed to save note:", response?.error);
            }
        })
    });
}

// ------- HELPER FUNCTIONS -------
function getCurrentPlaylistId() {
    const match = window.location.pathname.match(/playlist\/([a-zA-Z0-9]+)/);
    return match ? match[1] : null;
}

function getSongIdFromRow(songRow) {
    const trackLink = songRow.querySelector('a[href^="/track/"]');
    if (!trackLink) return null;

    const match = trackLink.getAttribute("href").match(/track\/([a-zA-Z0-9]+)/);
    return match ? match[1] : null;
}

function displayNote(row, text, displayName) {
    // If row already has note currently displayed, reset timer
    if (notesMap.has(row)) {
        const { wrapper, hideTimeout } = notesMap.get(row);
        if (document.body.contains(wrapper)) {
            clearTimeout(hideTimeout);
            wrapper.style.opacity = "1";
            return;
        }
        notesMap.delete(row);
    }

    const { wrapper } = createNote(text, displayName);
    document.body.appendChild(wrapper);

    positionNoteAboveRow(wrapper, row);
    currentNote = wrapper;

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
        if (notesMap.has(row)) {
            notesMap.get(row).hideTimeout = hideTimeout;
        }
    });

    const scrollParent = getScrollParent(row);
    if (scrollParent && !scrollParent.dataset._noteScrollListenerAttached) {
        scrollParent.addEventListener("scroll", () => {
            if (currentSongRow && currentNote) {
                positionNoteAboveRow(currentNote, currentSongRow);
            }
        });
        scrollParent.dataset._noteScrollListenerAttached = "true";
    }

    notesMap.set(row, { wrapper, hideTimeout });
}

function removeCurrentNoteIfAny() {
    if (currentNote && document.body.contains(currentNote)) {
        currentNote.remove();
    }
    currentNote = null;
    isHoveringNote = false;
}

function positionNoteAboveRow(wrapper, row) {
    const rect = row.getBoundingClientRect();

    // Temporarily show note invisibly to get height
    wrapper.style.visibility = "hidden";
    wrapper.style.display = "block";

    const wrapperHeight = wrapper.offsetHeight;
    wrapper.style.left = `${rect.left + window.scrollX + 20}px`;
    wrapper.style.top = `${rect.top + window.scrollY - wrapperHeight + 10}px`;

    wrapper.style.visibility = "";
}

function getScrollParent(el) {
    while (el && el !== document.body) {
        const style = getComputedStyle(el);
        const overflowY = style.overflowY;
        if (overflowY === "auto" || overflowY === "scroll") {
            return el;
        }
        el = el.parentElement;
    }
    return window;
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
    const to = event.relatedTarget instanceof Element
        ? event.relatedTarget.closest('div[data-testid="tracklist-row"]')
        : null;

    if (from && from !== to) {
        delete from.dataset._noteHovered;
        hideNote(from);
    }
});

window.addEventListener("scroll", () => {
    if (!currentNote) return;
    positionNoteAboveRow(currentNoteWrapper, currentNoteRow);
}, { passive: true });



// MutationObserver to keep script active after Spotify updates the page
let observer = new MutationObserver(() => {
    console.log("DOM updated, keeping script active.");
});
observer.observe(document.body, { childList: true, subtree: true });

console.log("Spotify Notes: Note script running!");
*/
