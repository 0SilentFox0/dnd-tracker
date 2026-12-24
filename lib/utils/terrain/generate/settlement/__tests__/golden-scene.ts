import { createHash } from 'node:crypto';

import { DEFAULT_LOCATION_PARAMS, type LocationGenParams, NAME_PARTS } from '@/lib/utils/terrain/generate/settlement/params';
import { generateLocationScene } from '@/lib/utils/terrain/generate/settlement/scene';

const NAMES = {
    prefix: Array.from({ length: NAME_PARTS.prefix }, (_, i) => `P${i}`),
    suffix: Array.from({ length: NAME_PARTS.suffix }, (_, i) => `s${i}`),
    subtitle: 'sub',
};

const PICTURE = { w: 4096, h: 2926 };

export const goldenScene = (seed: number, params: Partial<LocationGenParams>, size = PICTURE) =>
    generateLocationScene({ seed, size, style: 'color' }, { ...DEFAULT_LOCATION_PARAMS, ...params }, NAMES);

export function hashOf(...parts: (string | NodeJS.ArrayBufferView)[]): string {
    const hash = createHash('sha1');

    for (const part of parts) hash.update(part);

    return hash.digest('hex').slice(0, 12);
}
