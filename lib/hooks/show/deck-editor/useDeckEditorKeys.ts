'use client';

import { useEffect, useRef } from 'react';

import { chordBlocked } from '@/lib/hooks/common/input/shortcut-guard';

const SORTING = '[aria-roledescription="sortable"][aria-pressed="true"]';

export interface DeckEditorKeyActions {
    step(dir: -1 | 1): void;
    move(dir: -1 | 1): void;
    remove(): void;
    save(): void;
}

export function useDeckEditorKeys(actions: DeckEditorKeyActions): void {
    const latest = useRef(actions);

    useEffect(() => {
        latest.current = actions;
    });

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const mod = e.ctrlKey || e.metaKey;

            const isSave = mod && !e.altKey && e.key.toLowerCase() === 's';

            // swallow the browser "save page" dialog even where the shortcut is blocked
            if (isSave && !e.defaultPrevented) {
                e.preventDefault();

                if (!chordBlocked(e) && !document.querySelector(SORTING))
                    latest.current.save();

                return;
            }

            if (
                e.defaultPrevented ||
                chordBlocked(e) ||
                (e.target as HTMLElement | null)?.closest?.('[role="menu"]') ||
                document.querySelector(SORTING)
            )
                return;

            const { step, move, remove } = latest.current;

            if (mod || e.shiftKey) return;

            const dir =
                e.key === 'ArrowLeft' || e.key === 'ArrowUp'
                    ? -1
                    : e.key === 'ArrowRight' || e.key === 'ArrowDown'
                      ? 1
                      : 0;

            if (dir) {
                e.preventDefault();

                return e.altKey ? move(dir) : step(dir);
            }

            if (!e.altKey && !e.repeat && (e.key === 'Delete' || e.key === 'Backspace')) {
                e.preventDefault();
                remove();
            }
        };

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, []);
}
