// globals.js
export const state = {
    currentUserId: null,
    currentUserDisplayName: null,
    
    playlistId: null,
    playlistName: null,
    playlistOwnerId: null,

    currentNote: null, // Tracks which note is currently being displayed
    currentSongRow: null,
    fadingNote: null,
    fadingRow: null,
    lastHoveredRow: null,

    // Flags
    isCreatingNote: false,
    inEditMode: false, 
    isHoveringNote: false,

    noteCache: {}, // Caches notes for that page. key: `${playlistId}::${songId}`, value: { notesForSong: [], activeIndex: 0 }
    notesMap: new Map(), // Tracks currently visible notes and their timeouts
    collaboratorCache: [] // Caches collaborators for that page
};
