// globals.js
export const state = {
    currentUserId: null,
    currentUserDisplayName: null,
    playlistId: null,
    currentNote: null, // Tracks which note is currently being displayed
    currentSongRow: null,

    // Flags
    isCreatingNote: false,
    inEditMode: false, 
    isHoveringNote: false,

    noteCache: {}, // Caches notes for that page
    notesMap: new Map(), // Tracks currently visible notes and their timeouts
    collaboratorCache: [] // Caches collaborators for that page
};
