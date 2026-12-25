import { describe, expect, it } from 'vitest';

import { landObjectTypes, seaObjectTypes } from '../object-types';
import { available, symbolFor } from '../symbols';

import { PAINTED_EXTRA_SYMBOLS, SEA_STAMP_CATEGORIES, WORLD_SYMBOLS } from '@/lib/constants/terrain/world-channels';

describe('object types', () => {
    it.each([['color', 'painted'], ['color', 'schematic'], ['ink', 'painted'], ['ink', 'schematic']] as const)('every placeable symbol of %s/%s has a type', (style, look) => {
        const listed = new Set([...landObjectTypes(style, look), ...seaObjectTypes(style)].flatMap((x) => x.stamps));

        const sea: readonly string[] = SEA_STAMP_CATEGORIES;

        const ids = [
            ...WORLD_SYMBOLS.filter((id) => !sea.includes(id)).map((id) => symbolFor(style, id, look)),
            ...SEA_STAMP_CATEGORIES.map((id) => symbolFor(style, id, 'painted')),
            ...(look === 'painted' ? PAINTED_EXTRA_SYMBOLS : []),
        ];

        expect(available(style, ids).filter((id) => !listed.has(id))).toEqual([]);
    });
});
