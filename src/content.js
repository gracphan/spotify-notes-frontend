// Description: interacts with Spotify page
console.log("Spotify Notes extension loaded!");

//TODO
/*
document.addEventListener('contextmenu', e => {
  const songRow = e.target.closest('div[data-testid="tracklist-row"]');
  console.log('Right-clicked element:', e.target);
  if (songRow) {
    console.log('Song row detected:', songRow);
  }
});*/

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
    const privacy = editor.querySelector('input[name="privacy"]:checked').value;
    saveNote(songRow, text, privacy);
    editor.remove();
  });

  cancelBtn.addEventListener("click", () => {
    editor.remove();
  });
}


function saveNote(songRow, text, privacy) {
  const playlistId = getCurrentPlaylistId();
  const songId = getSongIdFromRow(songRow);
  if (!playlistId || !songId) return;

  const userId = getCurrentUserId() || "guest";
  const noteKey = `${playlistId}::${songId}`;
  const noteObj = { userId, playlistId, songId, text, privacy };

  chrome.storage.local.get(["spotifyNotes"], (result) => {
    const notes = result.spotifyNotes || {};
    notes[noteKey] = noteObj;
    chrome.storage.local.set({ spotifyNotes: notes }, () => {
      console.log("Note saved", noteObj);
    });
  });
}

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

    // Figure out how this works
    if (from && from !== to) {
        hideNote(from);
    }
});

document.addEventListener("contextmenu", (event) => {
    const songRow = event.target.closest('div[data-testid="tracklist-row"]');
    if (!songRow) return;

    event.preventDefault(); // disables default right-click menu

    showNoteEditor(songRow, event.pageX, event.pageY)
});

// Figure out how this works
// MutationObserver to keep script active after Spotify updates the page
let observer = new MutationObserver(() => {
    console.log("DOM updated, keeping script active.");
});
observer.observe(document.body, { childList: true, subtree: true });

console.log("Spotify Notes: Note script running!");

