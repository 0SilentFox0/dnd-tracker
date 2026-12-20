'use client';

import { useEffect } from 'react';

import { createExternalStore } from './external-store';

const TYPING = 'input, textarea, select, [contenteditable]';

const DIALOG = '[role="dialog"]:not([data-workbench]), [role="alertdialog"]';

const suppressions = createExternalStore(0);

/** Modifier chords (Ctrl/Cmd+key) are only blocked while typing or under an open dialog. */
export function chordBlocked(e: KeyboardEvent): boolean {
    const target = e.target as HTMLElement | null;

    if (target?.closest?.(TYPING) || target?.isContentEditable) return true;

    return !!document.querySelector(DIALOG);
}

/** Single-key shortcuts must not fire while typing, with a modifier held, or under an open dialog. */
export function shortcutBlocked(e: KeyboardEvent): boolean {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return true;

    return chordBlocked(e);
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
