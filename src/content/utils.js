import { state } from "./globals.js";
import { displayNote } from "./noteDisplay.js"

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
    const link = songRow.querySelector('a[data-testid="internal-track-link"]');
    if (!link) return null;

    const nameDiv = link.querySelector('div[data-encore-id="text"]');
    return nameDiv ? nameDiv.textContent.trim() : null;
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

export function createElementWithClass(tag, className) {
    const el = document.createElement(tag);
    el.className = className;
    return el;
}

export function createButton(label, onClick) {
    const btn = document.createElement("button");
    btn.textContent = label;
    btn.addEventListener("click", onClick);
    return btn;
}

export function removeCurrentNoteIfAny() {
    console.log("removeCurrentNote");
    const songRow = state.currentSongRow;
    const mapEntry = state.notesMap.get(songRow);
    if (!songRow || !mapEntry) return;

    if (mapEntry.hideTimeout) {
        clearTimeout(mapEntry.hideTimeout);
    }

    // Remove megaWrapper from DOM
    if (mapEntry.megaWrapper && document.body.contains(mapEntry.megaWrapper)) {
        mapEntry.megaWrapper.remove();
    }

    if (mapEntry.warningMessage) {
        mapEntry.warningMessage.remove();
        mapEntry.warningMessage = null;
    }

    state.notesMap.delete(songRow);
    state.currentNote = null;
    state.currentSongRow = null;
    state.isHoveringNote = false;
}

export function createLockIcon(isPublic) {
    const svgNS = "http://www.w3.org/2000/svg";

    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("fill", "white");
    svg.setAttribute("viewBox", "0 0 576 512");

    const path = document.createElementNS(svgNS, "path");
    if (isPublic) {
        // Unlocked icon
        path.setAttribute("d", "M352 144c0-44.2 35.8-80 80-80s80 35.8 80 80l0 48c0 17.7 14.3 32 32 32s32-14.3 32-32l0-48C576 64.5 511.5 0 432 0S288 64.5 288 144l0 48L64 192c-35.3 0-64 28.7-64 64L0 448c0 35.3 28.7 64 64 64l320 0c35.3 0 64-28.7 64-64l0-192c0-35.3-28.7-64-64-64l-32 0 0-48z");
    } else {
        // Locked icon
        path.setAttribute("d", "M144 144l0 48 160 0 0-48c0-44.2-35.8-80-80-80s-80 35.8-80 80zM80 192l0-48C80 64.5 144.5 0 224 0s144 64.5 144 144l0 48 16 0c35.3 0 64 28.7 64 64l0 192c0 35.3-28.7 64-64 64L64 512c-35.3 0-64-28.7-64-64L0 256c0-35.3 28.7-64 64-64l16 0z");
    }

    svg.appendChild(path);
    return svg;
}

function createArrowIcon(isUp) {
    const svgNS = "http://www.w3.org/2000/svg";

    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("fill", "white");
    svg.setAttribute("viewBox", "0 0 448 512");

    const path = document.createElementNS(svgNS, "path");
    if (isUp) {
        // Up arrow
        path.setAttribute("d", "M201.4 137.4c12.5-12.5 32.8-12.5 45.3 0l160 160c12.5 12.5 12.5 32.8 0 45.3s-32.8 12.5-45.3 0L224 205.3 86.6 342.6c-12.5 12.5-32.8 12.5-45.3 0s-12.5-32.8 0-45.3l160-160z");
    } else {
        // Down arrow
        path.setAttribute("d", "M201.4 374.6c12.5 12.5 32.8 12.5 45.3 0l160-160c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L224 306.7 86.6 169.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l160 160z");
    }
    svg.appendChild(path);
    return svg;
}

export function createArrowContainer(songRow) {
    const upArrow = createElementWithClass("div", "arrow-icon");
    const svgUp = createArrowIcon(isUp = true);
    upArrow.append(svgUp);

    const downArrow = createElementWithClass("div", "arrow-icon");
    const svgDown = createArrowIcon(isUp = false);
    downArrow.append(svgDown);

    const arrowContainer = createElementWithClass("div", "arrow-container");
    arrowContainer.append(upArrow, downArrow);

    upArrow.addEventListener("click", () => {
        const mapEntry = state.notesMap.get(songRow);
        if (!mapEntry) return;

        const songId = getSongIdFromRow(songRow);
        if (!state.playlistId || !songId) return;

        const cacheKey = `${state.playlistId}::${songId}`;
        const cacheEntry = state.noteCache[cacheKey];
        if (!cacheEntry) return;
        const { notesForSong, activeIndex } = cacheEntry;

        const nextIndex = (activeIndex + 1) % notesForSong.length;
        cacheEntry.activeIndex = nextIndex;
        const nextNote = notesForSong[nextIndex];

        displayNote(songRow, nextNote.text, nextNote.displayName, nextNote.userId, false, nextNote.visibility);
    });

    downArrow.addEventListener("click", () => {
        const mapEntry = state.notesMap.get(songRow);
        if (!mapEntry) return;

        const songId = getSongIdFromRow(songRow);
        if (!state.playlistId || !songId) return;

        const cacheKey = `${state.playlistId}::${songId}`;
        const cacheEntry = state.noteCache[cacheKey];
        if (!cacheEntry) return;
        const { notesForSong, activeIndex } = cacheEntry;

        const nextIndex = (activeIndex - 1 + notesForSong.length) % notesForSong.length;
        cacheEntry.activeIndex = nextIndex;
        const nextNote = notesForSong[nextIndex];

        displayNote(songRow, nextNote.text, nextNote.displayName, nextNote.userId, false, nextNote.visibility);
    });

    return arrowContainer;
}

export function placeCaretAtEnd(el) {
    const range = document.createRange();
    const sel = window.getSelection();
    range.selectNodeContents(el);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
}