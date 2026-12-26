import { STAMP_TONES } from '@/lib/constants/terrain/stamp-tones';
import { stampVariants } from '@/lib/constants/terrain/stamps';
import type { TerrainStyle } from '@/types/maps/terrain';

export type Tone = 'autumn' | 'green';

/** How many of the saturated pixels are red, orange or yellow instead of green, 0 to 1. Input: RGBA bytes. */
export function warmShare(data: ArrayLike<number>): number {
    let warm = 0;

    let sat = 0;

    for (let i = 0; i + 3 < data.length; i += 4) {
        if (data[i + 3] < 128) continue;

        const r = data[i] / 255;

        const g = data[i + 1] / 255;

        const b = data[i + 2] / 255;

        const max = Math.max(r, g, b);

        const d = max - Math.min(r, g, b);

        if (max < 0.2 || d / max < 0.3) continue;

        const hue = max === r ? (((g - b) / d + 6) % 6) * 60 : max === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;

        sat++;

        if (hue < 65 || hue > 335) warm++;
    }

    return sat > 0 ? warm / sat : 0;
}

/** The same on the page and in a worker, whether the pictures are loaded or not. */
const tones = new Map<string, Tone>(
    Object.entries(STAMP_TONES).flatMap(([key, marks]) => {
        const [style, cat] = key.split('/') as [TerrainStyle, string];

        return stampVariants(style, cat).map((name, i): [string, Tone] => [name, marks[i] === 'w' ? 'autumn' : 'green']);
    })
);

export const toneOf = (name: string): Tone | undefined => tones.get(name);

/** Variant index `v` over the allowed pool; `want`-toned only when autumn is not allowed and such variants exist (mountains want the warm ones). */
export function pickVariant(variants: string[], v: number, autumnOk: boolean, tone: (n: string) => Tone | undefined = toneOf, want: Tone = 'green'): string {
    const wanted = autumnOk ? [] : variants.filter((n) => tone(n) === want);

    const pool = wanted.length > 0 ? wanted : variants;

    return pool[v % pool.length];
}
