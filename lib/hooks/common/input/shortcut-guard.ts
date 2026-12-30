'use client';

import { useEffect } from 'react';

import { createExternalStore } from '@/lib/hooks/common/external-store';

const TYPING = 'input, textarea, select, [contenteditable]';

const DIALOG = '[role="dialog"]:not([data-workbench]), [role="alertdialog"]';

// these take letters as typeahead without preventing the event
const PICKER = '[role="menu"], [role="listbox"], [role="combobox"]';

const suppressions = createExternalStore(0);

export const underDialog = () => !!document.querySelector(DIALOG);

/** Modifier chords (Ctrl/Cmd+key) are only blocked while typing or under an open dialog other than the one around `own`. */
export function chordBlocked(e: KeyboardEvent, own?: Element | null): boolean {
    const target = e.target as HTMLElement | null;

    if (target?.closest?.(TYPING) || target?.isContentEditable) return true;

    return Array.from(document.querySelectorAll(DIALOG)).some(
        (dialog) => !own || !dialog.contains(own)
    );
}

/** Single-key shortcuts must not fire while typing, with a modifier held, or under an open dialog, menu or select. */
export function shortcutBlocked(
    e: KeyboardEvent,
    own?: Element | null
): boolean {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return true;

    const target = e.target as Partial<Element> | null;

    return !!target?.closest?.(PICKER) || chordBlocked(e, own);
}

/** True while a surface that binds the same single keys (e.g. the show editor) is mounted. */
export const singleKeysSuppressed = () => suppressions.get() > 0;

export function useSuppressSingleKeys(active = true): void {
    useEffect(() => {
        if (!active) return;

        suppressions.set((n) => n + 1);

        return () => suppressions.set((n) => n - 1);
    }, [active]);
}
