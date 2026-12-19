export type Tone = 'autumn' | 'green';

const PROBE = 32;

/** Autumn = most saturated pixels are red/orange/yellow instead of green. Input: RGBA bytes. */
export function imageTone(data: ArrayLike<number>): Tone {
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

    return sat > 0 && warm / sat > 0.5 ? 'autumn' : 'green';
}

const tones = new Map<string, Tone>();

/** Classifies a catalog image once (browser only; unreadable images stay unclassified). */
export function recordTone(name: string, src: TexImageSource): void {
    if (tones.has(name) || typeof document === 'undefined') return;

    try {
        const canvas = document.createElement('canvas');

        canvas.width = PROBE;
        canvas.height = PROBE;

        const ctx = canvas.getContext('2d');

        if (!ctx) return;

        ctx.drawImage(src as CanvasImageSource, 0, 0, PROBE, PROBE);
        tones.set(name, imageTone(ctx.getImageData(0, 0, PROBE, PROBE).data));
    } catch {
        // cross-origin or unsupported source
    }
}

export const toneOf = (name: string): Tone | undefined => tones.get(name);

/** Variant index `v` over the allowed pool; `want`-toned only when autumn is not allowed and such variants exist (mountains want the warm ones). */
export function pickVariant(variants: string[], v: number, autumnOk: boolean, tone: (n: string) => Tone | undefined = toneOf, want: Tone = 'green'): string {
    const wanted = autumnOk ? [] : variants.filter((n) => tone(n) === want);

    const pool = wanted.length > 0 ? wanted : variants;

    return pool[v % pool.length];
}
