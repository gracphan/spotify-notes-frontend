import { state } from "./globals";

export function getCurrentPlaylistId() {
    const match = window.location.pathname.match(/playlist\/([a-zA-Z0-9]+)/);
    return match ? match[1] : null;
}

export function getCurrentPlaylistName() {
    const titleElement = document.querySelector('[data-testid="entityTitle"]');
    return titleElement ? titleElement.textContent.trim() : null;
}

export function getSongIdFromRow(songRow) {
    const trackLink = songRow.querySelector('a[href^="/track/"]');
    if (!trackLink) return null;

    const match = trackLink.getAttribute("href").match(/track\/([a-zA-Z0-9]+)/);
    return match ? match[1] : null;
}

export function getSongNameFromRow(songRow) {
    const nameElement = songRow.querySelector('[data-testid="track-name"]');
    return nameElement ? nameElement.textContent.trim() : null;
}

export function getScrollParent(el) {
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

export function removeCurrentNoteIfAny() {
    console.log("RemovingCurrentNote");
    if (state.currentNote && document.body.contains(state.currentNote)) {
        state.currentNote.remove();
    }
    state.currentNote = null;
    state.isHoveringNote = false;
}

export function placeCaretAtEnd(el) {
    const range = document.createRange();
    const sel = window.getSelection();
    range.selectNodeContents(el);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
}
