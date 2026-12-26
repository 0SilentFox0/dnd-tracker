import { describe, expect, it } from 'vitest';

import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import type { Ability } from '@/lib/utils/abilities/schema';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import {
    type RestAbilityMember,
    restAbilityOutcome,
} from '@/lib/utils/characters/resources/rest-abilities';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { CharacterResources } from '@/types/characters/state';

const leader = (
    over: Partial<Ability> = {},
    kind: 'short' | 'long' | 'any' = 'any'
) =>
    resolved({
        trigger: { event: 'rest', kind },
        effects: [
            {
                kind: 'tempHp',
                amount: { formula: 'hero_level + cha_mod' },
                target: 'allAllies',
            },
        ],
        maxTargets: 6,
        ...over,
    });

function member(
    id: string,
    abilities: ReturnType<typeof resolved>[] = [],
    resources: CharacterResources = {},
    maxHp = 20
): RestAbilityMember {
    const base = createMockParticipant();

    return {
        participant: {
            ...base,
            basicInfo: { ...base.basicInfo, id: `${id}-p`, sourceId: id },
            abilities: {
                ...base.abilities,
                level: 5,
                modifiers: { ...base.abilities.modifiers, charisma: 3 },
            },
            battleData: { ...base.battleData, resolvedAbilities: abilities },
        },
        resources,
        maxHp,
    };
}

const run = (
    party: RestAbilityMember[],
    kind: 'short' | 'long' = 'short'
) =>
    restAbilityOutcome({
        kind,
        party,
        rng: () => 0.5,
        rules: DEFAULT_RULES,
    });

describe('restAbilityOutcome', () => {
    it('gives every party member temp HP and keeps larger existing temp HP', () => {
        const out = run([
            member('a', [leader()]),
            member('b', [], { tempHp: 20 }),
            member('c'),
        ]);

        expect(out.resources.get('a')?.tempHp).toBe(8);
        expect(out.resources.get('b')?.tempHp).toBe(20);
        expect(out.resources.get('c')?.tempHp).toBe(8);
        expect(out.gains.map((g) => g.targetId)).toEqual(['a', 'c']);
    });

    it('respects the short/long/any kind', () => {
        const short = leader({}, 'short');

        const long = leader({}, 'long');

        expect(run([member('a', [short])], 'long').gains).toEqual([]);
        expect(run([member('a', [long])], 'short').gains).toEqual([]);
        expect(run([member('a', [leader()])], 'long').gains).toHaveLength(1);
        expect(run([member('a', [leader()])], 'short').gains).toHaveLength(1);
    });

    it('skips the dead and truncates by maxTargets (owner first)', () => {
        const out = run([
            member('x'),
            member('a', [leader({ maxTargets: 2 })]),
            member('dead', [], { dead: true }),
            member('y'),
        ]);

        expect(out.gains.map((g) => g.targetId)).toEqual(['a', 'x']);
        expect(out.resources.get('dead')).toEqual({ dead: true });
    });

    it('heals up to max HP', () => {
        const healer = resolved({
            trigger: { event: 'rest', kind: 'any' },
            effects: [{ kind: 'heal', amount: 10 }],
        });

        const out = run([member('a', [healer], { hp: 15 }, 20)]);

        expect(out.gains[0].healed).toBe(5);
        expect(out.resources.get('a')?.hp).toBeUndefined();
    });

    it('restores the lowest spent slot', () => {
        const slot = resolved({
            trigger: { event: 'rest', kind: 'any' },
            effects: [{ kind: 'restoreSpellSlot', count: 1 }],
        });

        const out = run([member('a', [slot], { slotsSpent: { '2': 1, '3': 1 } })]);

        expect(out.resources.get('a')?.slotsSpent).toEqual({ '3': 1 });
        expect(out.gains[0].slotLevel).toBe(2);
    });

    it('leaves resources untouched without rest abilities', () => {
        const r: CharacterResources = { hp: 3, slotsSpent: { '1': 1 } };

        const out = run([member('a', [], r)]);

        expect(out.resources.get('a')).toBe(r);
        expect(out.gains).toEqual([]);
    });
});
