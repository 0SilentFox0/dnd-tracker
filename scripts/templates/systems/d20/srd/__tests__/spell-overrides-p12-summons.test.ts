import { describe, expect, it } from 'vitest';

import { resolveSpellDuration } from '../overrides/durations';
import { SPELL_OVERRIDES } from '../overrides/spells';

import {
    type SpellEffect,
    SpellEffectSchema,
    type SummonInlineEffect,
} from '@/lib/utils/spells/model/schema';

const inlineOf = (slug: string): SummonInlineEffect[] =>
    (SPELL_OVERRIDES[`srd-2024_${slug}`]?.spellEffects ?? []).flatMap(
        (e: SpellEffect) =>
            e.kind === 'chooseOne'
                ? (e.options.filter(
                      (o) => o.kind === 'summonInline'
                  ) as SummonInlineEffect[])
                : e.kind === 'summonInline'
                  ? [e]
                  : []
    );

describe('p12 inline summon rows', () => {
    it('animate-dead adds two undead per level and the creatures walk', () => {
        const forms = inlineOf('animate-dead');

        expect(forms.map((f) => [f.name, f.speed])).toEqual([
            ['Skeleton', 30],
            ['Zombie', 20],
        ]);

        for (const f of forms) {
            expect(f.upcastEvery).toBe(1);
            expect(f.upcastCount).toBe(2);
            expect(
                SpellEffectSchema.safeParse(resolveSpellDuration(f, 100))
                    .success
            ).toBe(true);
        }
    });

    it('mobile creature summons carry a speed that is a multiple of 5', () => {
        const slugs = [
            'animate-objects',
            'arcane-hand',
            'create-undead',
            'find-familiar',
            'find-steed',
            'flaming-sphere',
            'floating-disk',
            'giant-insect',
            'mage-hand',
            'simulacrum',
            'summon-dragon',
            'unseen-servant',
        ];

        for (const slug of slugs) {
            const forms = inlineOf(slug);

            expect(forms.length, slug).toBeGreaterThan(0);

            for (const f of forms) {
                expect(f.speed, `${slug}/${f.name}`).toBeGreaterThan(0);
                expect((f.speed ?? 0) % 5).toBe(0);
            }
        }
    });

    it('guardian-of-faith and faithful-hound stay stationary', () => {
        expect(inlineOf('guardian-of-faith').every((f) => !f.speed)).toBe(true);
        expect(inlineOf('faithful-hound').every((f) => !f.speed)).toBe(true);
    });
});
