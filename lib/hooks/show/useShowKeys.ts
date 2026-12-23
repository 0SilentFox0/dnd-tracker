'use client';

import { useEffect, useRef } from 'react';

import type { ShowControl } from './useShowControl';

import { shortcutBlocked } from '@/lib/hooks/common/shortcut-guard';
import type { ShowCommand } from '@/types/show';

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
    extraKeys: Record<string, () => void> = {}
): void {
    const inFlight = useRef(false);

    const latest = useRef({ control, extraKeys });

    const active = control !== null;

    useEffect(() => {
        latest.current = { control, extraKeys };
    });

    useEffect(() => {
        if (!active) return;

        const onKey = (e: KeyboardEvent) => {
            const { control, extraKeys } = latest.current;

            const cmd: ShowCommand | (() => void) | undefined =
                ARROWS[e.key] ?? LETTERS[e.code] ?? extraKeys[e.code];

            if (!cmd || e.defaultPrevented) return;

            if (shortcutBlocked(e) || ownsArrows(e)) return;

            e.preventDefault();

            if (e.repeat || inFlight.current || !control || control.pending)
                return;

            if (typeof cmd === 'function') return cmd();

            inFlight.current = true;
            void control.send(cmd).finally(() => (inFlight.current = false));
        };

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [active]);
}