/*

// Firebase (modular CDN imports)
const firebaseAppModule = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js");
const firebaseAuthModule = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");
const firebaseFirestoreModule = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");

const { initializeApp } = firebaseAppModule;
const { getAuth } = firebaseAuthModule;
const {
  getFirestore,
  collection,
  addDoc,
  deleteDoc,
  doc,
  query,
  where,
  getDocs,
  serverTimestamp
} = firebaseFirestoreModule;

// Initialize Firebase (only once)
const firebaseConfig = {
  apiKey: "AIzaSyC1PXUIXJxJeu6YbEJ0ewkthDeLuyxtevA",
  authDomain: "spotify-notes-40f50.firebaseapp.com",
  projectId: "spotify-notes-40f50",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// import { createNoteFirebase, deleteNoteFirebase } from "./firebaseClient.js";

// Description: interacts with Spotify page
console.log("Spotify Notes extension loaded!");
document.body.style.border = "5px solid red";

// Map to keep track of notes for each song row
const notes = new Map();

// HELPER FUNCTIONS
async function createNoteFirebase({ userId, playlistId, songId, text, privacy }) {
  return await addDoc(collection(db, "notes"), {
    userId,
    playlistId,
    songId,
    text,
    privacy,
    timestamp: serverTimestamp(),
  });
}

async function deleteNoteFirebase({ userId, playlistId, songId }) {
  const q = query(
    collection(db, "notes"),
    where("userId", "==", userId),
    where("playlistId", "==", playlistId),
    where("songId", "==", songId)
  );

  const snapshot = await getDocs(q);
  for (const docSnap of snapshot.docs) {
    await deleteDoc(doc(db, "notes", docSnap.id));
  }
}

// NORMAL FUNCTIONS
function createNoteElement(text) {
    let note = document.createElement("div");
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
    const note = createNoteElement(text);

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

function showNoteEditor(songRow, x, y) {
    // Remove existing editor if any
    let existingEditor = document.getElementById("spotify-note-editor");
    if (existingEditor) existingEditor.remove();

    // Create editor container
    let editor = document.createElement("div");
    editor.id = "spotify-note-editor";
    Object.assign(editor.style, {
        position: "absolute",
        left: x + "px",
        top: y + "px",
        background: "#222",
        color: "white",
        padding: "10px",
        borderRadius: "8px",
        zIndex: "1100",
        width: "280px",
        boxShadow: "0 0 8px rgba(0,0,0,0.7)",
        fontFamily: "Arial, sans-serif"
    });

    // Inner HTML for textarea + public/private toggle + buttons
    editor.innerHTML = `
        <label>Note:</label><br/>
        <textarea id="note-text" rows="4" style="width:100%; margin-top:5px;"></textarea><br/>
        <label><input type="radio" name="privacy" value="private" checked> Private</label>
        <label style="margin-left:10px;"><input type="radio" name="privacy" value="public"> Public</label><br/><br/>
        <button id="save-note-btn">Save</button>
        <button id="cancel-note-btn">Cancel</button>
    `;

    document.body.appendChild(editor);

    // Load existing note text and privacy here from storage if you want (later)

    // Button event handlers
    document.getElementById("save-note-btn").onclick = () => {
        let text = document.getElementById("note-text").value.trim();
        let privacy = editor.querySelector('input[name="privacy"]:checked').value;
        saveNote(songRow, text, privacy);
        editor.remove();
    };

    document.getElementById("cancel-note-btn").onclick = () => {
        editor.remove();
    };
}

async function writeNote(songRow, text, privacy) {
  let playlistId = getCurrentPlaylistId(); 
  let songId = getSongIdFromRow(songRow);

  const user = getAuth().currentUser;
  if (!user || !playlistId || !songId) return;

  const noteObj = {
    userId: user.uid,
    playlistId,
    songId,
    text,
    privacy
  };

  try {
    await createNoteFirebase(noteObj);
    console.log("Note saved to Firestore:", noteObj);
  } catch (err) {
    console.error("Error saving note", err);
  }
}

async function eraseNote(songRow) {
  let playlistId = getCurrentPlaylistId(); 
  let songId = getSongIdFromRow(songRow);

  const user = getAuth().currentUser;
  if (!user || !playlistId || !songId) {
    console.error("Missing user or IDs");
    return;
  }

  try {
    await deleteNoteFirebase({
      userId: user.uid,
      playlistId,
      songId
    });
    console.log("✅ Note deleted for", songId);
  } catch (err) {
    console.error("❌ Failed to delete note", err);
  }
}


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

document.addEventListener("contextmenu", (event) => {
    const songRow = event.target.closest('div[data-testid="tracklist-row"]');
    if (!songRow) return;

    event.preventDefault(); // disables default right-click menu

    showNoteEditor(songRow, event.pageX, event.pageY)
});

// Figure out how this works
// MutationObserver to keep script active after Spotify updates the page
let observer = new MutationObserver(() => {
    console.log("DOM updated, keeping script active.");
});
observer.observe(document.body, { childList: true, subtree: true });

console.log("Spotify Notes: Note script running!");

/*
chrome.runtime.onMessage.addListener((message) => {
  if (message.status === "token_saved") {
    console.log("✅ Spotify token was saved.");
  }

  if (message.error === "token_error") {
    console.error("❌ Error saving Spotify token:", message.details);
  }
});*/
/*
document.addEventListener("contextmenu", (event) => {
  console.log("👋 Right-clicked on:", event.target);

  const songRow = event.target.closest('div[data-testid="tracklist-row"]');
  if (!songRow) {
    console.log("❌ No matching song row found");
    return;
  }

  event.preventDefault();
  console.log("✅ Song row matched. Showing editor...");
  showNoteEditor(songRow, event.pageX, event.pageY);
});
*/