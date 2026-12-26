import type { SheetEffectEntry } from './schema';

import { MINUTES_PER_DAY } from '@/lib/constants/campaign/game-clock';

export type SheetEffectLeft = { unit: 'days' | 'hours' | 'minutes'; n: number };

export function sheetEffectLeft(minutes: number): SheetEffectLeft {
    const m = Math.max(1, Math.ceil(minutes));

    if (m >= MINUTES_PER_DAY)
        return { unit: 'days', n: Math.ceil(m / MINUTES_PER_DAY) };

    return m >= 60
        ? { unit: 'hours', n: Math.ceil(m / 60) }
        : { unit: 'minutes', n: m };
}

export function liveSheetEffects(
    entries: SheetEffectEntry[],
    gameMinutes: number | undefined
): { entry: SheetEffectEntry; left: SheetEffectLeft }[] {
    return entries
        .filter((e) => gameMinutes === undefined || e.expiresAt > gameMinutes)
        .map((entry) => ({
            entry,
            left: sheetEffectLeft(
                gameMinutes === undefined ? 0 : entry.expiresAt - gameMinutes
            ),
        }));
}
