'use client';

import { useEffect, useRef } from 'react';

import { chordBlocked } from '@/lib/hooks/common/shortcut-guard';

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
            if (
                e.defaultPrevented ||
                chordBlocked(e) ||
                (e.target as HTMLElement | null)?.closest?.('[role="menu"]') ||
                document.querySelector(SORTING)
            )
                return;

            const { step, move, remove, save } = latest.current;

            const mod = e.ctrlKey || e.metaKey;

            if (mod && !e.altKey && e.key.toLowerCase() === 's') {
                e.preventDefault();

                return save();
            }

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
