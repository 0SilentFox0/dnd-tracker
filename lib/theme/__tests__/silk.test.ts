import { describe, expect, it } from 'vitest';

import { SPELL_LEVEL_SILK } from '@/lib/constants/spells/spells';
import { contrastRatio } from '@/lib/theme/contrast-text-color';
import { mixHex, SILK_INK, SILK_SHEEN, silkTone } from '@/lib/theme/silk';

const SCHOOLS = [
    '#4a7fd1',
    '#d18b2c',
    '#c9b458',
    '#d1589b',
    '#cb4431',
    '#8b5cd1',
    '#a34c38',
    '#5f8b3c',
    '#2ba39a',
    '#6d7177',
    '#ffffff',
    '#000000',
    '#ffff00',
    '#00ff00',
    '#00ffff',
    '#fff',
    'not a colour',
];

const read = (silk: string) =>
    contrastRatio(mixHex(silk, '#ffffff', SILK_SHEEN), SILK_INK);

describe('silkTone', () => {
    it.each([...SCHOOLS, ...SPELL_LEVEL_SILK])(
        'keeps the ink readable on %s',
        (color) => {
            const { rest, lit } = silkTone(color);

            expect(read(rest)).toBeGreaterThanOrEqual(4.5);
            expect(read(lit)).toBeGreaterThanOrEqual(4.5);
        }
    );

    it('keeps the hue recognisable', () => {
        const channels = (hex: string) =>
            [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

        const [r, g, b] = channels(silkTone('#2266ee').rest);

        expect(b).toBeGreaterThan(Math.max(r ?? 0, g ?? 0));

        const [r2, g2, b2] = channels(silkTone('#22aa33').rest);

        expect(g2).toBeGreaterThan(Math.max(r2 ?? 0, b2 ?? 0));
    });
});
