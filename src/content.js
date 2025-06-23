// Description: interacts with Spotify page
console.log("Spotify Notes extension loaded!");

// Map to keep track of notes for each song row
const notesMap = new Map();
const noteCache = {};

// Click to show note editor
document.addEventListener('click', (event) => {
    if (!event.ctrlKey) return;

    const songRow = event.target.closest('div[data-testid="tracklist-row"]');
    if (!songRow) return;

    showNoteEditor(songRow, event.pageX, event.pageY);
});

// Creates visible note object
function createNote(text, displayName) {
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
    deleteBtn.style.marginleft = "10px";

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

    return note;
}

// Show note for a given song row
function showNoteOnHover(songRow) {
    const displayNote = (row, text, displayName) => {
        if (notesMap.has(row)) {
            const { note, hideTimeout } = notesMap.get(row);
            clearTimeout(hideTimeout);
            note.style.opacity = "1";
            return;
        }

        const note = createNote(text, displayName);
        const rect = row.getBoundingClientRect();
        note.style.left = (rect.left + window.scrollX + 20) + "px";
        note.style.top = (rect.top + window.scrollY - 40) + "px";

        document.body.appendChild(note);

        // Fade in
        requestAnimationFrame(() => {
            note.style.opacity = "1";
        });

        let hideTimeout = setTimeout(() => {
            hideNote(row);
        }, 3000);

        // So note doesn't disappear on hover
        note.addEventListener("mouseenter", () => {
            clearTimeout(hideTimeout);
        });

        note.addEventListener("mouseleave", () => {
            hideTimeout = setTimeout(() => {
                hideNote(row);
            }, 3000);
            // Update timeout reference in notesMap
            if (notesMap.has(row)) {
                notesMap.get(row).hideTimeout = hideTimeout;
            }
        });

        notesMap.set(row, { note, hideTimeout });
    };

    const playlistId = getCurrentPlaylistId();
    const songId = getSongIdFromRow(songRow);
    if (!playlistId || !songId) return;

    const cacheKey = `${playlistId}::${songId}`;

    if (cacheKey in noteCache) {
        const cached = noteCache[cacheKey];
        if (cached && cached.text) {
            displayNote(songRow, cached.text, cached.displayName);
        }
        return; // Nothing to display, so exit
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

    const { note } = notesMap.get(songRow);

    note.style.opacity = "0";

    // Remove note after fade-out
    const hideTimeout = setTimeout(() => {
        note.remove();
        notesMap.delete(songRow);
    }, 3000);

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

// ------- EVENT LISTENERS -------
// When mouse hovers over a song
document.addEventListener("mouseover", (event) => {
    const songRow = event.target.closest('div[data-testid="tracklist-row"]');
    if (!songRow) return;

    // Avoid retriggering if already hovered
    if (songRow.dataset._noteHovered) return;
    songRow.dataset._noteHovered = "true";

    showNoteOnHover(songRow);
});

document.addEventListener("mouseout", (event) => {
    const from = event.target.closest('div[data-testid="tracklist-row"]');
    const to = event.relatedTarget?.closest?.('div[data-testid="tracklist-row"]');

    if (from && from !== to) {
        delete from.dataset._noteHovered;
        hideNote(from);
    }
});

// MutationObserver to keep script active after Spotify updates the page
let observer = new MutationObserver(() => {
    console.log("DOM updated, keeping script active.");
});
observer.observe(document.body, { childList: true, subtree: true });

console.log("Spotify Notes: Note script running!");

