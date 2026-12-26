import type { CallDockMode, CallDockVariant } from '@/types/media/call';

const DEFAULTS: Record<CallDockVariant, CallDockMode> = {
    page: 'collapsed',
    battle: 'speaker',
    showConsole: 'strip',
    showStage: 'speaker',
    none: 'collapsed',
};

export function resolveDockMode(
    variant: CallDockVariant,
    stored: Partial<Record<CallDockVariant, CallDockMode>>,
    isPhone: boolean
): CallDockMode {
    if (isPhone) return 'collapsed';

    return stored[variant] ?? DEFAULTS[variant];
}

export function pickSpeaker<T extends { id: string; lastSpokeAt: number }>(
    list: T[],
    now: number,
    fadeMs: number
): T | null {
    let best: T | null = null;

    for (const item of list)
        if (
            item.lastSpokeAt > 0 &&
            now - item.lastSpokeAt <= fadeMs &&
            (!best || item.lastSpokeAt > best.lastSpokeAt)
        )
            best = item;

    return best;
}
