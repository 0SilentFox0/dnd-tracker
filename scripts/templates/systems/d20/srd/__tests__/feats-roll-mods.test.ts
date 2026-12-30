import { describe, expect, it } from 'vitest';

import { readSrdData } from '../lib/data-files';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { AbilitySchema } from '@/lib/utils/abilities/schema';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { rollModsFor } from '@/systems/_shared/rules/d20roll/roll-mods';

const feats = readSrdData().feats;

const rules = { ...DEFAULT_RULES, system: { key: 'd20' } } as Ruleset;

const SLUGS = [
    'srd-2024_great-weapon-fighting',
    'srd-2024_savage-attacker',
    'srd-2024_boon-of-combat-prowess',
    'srd-2024_boon-of-fate',
];

const featAbilities = (slug: string) =>
    feats.find((f) => f.slug === slug)!.abilities;

describe('SRD feats as roll modifiers', () => {
    it.each(SLUGS)('%s passes AbilitySchema with a rollModifier', (slug) => {
        const abilities = featAbilities(slug);

        expect(abilities.length).toBeGreaterThan(0);

        for (const a of abilities) {
            expect(AbilitySchema.safeParse(a).success).toBe(true);
            expect(
                a.effects.some((e) => (e.kind as string) === 'rollModifier')
            ).toBe(true);
        }
    });

    it('Great Weapon Fighting yields one damage mod for a two-handed melee hit', () => {
        const gwf = featAbilities('srd-2024_great-weapon-fighting')[0];

        const holder = makeParticipant({
            id: 'h',
            side: ParticipantSide.ALLY,
            abilities: [resolved(gwf as never)],
        });

        const event = (attackTraits: string[]) => ({
            type: 'hit' as const,
            actorId: 'h',
            targetId: 't',
            attackKind: 'melee' as const,
            damage: 5,
            attackTraits,
        });

        const scope = (traits: string[]) => ({
            participants: [holder],
            holderId: 'h',
            roll: 'damage' as const,
            event: event(traits),
            round: 1,
            rules,
        });

        expect(rollModsFor(scope(['twoHanded']))).toHaveLength(1);
        expect(rollModsFor(scope(['light']))).toHaveLength(0);
    });
});
