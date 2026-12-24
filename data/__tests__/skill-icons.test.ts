import { describe, expect, it } from 'vitest';

import {
    BRANCH_ICONS,
    SKILL_ICONS,
    SPELL_ICONS,
} from '@/data/skill-icons';

describe('skill icons map', () => {
    it('has no key collisions between skills and branches', () => {
        const overlap = Object.keys(SKILL_ICONS).filter(
            (k) => k in BRANCH_ICONS
        );

        expect(overlap).toEqual([]);
    });

    it('uses only H5 wiki source files', () => {
        for (const file of [
            ...Object.values(SKILL_ICONS),
            ...Object.values(BRANCH_ICONS),
        ]) {
            expect(file).toMatch(
                /^(H5(Icon-)?[A-Za-z]+|Chieftain icon)\.(png|PNG)$/
            );
        }
    });

    it('covers 8 branches × (branch + 3 levels) and 4 suppression mains', () => {
        expect(Object.keys(BRANCH_ICONS)).toHaveLength(36);
    });

    it('has 32 racial icons from H5 racial skills', () => {
        const racial = Object.entries(SKILL_ICONS).filter(([k]) =>
            k.startsWith('racial-')
        );

        expect(racial).toHaveLength(32);

        for (const [, file] of racial) {
            expect(file).toMatch(
                /^H5(Basic|Advanced|Expert|Ultimate)[A-Za-z]+\.png$/
            );
        }
    });

    it('has 57 spell icons', () => {
        expect(Object.keys(SPELL_ICONS)).toHaveLength(57);
    });
});
