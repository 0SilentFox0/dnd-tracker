const BLOCK = 64;

const FLOOR = 0.005;

const luma = (px: Uint8Array, i: number): number =>
    (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;

export function edgeSeam(px: Uint8Array, w: number, h: number): number {
    let sum = 0;

    for (let y = 0; y < h; y++) {
        const a = y * w * 3;

        const b = (y * w + w - 1) * 3;

        for (let c = 0; c < 3; c++) sum += Math.abs(px[a + c] - px[b + c]);
    }

    for (let x = 0; x < w; x++) {
        const a = x * 3;

        const b = ((h - 1) * w + x) * 3;

        for (let c = 0; c < 3; c++) sum += Math.abs(px[a + c] - px[b + c]);
    }

    return sum / ((h + w) * 3 * 255);
}

export function lumaStats(
    px: Uint8Array,
    w: number,
    h: number
): { mean: number; sigma: number } {
    const n = w * h;

    let mean = 0;

    for (let i = 0; i < n; i++) mean += luma(px, i * 3);

    mean /= n;

    let variance = 0;

    for (let i = 0; i < n; i++) variance += (luma(px, i * 3) - mean) ** 2;

    return { mean, sigma: Math.sqrt(variance / n) };
}

export function focusRatio(px: Uint8Array, w: number, h: number): number {
    const sigmas: number[] = [];

    for (let by = 0; by + BLOCK <= h; by += BLOCK) {
        for (let bx = 0; bx + BLOCK <= w; bx += BLOCK) {
            const block = new Uint8Array(BLOCK * BLOCK * 3);

            for (let y = 0; y < BLOCK; y++) {
                const from = ((by + y) * w + bx) * 3;

                block.set(px.subarray(from, from + BLOCK * 3), y * BLOCK * 3);
            }

            sigmas.push(lumaStats(block, BLOCK, BLOCK).sigma);
        }
    }

    if (!sigmas.length) return 1;

    const sorted = [...sigmas].sort((a, b) => a - b);

    const median = sorted[Math.floor(sorted.length / 2)];

    const max = sorted[sorted.length - 1];

    return max === 0 ? 1 : max / Math.max(median, FLOOR);
}

export const TEXTURE_LIMITS = {
    edgeSeam: 0.06,
    lumaMean: { min: 0.18, max: 0.62 },
    wallLumaMin: 0.1,
    lumaSigma: 0.18,
    focusRatio: 2,
} as const;

export function checkTextureLimits(
    m: { seam: number; mean: number; sigma: number; focus: number },
    layer: 'ground' | 'wallfill'
): string[] {
    const L = TEXTURE_LIMITS;

    const failures: string[] = [];

    if (m.seam > L.edgeSeam) failures.push('seam');

    if (m.mean < (layer === 'wallfill' ? L.wallLumaMin : L.lumaMean.min) || m.mean > L.lumaMean.max)
        failures.push('luma');

    if (m.sigma > L.lumaSigma) failures.push('sigma');

    if (m.focus > L.focusRatio) failures.push('focus');

    return failures;
}
