import { state } from "./globals.js";
import { getScrollParent } from "./utils";

function positionNoteAboveRow(megaWrapper, songRow) {
    const rect = songRow.getBoundingClientRect();

    megaWrapper.style.visibility = "hidden";
    megaWrapper.style.display = "flex";
    const height = megaWrapper.offsetHeight;

    const left = rect.left + window.scrollX + 20;
    const top = rect.top + window.scrollY - height + 10;

    megaWrapper.style.left = `${left}px`;
    megaWrapper.style.top = `${top}px`;

    megaWrapper.style.visibility = "";
}

export function positionAllNotes() {
    for (const [songRow, mapEntry] of state.notesMap.entries()) {
        const scrollParent = getScrollParent(songRow);
        const megaWrapper = mapEntry?.megaWrapper;

        if (scrollParent && !scrollParent.dataset._noteScrollListenerAttached) {
            scrollParent.addEventListener("scroll", () => positionAllNotes());
            scrollParent.dataset._noteScrollListenerAttached = "true";
        }

            // Position note
        if (megaWrapper && document.body.contains(megaWrapper)) {
            positionNoteAboveRow(megaWrapper, songRow);
        }

        if (mapEntry && mapEntry.warningMessage && megaWrapper && document.body.contains(megaWrapper)) {
            const rect = megaWrapper.getBoundingClientRect();
            const warningMessage = mapEntry.warningMessage;
            warningMessage.style.left = `${rect.left + window.scrollX}px`;
            warningMessage.style.top = `${rect.top + window.scrollY - warningMessage.offsetHeight - 8}px`;
        }
    }
}