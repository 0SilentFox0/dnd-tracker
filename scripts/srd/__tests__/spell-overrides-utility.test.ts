import { describe, expect, it } from 'vitest';

import { resolveSpellDuration } from '../overrides/durations';
import { SPELL_OVERRIDES } from '../overrides/spells';
import { UTILITY_SPELL_OVERRIDES } from '../overrides/spells-utility';
import implemented from './fixtures/implemented-empty-spells.json';

import {
    SpellEffectSchema,
    SpellTargetingSchema,
} from '@/lib/utils/spells/model/schema';

const slugs = Object.keys(UTILITY_SPELL_OVERRIDES);

describe('utility spell overrides', () => {
    it('cover exactly the formerly empty SRD spells', () => {
        expect(slugs.map((s) => s.replace('srd-2024_', '')).sort()).toEqual(
            [...implemented].sort()
        );
    });

    it.each(slugs)('%s has valid effects and targeting', (slug) => {
        const o = resolveSpellDuration(SPELL_OVERRIDES[slug], 600);

        if (o.executionMode === 'utility') {
            for (const e of o.spellEffects ?? [])
                expect([
                    'sheetEffect',
                    'askDm',
                    'remoteSensor',
                    'chooseOne',
                    'worldTravel',
                    'note',
                ]).toContain(e.kind);

            expect(SpellTargetingSchema.safeParse(o.targeting).success).toBe(
                true
            );

            return;
        }

        const zone =
            o.targeting?.kind === 'template' && o.targeting.zone !== undefined;

        expect(o.spellEffects?.length || zone).toBeTruthy();

        for (const e of o.spellEffects ?? [])
            expect(SpellEffectSchema.safeParse(e).success).toBe(true);

        expect(SpellTargetingSchema.safeParse(o.targeting).success).toBe(true);
    });

    it('revival spells revive from the dead', () => {
        for (const slug of ['raise-dead', 'resurrection', 'true-resurrection'])
            expect(SPELL_OVERRIDES[`srd-2024_${slug}`]).toMatchObject({
                targeting: { kind: 'allyDead' },
                spellEffects: expect.arrayContaining([
                    expect.objectContaining({ kind: 'heal', revive: true }),
                ]),
            });
    });

    it('misty step teleports to an aimed cell', () => {
        expect(SPELL_OVERRIDES['srd-2024_misty-step']).toMatchObject({
            targeting: { kind: 'template', exact: true, range: 30 },
            spellEffects: [{ kind: 'teleportSelf' }],
        });
    });

    it('summon spells use inline statblocks', () => {
        expect(
            SPELL_OVERRIDES['srd-2024_find-familiar'].spellEffects?.[0].kind
        ).toBe('summonInline');

        for (const slug of ['animate-dead', 'summon-dragon']) {
            const first = SPELL_OVERRIDES[`srd-2024_${slug}`].spellEffects?.[0];

            expect(first).toMatchObject({ kind: 'chooseOne' });
            expect(
                (first as { options: { kind: string }[] }).options.every(
                    (o) => o.kind === 'summonInline'
                )
            ).toBe(true);
        }
    });

    it('counterspell is a CON save that interrupts the cast', () => {
        const o = SPELL_OVERRIDES['srd-2024_counterspell'];

        expect(o.resolution).toMatchObject({
            kind: 'save',
            ability: 'constitution',
        });
        expect(o.spellEffects).toEqual([{ kind: 'interruptCast' }]);
        expect(JSON.stringify(o)).not.toContain('disable_spell_casting');
    });
});
