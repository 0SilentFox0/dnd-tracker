import { describe, expect, it } from 'vitest';

import { NonRandomEffectSchema } from '@/lib/utils/abilities/schema/effects/effects';
import { SpellTargetingSchema } from '@/lib/utils/spells/model/schema';

const parse = (t: unknown) => SpellTargetingSchema.safeParse(t).success;

describe('formula targeting schema', () => {
    it('accepts formulas in range, maxTargets and zone rounds', () => {
        expect(parse({ kind: 'enemy', range: { formula: 'wp*3' } })).toBe(true);
        expect(
            parse({ kind: 'area', side: 'enemy', maxTargets: { formula: 'wpb' } })
        ).toBe(true);
        expect(
            parse({
                kind: 'template',
                shape: 'circle',
                size: { formula: 'wp' },
                side: 'all',
                maxTargets: 4,
                zone: { rounds: { formula: 'wpb' } },
            })
        ).toBe(true);
    });

    it('keeps numeric values valid and raises the template size limit to 300', () => {
        const template = (size: number) => ({
            kind: 'template',
            shape: 'circle',
            size,
            side: 'all',
            maxTargets: 4,
        });

        expect(parse(template(300))).toBe(true);
        expect(parse(template(301))).toBe(false);
        expect(parse({ kind: 'enemy', range: 600 })).toBe(true);
        expect(parse({ kind: 'enemy', range: 601 })).toBe(false);
    });

    it('allows push up to 60 feet', () => {
        const push = (feet: number) =>
            NonRandomEffectSchema.safeParse({
                kind: 'push',
                feet,
                from: 'caster',
            }).success;

        expect(push(60)).toBe(true);
        expect(push(65)).toBe(false);
    });
});
