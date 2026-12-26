'use client';

import { useEffect, useRef } from 'react';

import type { ShowControl } from './useShowControl';

import { shortcutBlocked } from '@/lib/hooks/common/input/shortcut-guard';
import type { ShowCommand } from '@/types/media/show';

const ARROWS: Partial<Record<string, ShowCommand>> = {
    ArrowRight: { action: 'next' },
    ArrowLeft: { action: 'prev' },
};

const LETTERS: Partial<Record<string, ShowCommand>> = {
    KeyB: { action: 'curtain' },
};

// widgets that move their own selection with the arrows
const ARROW_OWNERS = ['tablist', 'slider', 'menu', 'listbox', 'radiogroup']
    .map((role) => `[role="${role}"]`)
    .join(', ');

const ownsArrows = (e: KeyboardEvent) =>
    !!ARROWS[e.key] &&
    !!(e.target as Partial<Element> | null)?.closest?.(ARROW_OWNERS);

export function useShowKeys(
    control: ShowControl | null,
    extraKeys: Record<string, () => void> = {},
    // run after the show command in flight instead of being dropped: the server rejects parallel writes by seq
    queuedKeys: Record<string, () => void> = {}
): void {
    const inFlight = useRef(false);

    const queued = useRef<string | null>(null);

    const latest = useRef({ control, extraKeys, queuedKeys });

    const active = control !== null;

    useEffect(() => {
        latest.current = { control, extraKeys, queuedKeys };
    });

    const flush = useRef(() => {
        const { control, queuedKeys } = latest.current;

        const code = queued.current;

        if (!code || inFlight.current || !control || control.pending) return;

        queued.current = null;
        queuedKeys[code]?.();
    });

    useEffect(() => flush.current());

    useEffect(() => {
        if (!active) return;

        const onKey = (e: KeyboardEvent) => {
            const { control, extraKeys, queuedKeys } = latest.current;

            const later = queuedKeys[e.code];

            const cmd: ShowCommand | (() => void) | undefined =
                ARROWS[e.key] ??
                LETTERS[e.code] ??
                extraKeys[e.code] ??
                later;

            if (!cmd || e.defaultPrevented) return;

            if (shortcutBlocked(e) || ownsArrows(e)) return;

            e.preventDefault();

            if (e.repeat || !control) return;

            if (inFlight.current || control.pending) {
                if (e.code in queuedKeys) queued.current = e.code;

                return;
            }

            if (typeof cmd === 'function') return cmd();

            inFlight.current = true;
            void control.send(cmd).finally(() => {
                inFlight.current = false;
                flush.current();
            });
        };

        window.addEventListener('keydown', onKey);

        return () => {
            queued.current = null;
            window.removeEventListener('keydown', onKey);
        };
    }, [active]);
}
