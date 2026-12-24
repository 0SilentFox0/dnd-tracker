import { describe, expect, it } from 'vitest';

import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { buildRestBlock } from '@/lib/utils/characters/sheet/rest-block';
import { type Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { GameClassData } from '@/types/classes';

const surge = resolved(
    {
        trigger: { event: 'action' },
        limits: { perRest: { rest: 'short', uses: 1 } },
        effects: [{ kind: 'note', text: 'x' }],
    } as never,
    { type: 'class', id: 'fighter' }
);

const p = (() => {
    const base = createMockParticipant();

    return {
        ...base,
        combatStats: {
            ...base.combatStats,
            maxHp: 30,
            currentHp: 12,
            tempHp: 2,
        },
        battleData: {
            ...base.battleData,
            resolvedAbilities: [surge],
            abilityUsage: { [surge.key]: { battle: 1, round: 0, turn: 0 } },
        },
    };
})();

const fighter = { id: 'fighter', name: 'Воїн', hitDie: 10 } as GameClassData;

const rules = (ooc: Partial<Ruleset['outOfCombat']>): Ruleset => ({
    ...DEFAULT_RULES,
    outOfCombat: { ...DEFAULT_RULES.outOfCombat, ...ooc },
});

describe('buildRestBlock', () => {
    it('null when every out-of-combat toggle is off', () => {
        expect(
            buildRestBlock({
                participant: p,
                character: { level: 3 },
                rules: DEFAULT_RULES,
                maxLevel: 20,
            })
        ).toBeNull();
        expect(
            buildRestBlock({
                participant: p,
                character: { level: 3 },
                maxLevel: 20,
            })
        ).toBeNull();
    });

    it('persisted resources: HP, hit dice, charges', () => {
        const block = buildRestBlock({
            participant: p,
            character: {
                level: 3,
                resources: {
                    hitDiceSpent: { fighter: 1 },
                    exhaustion: 2,
                    shortRestOpen: true,
                },
            },
            classes: [
                {
                    classId: 'fighter',
                    level: 3,
                    class: fighter,
                    subclass: null,
                },
            ],
            rules: rules({ persistResources: true }),
            maxLevel: 20,
        });

        expect(block).toMatchObject({
            persist: true,
            hp: { current: 12, max: 30, temp: 2 },
            exhaustion: 2,
            shortRestOpen: true,
            hitDice: [
                {
                    classId: 'fighter',
                    name: 'Воїн',
                    die: 10,
                    total: 3,
                    spent: 1,
                },
            ],
            charges: [{ key: surge.key, uses: 1, used: 1, rest: 'short' }],
            inspiration: null,
            xp: null,
        });
    });

    it("shows a spell grant's remaining uses and rest cadence", () => {
        const grantKey = 'pool:grant:feat%3Amagic-initiate:sp-guidance';

        const hero = {
            ...p,
            battleData: {
                ...p.battleData,
                pools: {
                    [grantKey]: {
                        label: 'Magic Initiate: Guidance',
                        max: 1,
                        rest: 'long' as const,
                    },
                },
                abilityUsage: { [grantKey]: { battle: 1, round: 0, turn: 0 } },
            },
        };

        const block = buildRestBlock({
            participant: hero,
            character: {
                level: 4,
                resources: {
                    charges: { [grantKey]: { used: 1, rest: 'long' } },
                },
            },
            rules: rules({ persistResources: true }),
            maxLevel: 20,
        });

        expect(block?.charges).toContainEqual({
            key: grantKey,
            name: 'Magic Initiate: Guidance',
            uses: 1,
            used: 1,
            rest: 'long',
        });
    });

    it('arcane recovery offer: budget, spent slots up to the cap, used flag', () => {
        const recovery = resolved(
            {
                trigger: { event: 'passive' },
                effects: [
                    {
                        kind: 'restoreSpellSlotLevels',
                        budget: 2,
                        maxSlotLevel: 5,
                    },
                ],
            },
            { type: 'class', id: 'wizard' }
        );

        const wizard = {
            ...p,
            battleData: { ...p.battleData, resolvedAbilities: [recovery] },
        };

        const input = {
            participant: wizard,
            rules: rules({ persistResources: true }),
            maxLevel: 20,
        };

        expect(
            buildRestBlock({
                ...input,
                character: {
                    level: 3,
                    resources: { slotsSpent: { '1': 2, '6': 1 } },
                },
            })?.arcaneRecovery
        ).toEqual({
            budget: 2,
            maxSlotLevel: 5,
            used: false,
            slots: [{ level: 1, spent: 2 }],
        });
        expect(
            buildRestBlock({
                ...input,
                character: {
                    level: 3,
                    resources: {
                        charges: { [recovery.key]: { used: 1, rest: 'long' } },
                    },
                },
            })?.arcaneRecovery?.used
        ).toBe(true);
        expect(
            buildRestBlock({
                participant: p,
                character: { level: 3 },
                rules: rules({ persistResources: true }),
                maxLevel: 20,
            })?.arcaneRecovery
        ).toBeNull();
    });

    it('xp and inspiration without persisted resources', () => {
        expect(
            buildRestBlock({
                participant: p,
                character: {
                    level: 1,
                    experience: 300,
                    characteristics: {
                        ext: { inspiration: { available: true } },
                    },
                },
                rules: rules({ xp: true, inspiration: true }),
                maxLevel: 20,
            })
        ).toMatchObject({
            persist: false,
            hp: null,
            hitDice: [],
            charges: [],
            inspiration: true,
            xp: { value: 300, next: 300, levelUp: true },
        });
    });
});

describe('buildRestBlock of a base without 5e resources', () => {
    it('sends neither hit dice, exhaustion, short rest, recovery nor inspiration', () => {
        const block = buildRestBlock({
            participant: p,
            character: {
                level: 1,
                resources: { exhaustion: 2, shortRestOpen: true },
                inspiration: true,
            },
            rules: {
                ...WFRP_RULES,
                outOfCombat: {
                    ...WFRP_RULES.outOfCombat,
                    persistResources: true,
                },
            },
            maxLevel: 20,
        });

        expect(Object.keys(block!).sort()).toEqual([
            'charges',
            'dead',
            'hp',
            'persist',
            'xp',
        ]);
    });
});

describe('buildRestBlock without levels', () => {
    it('wfrp keeps XP but has no next threshold or level-up', () => {
        const wfrp = {
            ...WFRP_RULES,
            outOfCombat: { ...WFRP_RULES.outOfCombat, xp: true },
        };

        const block = buildRestBlock({
            participant: p,
            character: { level: 1, experience: 999999 },
            rules: wfrp,
            maxLevel: 20,
        });

        expect(block?.xp).toEqual({
            value: 999999,
            next: null,
            levelUp: false,
        });
    });
});
