import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { ParticipantSide } from '@/lib/constants/battle';
import {
    type BuildRefs,
    resolveCharacterAbilities,
} from '@/lib/server/battles/participant/from-character/resources';
import { mechanicAbilities } from '@/lib/utils/abilities/build/mechanics';
import { createBattleParticipantFromUnit } from '@/lib/utils/battle/participant/sources/from-unit';
import type {
    CharacterFromPrisma,
    UnitFromPrisma,
} from '@/lib/utils/battle/types/participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';

const unitRow = {
    id: 'u1',
    name: 'Orc',
    raceId: null,
    level: 1,
    strength: 10,
    dexterity: 10,
    constitution: 10,
    intelligence: 10,
    wisdom: 10,
    charisma: 10,
    armorClass: 12,
    initiative: 0,
    speed: 30,
    maxHp: 7,
    proficiencyBonus: 2,
    attacks: [],
    knownSpells: [],
    immunities: [],
    abilities: [],
} as unknown as UnitFromPrisma;

const mechanic = (over: Partial<CustomMechanic> = {}): CustomMechanic => ({
    id: 'tough',
    name: 'Tough',
    enabled: true,
    appliesTo: 'all',
    ability: {
        id: 'hp',
        name: 'old',
        trigger: { event: 'passive' },
        effects: [{ kind: 'modifyStat', stat: 'maxHp', flat: 5 }],
    },
    ...over,
});

const rulesWith = (...list: CustomMechanic[]) => ({
    ...DEFAULT_RULES,
    customMechanics: { list },
});

describe('mechanicAbilities', () => {
    it.each([
        ['all', 'heroes', 1],
        ['all', 'units', 1],
        ['heroes', 'heroes', 1],
        ['heroes', 'units', 0],
        ['units', 'heroes', 0],
        ['units', 'units', 1],
    ] as const)('appliesTo %s for %s', (appliesTo, who, count) => {
        expect(
            mechanicAbilities(rulesWith(mechanic({ appliesTo })), who)
        ).toHaveLength(count);
    });

    it('skips a disabled mechanic and names the ability after the mechanic', () => {
        expect(
            mechanicAbilities(rulesWith(mechanic({ enabled: false })), 'units')
        ).toEqual([]);

        expect(mechanicAbilities(rulesWith(mechanic()), 'units')[0]).toMatchObject(
            {
                key: 'mechanic:tough:hp',
                name: 'Tough',
                source: { type: 'mechanic', id: 'tough', name: 'Tough' },
            }
        );
    });
});

describe('mechanics on a built unit', () => {
    it('a passive bonus raises its max HP', async () => {
        const build = (rules: typeof DEFAULT_RULES) =>
            createBattleParticipantFromUnit(
                unitRow,
                'b',
                ParticipantSide.ENEMY,
                1,
                undefined,
                rules
            );

        const plain = await build(DEFAULT_RULES);

        const tough = await build(rulesWith(mechanic()));

        expect(tough.combatStats.maxHp).toBe(plain.combatStats.maxHp + 5);
    });
});

describe('mechanics on a hero', () => {
    it('join the abilities of the character', () => {
        const refs = {
            skills: [],
            artifactRows: [],
            consumables: [],
            completed: { sets: [], progress: [] },
            race: null,
        } as unknown as BuildRefs;

        const abilities = resolveCharacterAbilities(
            { id: 'h', immunities: [] } as unknown as CharacterFromPrisma,
            refs,
            [],
            rulesWith(mechanic({ appliesTo: 'heroes' }))
        );

        expect(abilities.map((a) => a.key)).toContain('mechanic:tough:hp');
    });
});
