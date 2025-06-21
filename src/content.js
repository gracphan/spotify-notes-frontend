// Description: interacts with Spotify page
console.log("Spotify Notes extension loaded!");

document.addEventListener('click', (event) => {
    if (!event.ctrlKey) return;

    const songRow = event.target.closest('div[data-testid="tracklist-row"]');
    if (!songRow) return;

    showNoteEditor(songRow, event.pageX, event.pageY);
});

// Map to keep track of notes for each song row
const notes = new Map();

function createNote(text) {
    const note = document.createElement("div");
    note.className = "spotify-note";
    note.innerText = text;

    Object.assign(note.style, {
        position: "absolute",
        background: "rgba(254, 22, 22, 0.9)",
        color: "white",
        padding: "8px",
        borderRadius: "6px",
        fontSize: "12px",
        maxWidth: "250px",
        wordWrap: "break-word",
        textAlign: "center",
        pointerEvents: "none",
        opacity: "0",
        transition: "opacity 0.2s ease-in-out",
        zIndex: "1000",
        display: "block",
    });

    document.body.appendChild(note);
    return note;
}

// Show note for a given song row
function showNote(songRow, text) {
    // If note already exists for this row, clear hide timer & fade in
    if (notes.has(songRow)) {
        const { note, hideTimeout } = notes.get(songRow);
        clearTimeout(hideTimeout);
        note.style.opacity = "1";
        return;
    }

    // Create new note for this song row
    const note = createNote(text);

    // Position note near the song row
    let rect = songRow.getBoundingClientRect();
    note.style.left = (rect.left + window.scrollX + 20) + "px";
    note.style.top = (rect.top + window.scrollY - 40) + "px";

    // Fade in
    requestAnimationFrame(() => {
        note.style.opacity = "1";
    });

    // Save note and hideTimeout placeholder
    notes.set(songRow, { note, hideTimeout: null });
}

// Hide note for a given song row
function hideNote(songRow) {
    if (!notes.has(songRow)) return;

    const { note } = notes.get(songRow);

    note.style.opacity = "0";

    // Remove note after fade-out
    const hideTimeout = setTimeout(() => {
        note.remove();
        notes.delete(songRow);
    }, 200);

    // Store hideTimeout so it can be cleared if note is shown again quickly
    notes.get(songRow).hideTimeout = hideTimeout;
}

// TODO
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
    editor.id = "spotify-note-editor";
    Object.assign(editor.style, {
        position: "absolute",
        left: `${x}px`,
        top: `${y}px`,
        background: "#222",
        color: "white",
        padding: "10px",
        borderRadius: "8px",
        zIndex: "1100",
        width: "280px",
        boxShadow: "0 0 8px rgba(0,0,0,0.7)",
        fontFamily: "Arial, sans-serif",
    });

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

    chrome.storage.local.get(["firebase_uid"], (result) => {
        const userId = result.firebase_uid;
        if (!userId) {
            console.error("No Firebase UID found in storage");
            return;
        }

        const noteObj = { userId, playlistId, songId, text, visibility };
        console.log("Saving note:", noteObj);  // <--- DEBUG HERE

        fetch("https://spotify-notes-backend-jpat.onrender.com/notes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(noteObj),
        })
        .then(response => {
            if (!response.ok) throw new Error("Failed to save note");
            return response.json();
        })
        .then(() => {
            console.log("Note saved!");
        })
        .catch(error => {
            console.error("Failed to save note:", error);
        });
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
    if (songRow) {
        showNote(songRow, "No notes yet. Click to add one!");
    }
});

document.addEventListener("mouseout", (event) => {
    const from = event.target.closest('div[data-testid="tracklist-row"]');
    const to = event.relatedTarget?.closest?.('div[data-testid="tracklist-row"]');

    if (from && from !== to) {
        hideNote(from);
    }
});

// MutationObserver to keep script active after Spotify updates the page
let observer = new MutationObserver(() => {
    console.log("DOM updated, keeping script active.");
});
observer.observe(document.body, { childList: true, subtree: true });

console.log("Spotify Notes: Note script running!");

