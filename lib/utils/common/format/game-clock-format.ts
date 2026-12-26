import { MINUTES_PER_DAY } from '@/lib/constants/campaign/game-clock';

const pad = (n: number) => String(n).padStart(2, '0');

export function clockParts(minutes: number): {
    day: number;
    hh: string;
    mm: string;
} {
    const safe = Math.max(0, Math.floor(minutes));

    const inDay = safe % MINUTES_PER_DAY;

    return {
        day: Math.floor(safe / MINUTES_PER_DAY) + 1,
        hh: pad(Math.floor(inDay / 60)),
        mm: pad(inDay % 60),
    };
}
