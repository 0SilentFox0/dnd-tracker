import { describe, expect, it } from 'vitest';

import { resolveSpellDuration } from '../overrides/durations';
import { SPELL_OVERRIDES } from '../overrides/spells';

import { SpellTargetingSchema } from '@/lib/utils/spells/model/fields/targeting';
import { SpellEffectSchema } from '@/lib/utils/spells/model/schema';

const get = (slug: string) =>
    resolveSpellDuration(SPELL_OVERRIDES[`srd-2024_${slug}`], 10);

const zoneOf = (slug: string) =>
    (get(slug).targeting as { zone?: Record<string, unknown> }).zone as Record<
        string,
        never
    >;

describe('p11d2 illusion rows', () => {
    it.each([
        'minor-illusion',
        'silent-image',
        'major-image',
        'programmed-illusion',
    ])('%s is a studiable illusion zone', (slug) => {
        expect(
            SpellTargetingSchema.safeParse(get(slug).targeting).success
        ).toBe(true);
        expect(zoneOf(slug).illusion).toEqual({ study: 'investigation' });
    });

    it('the visible images block sight, the programmed one hides until touched', () => {
        for (const slug of ['minor-illusion', 'silent-image', 'major-image'])
            expect(zoneOf(slug).terrain).toContain('blocksSight');

        expect(zoneOf('programmed-illusion')).toMatchObject({
            hidden: true,
            revealOnTrigger: true,
        });
    });

    it('phantasmal force targets one enemy and hurts on the caster turn start', () => {
        const spell = get('phantasmal-force');

        expect(spell.targeting).toEqual({ kind: 'enemy', range: 60 });

        const [dot] = spell.spellEffects ?? [];

        expect(SpellEffectSchema.safeParse(dot).success).toBe(true);
        expect(dot).toMatchObject({
            kind: 'dot',
            damagePerRound: '2d8',
            damageType: 'psychic',
            tick: 'sourceTurnStart',
        });
    });
});
