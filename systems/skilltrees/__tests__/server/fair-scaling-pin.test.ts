import { describe, expect, it } from 'vitest';

import { systemServerOf } from '@/lib/server/systems/registry';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import {
    buildPartyPower,
    computeFairScaling,
    getUnitStats,
    heroMember,
    hitModelOf,
} from '@/lib/utils/battle/balance';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { lvl, RAW } from '@/systems/skilltrees/__tests__/rules/tree/fixtures';
import type { BattleParticipant } from '@/types/battle';

const campaignContext = {
    ext: {
        skilltrees: {
            treeByRace: {
                elf: { id: 'row-tree', race: 'elf', skills: RAW },
                dwarf: null,
            },
            mainSkills: [
                { id: 'attack', name: 'A', role: 'attack', spellGroupId: null },
                { id: 'defense', name: 'D', role: null, spellGroupId: null },
                { id: 'light', name: 'L', role: null, spellGroupId: 'sg' },
                { id: 'chaos', name: 'C', role: 'magic', spellGroupId: null },
            ],
            progress: {
                warrior: {
                    'row-tree': {
                        unlockedSkills: [
                            lvl('attack', 'basic'),
                            lvl('attack', 'advanced'),
                            lvl('attack', 'expert'),
                            lvl('defense', 'basic'),
                            'o1',
                        ],
                    },
                },
                mage: {
                    'row-tree': {
                        unlockedSkills: [
                            lvl('light', 'basic'),
                            lvl('light', 'advanced'),
                            lvl('chaos', 'basic'),
                            lvl('defense', 'basic'),
                        ],
                    },
                },
            },
        },
    },
} as never;

const base = createMockParticipant();

const hero = (
    id: string,
    abilities: Partial<BattleParticipant['abilities']>,
    battleData: Partial<BattleParticipant['battleData']> = {}
) =>
    createMockParticipant({
        basicInfo: { ...base.basicInfo, id, name: id },
        abilities: { ...base.abilities, ...abilities },
        combatStats: { ...base.combatStats, maxHp: 60, currentHp: 60 },
        battleData: {
            ...base.battleData,
            attacks: [
                {
                    id: `${id}-w`,
                    name: 'W',
                    type: 'melee',
                    attackBonus: 1,
                    damageDice: '1d8',
                    damageType: 'slashing',
                },
            ],
            ...battleData,
        },
    });

const PARTY = [
    {
        race: 'elf',
        built: hero('warrior', { level: 9, meleeMultiplier: 1.5 }),
    },
    {
        race: 'elf',
        built: hero(
            'mage',
            { level: 7, magicMultiplier: 1.2 },
            {
                resolvedAbilities: [
                    resolved({
                        trigger: { event: 'passive' },
                        effects: [
                            {
                                kind: 'damageBonus',
                                filter: { kind: 'magic' },
                                percent: 15,
                            },
                        ],
                    }),
                ],
            }
        ),
    },
    { race: 'dwarf', built: hero('untrained', { level: 5 }) },
];

const LIBRARY = [
    ['grunt', 2, 30, '1d8', 12],
    ['brute', 3, 70, '2d8', 14],
    ['titan', 5, 200, '4d10', 17],
].map(([id, level, maxHp, damageDice, armorClass]) =>
    getUnitStats({
        id: String(id),
        name: String(id),
        level: Number(level),
        maxHp: Number(maxHp),
        armorClass: Number(armorClass),
        proficiencyBonus: 2,
        attacks: [{ damageDice: String(damageDice), type: 'melee' }],
    })
);

const powerOf = (rules: Ruleset) =>
    PARTY.map(
        ({ built, race }) =>
            systemServerOf(rules).balance!.heroPower({
                built,
                rules,
                character: { race, row: { id: built.basicInfo.id } },
                campaignContext,
            }).stats
    );

const scale = (rules: Ruleset) =>
    computeFairScaling(
        buildPartyPower(
            powerOf(rules).map((s) => ({ stats: heroMember(s), hero: true })),
            hitModelOf(rules)
        ),
        [
            { unitId: 'grunt', quantity: 3 },
            { unitId: 'brute', quantity: 2 },
        ],
        LIBRARY
    );

describe('fair scaling of a HOMM party with skill levels', () => {
    it('hero power keeps its exact numbers', () => {
        expect(
            powerOf(DEFAULT_RULES).map((s) => ({
                dpr: s.dpr,
                spellDpr: s.spellDpr,
                weaponDpr: s.weaponDpr,
                nonMagicDpr: s.dprBreakdown.nonMagicDpr,
            }))
        ).toEqual([
            { dpr: 125.5, spellDpr: 0, weaponDpr: 125.5, nonMagicDpr: 82.5 },
            { dpr: 106, spellDpr: 69, weaponDpr: 37, nonMagicDpr: 15 },
            { dpr: 18, spellDpr: 0, weaponDpr: 18, nonMagicDpr: 0 },
        ]);
    });

    it('the scaling keeps its exact numbers', () => {
        expect(scale(DEFAULT_RULES)).toEqual({
            verdict: 'even',
            target: { hp: 487.49181250000004, dpr: 39.14999999999999 },
            base: { hp: 269.85926320833937, dpr: 21.156716417910445 },
            reached: { hp: 487.49181250000004, dpr: 39.14999999999999 },
            hpScale: 1.806466847586558,
            dmgScale: 1.8504761904761904,
            units: {
                grunt: {
                    hpMult: 1.806466847586558,
                    dmgMult: 1.8504761904761904,
                },
                brute: {
                    hpMult: 1.806466847586558,
                    dmgMult: 1.8504761904761904,
                },
            },
            fixed: { hp: 0, dpr: 0 },
            hint: null,
        });
    });

    it('without the module the trained heroes count as untrained', () => {
        const bare = {
            ...DEFAULT_RULES,
            system: { key: 'd20', modules: ['heroscaling'] },
        } as Ruleset;

        expect(
            powerOf(bare).map((s) => [s.spellDpr, s.dprBreakdown.nonMagicDpr])
        ).toEqual([
            [0, 0],
            [0, 0],
            [0, 0],
        ]);
    });
});
