import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';

import { generateWorld } from '@/lib/utils/terrain/generate/world';
import { randomWorldParams, type ReliefType, type WorldParams } from '@/lib/utils/terrain/generate/world/params';
import { scatterAutoStamps } from '@/lib/utils/terrain/world/stamps/auto-stamps';
import type { TerrainStyle } from '@/types/maps/terrain';

const USUAL = { w: 4096, h: 2731 };

const PREVIEW = { w: 768, h: 512 };

const WIDE = { w: 4096, h: 2048 };

const SQUARE = { w: 4096, h: 4096 };

const TALL = { w: 333, h: 500 };

interface Case {
    seed: number;
    size: { w: number; h: number };
    worldScale: number;
    style?: TerrainStyle;
    relief?: ReliefType;
    params?: Partial<WorldParams>;
    extra?: Record<string, unknown>;
}

const CASES: Case[] = [
    { seed: 3, size: USUAL, worldScale: 3 },
    { seed: 3, size: PREVIEW, worldScale: 3 },
    { seed: 11, size: USUAL, worldScale: 1, relief: 'rift', params: { volcanoes: true } },
    { seed: 42, size: WIDE, worldScale: 1, relief: 'islands' },
    { seed: 5, size: SQUARE, worldScale: 4, params: { volcanoes: true, glaciers: true } },
    { seed: 77, size: TALL, worldScale: 2, style: 'ink' },
    { seed: 2147483647, size: PREVIEW, worldScale: 4, relief: 'rift', params: { windDir: -1, rivers: 30 } },
    { seed: 0, size: USUAL, worldScale: 2, extra: { clouds: false, settlements: false } },
];

const sha = (...parts: (string | Uint8Array)[]) => {
    const hash = createHash('sha1');

    for (const part of parts) hash.update(part);

    return hash.digest('hex').slice(0, 16);
};

function fingerprint({ seed, size, worldScale, style = 'color', relief, params, extra }: Case) {
    const base = randomWorldParams(seed);

    const { scene, masks } = generateWorld({
        seed,
        size,
        style,
        params: { ...base, ...(relief && { relief }), ...params },
        extra: { worldScale, ...extra },
    });

    const auto = (['painted', 'schematic'] as const).map((look) =>
        JSON.stringify(scatterAutoStamps(masks, size, seed, style, { worldScale, look, tone: style === 'ink' ? 'inkarnate' : 'bright' }))
    );

    return [
        `${masks.w}x${masks.h}x${masks.data.length}`,
        sha(...masks.data.map((d) => new Uint8Array(d.buffer, d.byteOffset, d.byteLength))),
        sha(JSON.stringify(scene)),
        sha(...auto),
    ].join(' ');
}

// The same seed and settings give the same map for good: a saved seed is a promise. Size, masks, scene, automatic stamps.
describe('generateWorld golden', () => {
    it.each(CASES)('seed $seed, $size.w x $size.h, scale $worldScale', (input) => {
        expect(fingerprint(input)).toMatchSnapshot();
    });
});
