import { describe, expect, it } from 'vitest';

import type { Row } from '../common';
import {
    castCeiling,
    GRIM_SPELL_LISTS,
    spellIssues,
    unitSpellIssues,
} from '../spells';
import { castValueIssues } from '../spells-grants';

const emberDart: Row = {
    name: 'Fixture Dart',
    level: 1,
    cost: 'action',
    description: 'A hissing dart of flame that leaves its mark smouldering.',
    casting: {
        magic: {
            cn: 4,
            kind: 'arcane',
            overcast: 'dice',
            attribute: { condition: 'ablaze', levels: 1 },
        },
    },
    targeting: { kind: 'enemy', range: 90 },
    dice: 1,
    upcastDice: 1,
    spellEffects: [
        { kind: 'dealDamage', amount: { spellRoll: 100 }, damageType: 'magic' },
    ],
    ingredients: [
        {
            name: 'Charred Bone Chip',
            qty: 1,
            minGp: 0.05,
            consumed: true,
            focus: false,
        },
    ],
    componentFlags: { v: true, s: true, m: true },
    lists: ['School of Embers'],
};

describe('spellIssues', () => {
    it.each(['askDm', 'sheetEffect'])(
        'accepts %s only on a utility row',
        (kind) => {
            const utility: Row = {
                name: 'Fixture Sense',
                level: 1,
                cost: 'action',
                description: 'A quiet sense that tells the caster of danger.',
                casting: { magic: { cn: 0, kind: 'petty', overcast: null } },
                executionMode: 'utility',
                dice: 0,
                spellEffects: [{ kind }],
                lists: ['Cantrips'],
            };

            expect(spellIssues(utility)).toEqual([]);
            expect(
                spellIssues({ ...utility, executionMode: 'native' }).length
            ).toBeGreaterThan(0);
        }
    );

    it('accepts a map effect on a native row with a self attribute', () => {
        const sight: Row = {
            name: 'Fixture Eye',
            level: 1,
            cost: 'action',
            description: 'A spectral eye the caster steers while blind.',
            casting: {
                magic: {
                    cn: 0,
                    kind: 'miracle',
                    overcast: null,
                    attribute: {
                        condition: 'blinded',
                        levels: 1,
                        rounds: { formula: 'fb' },
                        lock: true,
                    },
                },
            },
            targeting: { kind: 'self' },
            dice: 0,
            spellEffects: [
                { kind: 'remoteSensor', rounds: { formula: 'fb' }, at: 'caster' },
            ],
            lists: ['Rites of the Banner'],
        };

        expect(spellIssues(sight)).toEqual([]);
    });

    it('accepts a dice damage row', () => {
        expect(spellIssues(emberDart)).toEqual([]);
    });

    it.each([
        [
            'a heal spell targeting an enemy',
            { effect: 'heal', targeting: { kind: 'enemy', range: 30 } },
            'does not fit a heal spell',
        ],
        [
            'a heal spell on an enemy-side area',
            {
                effect: 'heal',
                targeting: {
                    kind: 'area',
                    side: 'enemy',
                    range: 30,
                    shape: { kind: 'circle', radius: 10 },
                },
            },
            'does not fit a heal spell',
        ],
        [
            'a damage spell targeting an ally',
            { effect: 'dmg', targeting: { kind: 'ally', range: 30 } },
            'does not fit a harmful spell',
        ],
        [
            'a damage spell on an ally-side area',
            {
                effect: 'dmg',
                targeting: {
                    kind: 'area',
                    side: 'ally',
                    range: 30,
                    shape: { kind: 'circle', radius: 10 },
                },
            },
            'does not fit a harmful spell',
        ],
    ])('rejects %s', (_label, patch, message) => {
        const { effect, targeting } = patch;

        const row: Row = {
            ...emberDart,
            targeting,
            spellEffects: [
                {
                    kind: effect === 'heal' ? 'heal' : 'dealDamage',
                    amount: { spellRoll: 100 },
                    ...(effect === 'heal' ? {} : { damageType: 'magic' }),
                },
            ],
            casting: {
                magic: {
                    cn: 4,
                    kind: 'arcane',
                    overcast: 'dice',
                    attribute: null,
                },
            },
        };

        expect(spellIssues(row).join('\n')).toContain(message);
    });
});

describe('castCeiling', () => {
    const unit: Row = {
        characteristics: { base: { int: 55, fel: 50 }, move: 4 },
        abilities: [
            {
                id: 'armour',
                name: 'Armour 2',
                trigger: { event: 'passive' },
                effects: [
                    { kind: 'wfrpArmour', head: 2, body: 2, arm: 2, leg: 2 },
                ],
            },
        ],
    };

    it('subtracts armour from arcane casting and ignores it for prayers', () => {
        expect(castCeiling(unit, 'arcane')).toBe(3);
        expect(castCeiling(unit, 'miracle')).toBe(5);
    });
});

describe('lists and CN bands', () => {
    const withMagic = (kind: string, cn: number, list: string): Row => ({
        ...emberDart,
        ingredients: undefined,
        componentFlags: undefined,
        upcastDice: undefined,
        casting: { magic: { cn, kind, overcast: null } },
        lists: [list],
    });

    it.each([
        ['petty', 0, 'Cantrips'],
        ['arcane', 14, 'School of Dusk'],
        ['arcane', 0, 'Common Arcana'],
        ['arcane', 20, 'School of Alloy'],
        ['hedge', 0, 'Fenlore'],
        ['witchcraft', 18, 'Thornwitchery'],
        ['chaos', 18, 'Grave Rites'],
        ['chaos', 3, 'Pact Rites'],
        ['blessing', 0, 'Rites of the Tide'],
        ['miracle', 0, 'Rites of the Scales'],
    ])('accepts %s CN %i in %s', (kind, cn, list) => {
        expect(spellIssues(withMagic(kind, cn, list))).toEqual([]);
    });

    it('rejects CN beyond the arcane and hedge bands', () => {
        expect(
            spellIssues(withMagic('arcane', 21, 'School of Dusk')).join('\n')
        ).toContain('CN 21 is outside 0–20 for arcane');
        expect(
            spellIssues(withMagic('hedge', 13, 'Fenlore')).join('\n')
        ).toContain('CN 13 is outside 0–12 for hedge');
    });

    it('keeps petty at CN 0 and lists tied to their kind', () => {
        expect(
            spellIssues(withMagic('petty', 1, 'Cantrips')).join('\n')
        ).toContain('CN 1 is outside 0–0 for petty');
        expect(
            spellIssues(withMagic('arcane', 5, 'Grave Rites')).join('\n')
        ).toContain('lists must be one of');
        expect(Object.keys(GRIM_SPELL_LISTS)).toHaveLength(7);
    });
});

describe('chaos, blessings, miracles and manual rows', () => {
    const base: Row = {
        ...emberDart,
        ingredients: undefined,
        componentFlags: undefined,
        upcastDice: undefined,
        casting: { magic: { cn: 0, kind: 'blessing', overcast: null } },
        lists: ['Rites of the Tide'],
    };

    const withKind = (kind: string, cn: number, lists: string[]): Row => ({
        ...base,
        casting: { magic: { cn, kind, overcast: null } },
        lists,
    });

    it('keeps dark lists out of witchcraft', () => {
        expect(
            spellIssues(withKind('witchcraft', 5, ['Pact Rites'])).join('\n')
        ).toContain('lists must be one of');
        expect(
            spellIssues(withKind('chaos', 5, ['Thornwitchery'])).join('\n')
        ).toContain('lists must be one of');
    });

    it('allows ingredients for chaos', () => {
        const row: Row = {
            ...withKind('chaos', 6, ['Grave Rites']),
            ingredients: emberDart.ingredients,
            componentFlags: emberDart.componentFlags,
        };

        expect(spellIssues(row)).toEqual([]);
    });

    it('lets a blessing list several unique cult lists only', () => {
        expect(
            spellIssues(
                withKind('blessing', 0, ['Rites of the Tide', 'Hearth Rites'])
            )
        ).toEqual([]);
        expect(
            spellIssues(
                withKind('blessing', 0, ['Hearth Rites', 'Hearth Rites'])
            ).join('\n')
        ).toContain('lists must be');
        expect(
            spellIssues(
                withKind('blessing', 0, ['Rites of the Tide', 'Pact Rites'])
            ).join('\n')
        ).toContain('lists must be');
        expect(spellIssues(withKind('blessing', 0, [])).join('\n')).toContain(
            'lists must be'
        );
        expect(
            spellIssues(
                withKind('miracle', 0, ['Rites of the Tide', 'Hearth Rites'])
            ).join('\n')
        ).toContain('lists must be one of');
    });

    it('pins petty, blessing and miracle to CN 0', () => {
        for (const kind of ['petty', 'blessing', 'miracle'])
            expect(
                spellIssues(
                    withKind(kind, 6, [GRIM_SPELL_LISTS[kind as 'petty'][0]])
                ).join('\n')
            ).toContain(`CN 6 is outside 0–0 for ${kind}`);
    });

    it('accepts a manual row without effect, attribute or dice', () => {
        const manual: Row = {
            ...base,
            executionMode: 'manual',
            dice: 0,
            spellEffects: [],
            targeting: undefined,
        };

        expect(spellIssues(manual)).toEqual([]);
        expect(spellIssues({ ...manual, dice: 1 }).join('\n')).toContain(
            'manual spells carry no effect'
        );
        expect(
            spellIssues({ ...manual, concentration: true }).join('\n')
        ).toContain('concentration');
    });

    it('allows concentration on native rows and rejects non-booleans', () => {
        expect(spellIssues({ ...emberDart, concentration: true })).toEqual([]);
        expect(
            spellIssues({ ...emberDart, concentration: 'yes' }).join('\n')
        ).toContain('concentration must be a boolean');
        expect(
            spellIssues({ ...emberDart, executionMode: 'auto' }).join('\n')
        ).toContain('executionMode must be');
    });

    it('checks a miracle against the casting ceiling at CN 0', () => {
        const unit: Row = {
            knownSpells: ['Mercy'],
            characteristics: { base: { fel: 0 } },
        };

        expect(
            unitSpellIssues(
                unit,
                new Map([['Mercy', withKind('miracle', 0, ['Hearth Rites'])]])
            )
        ).toEqual([]);
    });
});

describe('listed spell power', () => {
    const flat = (patch: Row): Row => ({
        ...emberDart,
        name: 'Ember Dart',
        dice: 0,
        damageBonus: 4,
        casting: {
            magic: { cn: 4, kind: 'arcane', overcast: 'dice', missile: true },
        },
        ...patch,
    });

    it('accepts a flat missile row that matches its listed Damage', () => {
        expect(spellIssues(flat({}))).toEqual([]);
    });

    it('rejects a wrong damageBonus, dice beside a bonus and a missing missile flag', () => {
        expect(spellIssues(flat({ damageBonus: 5 })).join('\n')).toContain(
            'damageBonus must be 4'
        );
        expect(spellIssues(flat({ dice: 1 })).join('\n')).toContain(
            'alternatives'
        );
        expect(
            spellIssues(
                flat({
                    casting: {
                        magic: { cn: 4, kind: 'arcane', overcast: 'dice' },
                    },
                })
            ).join('\n')
        ).toContain('missile');
    });

    it('rejects a listed spell made manual', () => {
        expect(
            spellIssues(
                flat({
                    executionMode: 'manual',
                    dice: 0,
                    damageBonus: undefined,
                    spellEffects: [],
                })
            ).join('\n')
        ).toContain('must be native');
    });
});

describe('summon and chooseOne', () => {
    const summon = { kind: 'summon', unitId: 'mire-skeleton', count: 1 };

    const transform = {
        kind: 'transform',
        options: ['gaunt-wolf', 'mire-skeleton'],
        revertAtZero: true,
        duration: { rounds: 10 },
    };

    const row = (
        spellEffects: unknown[],
        targeting: unknown = { kind: 'self' }
    ): Row => ({
        name: 'Fixture Call',
        level: 1,
        cost: 'action',
        description: 'A low call that stirs something in the mire to rise.',
        casting: { magic: { cn: 6, kind: 'arcane', overcast: null } },
        targeting,
        spellEffects,
        lists: ['School of Embers'],
    });

    const issuesOf = (r: Row) => spellIssues(r).join('\n');

    it('lets an enemy-side summon through only with at: target', () => {
        const area = { kind: 'area', side: 'enemy', maxTargets: 3, range: 60 };

        const dur = { duration: { rounds: { formula: 'wpb' } } };

        expect(
            spellIssues(row([{ ...summon, at: 'target', ...dur }], area))
        ).toEqual([]);
        expect(
            spellIssues(
                row([{ ...summon, at: 'target', ...dur }], {
                    kind: 'enemy',
                    range: 60,
                })
            )
        ).toEqual([]);
        expect(issuesOf(row([summon], area))).toContain(
            'does not fit a summon spell'
        );
        expect(
            issuesOf(row([{ ...summon, at: 'self' }], { kind: 'self' }))
        ).toContain('"at" must be "target"');
    });

    it('accepts a self grantSpell and rejects it on an enemy', () => {
        const gift = {
            kind: 'grantSpell',
            maxLevel: 9,
            duration: { rounds: { formula: 'intb*100' } },
        };

        expect(spellIssues(row([gift]))).toEqual([]);
        expect(
            issuesOf(row([gift], { kind: 'enemy', range: 30 }))
        ).toContain('does not fit a giftSpell spell');
        expect(
            issuesOf(row([{ kind: 'grantSpell', maxLevel: 99 }]))
        ).toContain('grantSpell needs maxLevel');
    });

    it('accepts a unit summon with a wfrp start condition', () => {
        expect(spellIssues(row([summon]))).toEqual([]);
        expect(
            spellIssues(
                row([
                    {
                        ...summon,
                        startCondition: 'prone',
                        endsWithCaster: true,
                    },
                ])
            )
        ).toEqual([]);
    });

    it('accepts chooseOne of summon and transform options', () => {
        expect(
            spellIssues(
                row([{ kind: 'chooseOne', options: [summon, transform] }])
            )
        ).toEqual([]);
    });

    it('rejects groups, unknown or forbidden start conditions', () => {
        expect(
            issuesOf(row([{ kind: 'summon', group: 'Beasts', tier: 1 }]))
        ).toContain('needs a unitId');
        expect(
            issuesOf(row([{ ...summon, startCondition: 'frightened' }]))
        ).toContain('is not a wfrp condition');
        expect(
            issuesOf(row([{ ...summon, startCondition: 'unconscious' }]))
        ).toContain('is not allowed');
        expect(issuesOf(row([{ ...summon, scaling: { hp: '1' } }]))).toContain(
            'field "scaling"'
        );
    });

    it('rejects other chooseOne options and non-self targeting', () => {
        expect(
            issuesOf(
                row([
                    {
                        kind: 'chooseOne',
                        options: [summon, { kind: 'note', text: 'x' }],
                    },
                ])
            )
        ).toContain('is not allowed (summon, transform, grantAbility');
        expect(issuesOf(row([summon], { kind: 'enemy', range: 30 }))).toContain(
            'does not fit a summon spell'
        );
    });
});

describe('spellIssues {cast}', () => {
    const grantRow = (effects: unknown[]): Row => ({
        name: 'Fixture Ward',
        level: 1,
        cost: 'action',
        description: 'A quiet ward that hardens the skin of an ally.',
        casting: { magic: { cn: 4, kind: 'arcane', overcast: null } },
        targeting: { kind: 'ally', range: 30 },
        dice: 0,
        spellEffects: effects,
        lists: ['School of Embers'],
    });

    const grant = (ward: unknown) => ({
        kind: 'grantAbility',
        target: 'targets',
        duration: { rounds: 3 },
        ability: {
            id: 'g',
            name: 'Ward',
            trigger: { event: 'passive' },
            effects: [{ kind: 'wfrpWard', value: ward }],
        },
    });

    it('accepts {cast} inside a grantAbility', () => {
        expect(spellIssues(grantRow([grant({ cast: 'wpb' })]))).toEqual([]);
        expect(
            spellIssues(grantRow([grant({ cast: '1+floor(sl/2)' })]))
        ).toEqual([]);
    });

    it('requires consumeOnUse on a wfrpReroll grant', () => {
        const reroll = {
            ...grant(1),
            ability: {
                ...grant(1).ability,
                effects: [
                    { kind: 'wfrpReroll', on: 'failedTest', mode: 'reroll' },
                ],
            },
        };

        expect(spellIssues(grantRow([reroll])).join('\n')).toContain(
            'wfrpReroll must be a one-shot grant'
        );
        expect(
            spellIssues(grantRow([{ ...reroll, consumeOnUse: true }]))
        ).toEqual([]);
    });

    it('rejects {cast} in a top-level modifyStat', () => {
        const issues = spellIssues(
            grantRow([
                {
                    kind: 'modifyStat',
                    stat: 'initiative',
                    flat: { cast: 'wpb' },
                    duration: { rounds: 3 },
                },
            ])
        );

        expect(issues.join('\n')).toMatch(/\{cast\} is allowed only/);
    });

    it('rejects an unknown variable', () => {
        expect(
            spellIssues(grantRow([grant({ cast: 'foo' })])).join('\n')
        ).toMatch(/unknown variable "foo"/);
    });

    it('allows {cast} in teleportSelf feet, summon count and targeting maxTargets only', () => {
        const teleportRow = (effect: unknown, maxTargets: unknown = 20): Row => ({
            ...grantRow([effect]),
            targeting: {
                kind: 'template',
                shape: 'circle',
                size: 5,
                side: 'all',
                maxTargets,
                exact: true,
                range: 60,
            },
        });

        expect(
            spellIssues(
                teleportRow({ kind: 'teleportSelf', feet: { cast: '(wpb+sl)*3' } })
            )
        ).toEqual([]);

        expect(
            castValueIssues(
                [{ kind: 'summon', unitId: 'u', count: { cast: 'wpb+sl' } }],
                { kind: 'area', side: 'enemy', maxTargets: { cast: 'wpb' } }
            )
        ).toEqual([]);

        expect(
            castValueIssues([
                { kind: 'summon', unitId: 'u', duration: { cast: 'wpb' } },
            ]).join('\n')
        ).toMatch(/\{cast\} is allowed only/);

        expect(
            castValueIssues([], { kind: 'area', range: { cast: 'wpb' } }).join(
                '\n'
            )
        ).toMatch(/\{cast\} is allowed only/);
    });

    it('rejects sl in a maxTargets {cast}, which resolves before the roll', () => {
        expect(
            castValueIssues([], {
                kind: 'area',
                side: 'enemy',
                maxTargets: { cast: 'wpb+sl' },
            }).join('\n')
        ).toMatch(/maxTargets resolves before the cast roll/);
    });

    it('rejects a teleportSelf outside a circle template of side all', () => {
        const row = grantRow([
            { kind: 'teleportSelf', feet: { cast: 'wp*3' } },
        ]);

        expect(spellIssues(row).join('\n')).toContain(
            'does not fit a teleport spell'
        );
    });
});

describe('spellIssues wfrpCleanse', () => {
    const cleanseRow = (effects: unknown[], targeting: unknown): Row => ({
        name: 'Fixture Mending',
        level: 1,
        cost: 'action',
        description: 'A warm touch that eases an ally of what ails them.',
        casting: { magic: { cn: 4, kind: 'arcane', overcast: null } },
        targeting,
        dice: 0,
        spellEffects: effects,
        lists: ['School of Embers'],
    });

    const cleanse = {
        kind: 'wfrpCleanse',
        conditions: ['fatigued'],
        levels: 1,
        affects: 'targets',
    };

    const ally = { kind: 'ally', range: 30 };

    it('accepts a cleanse without a duration', () => {
        expect(spellIssues(cleanseRow([cleanse], ally))).toEqual([]);
    });

    it('rejects a duration', () => {
        expect(
            spellIssues(
                cleanseRow([{ ...cleanse, duration: { rounds: 3 } }], ally)
            ).join('\n')
        ).toMatch(/wfrpCleanse/);
    });

    it('rejects an enemy target', () => {
        expect(
            spellIssues(
                cleanseRow([cleanse], { kind: 'enemy', range: 30 })
            ).join('\n')
        ).toMatch(/does not fit a cleanse spell/);
    });

    it('accepts an allied area', () => {
        expect(
            spellIssues(
                cleanseRow([cleanse], {
                    kind: 'area',
                    side: 'ally',
                    range: 30,
                })
            )
        ).toEqual([]);
    });

    it('goes with a heal and with a grantAbility', () => {
        const heal = { kind: 'heal', amount: { spellRoll: 100 } };

        const grant = {
            kind: 'grantAbility',
            target: 'targets',
            duration: { rounds: 3 },
            ability: {
                id: 'g',
                name: 'Ward',
                trigger: { event: 'passive' },
                effects: [{ kind: 'wfrpWard', value: 1 }],
            },
        };

        expect(
            spellIssues({ ...cleanseRow([heal, cleanse], ally), dice: 1 })
        ).toEqual([]);
        expect(spellIssues(cleanseRow([cleanse, grant], ally))).toEqual([]);
    });
});

describe('spellIssues crit, corruption and ailment effects', () => {
    const bodyRow = (effects: unknown[], targeting: unknown): Row => ({
        name: 'Fixture Mercy',
        level: 1,
        cost: 'action',
        description: 'A quiet prayer that closes what the blade opened.',
        casting: { magic: { cn: 4, kind: 'arcane', overcast: null } },
        targeting,
        dice: 0,
        spellEffects: effects,
        lists: ['School of Embers'],
    });

    const ally = { kind: 'ally', range: 30 };

    it('accepts heal, stabilise, corruption and ailment effects without duration', () => {
        for (const e of [
            { kind: 'wfrpCrit', op: 'heal', count: 1, perSl: 2 },
            { kind: 'wfrpCrit', op: 'stabilise', rounds: { formula: 'fb' } },
            { kind: 'wfrpCorruption', delta: -1, perSl: 2 },
            { kind: 'wfrpAilment', ailment: 'disease', op: 'cure' },
        ])
            expect(spellIssues(bodyRow([e], ally))).toEqual([]);
    });

    it('rejects an unknown test or difficulty', () => {
        const bad = (test: unknown) =>
            spellIssues(bodyRow([{ kind: 'wfrpCorruption', delta: 1, test }], ally)).join('\n');

        expect(bad({ test: 'nope' })).toMatch(/not allowed/);
        expect(bad({ test: 'endurance', difficulty: 'brutal' })).toMatch(/not allowed/);
    });

    it('stabilise needs rounds and heal takes none', () => {
        expect(spellIssues(bodyRow([{ kind: 'wfrpCrit', op: 'stabilise' }], ally)).join('\n')).toMatch(
            /not allowed/
        );
    });

    it('wfrpOnCritTaken is valid only inside a grant', () => {
        const reaction = {
            kind: 'wfrpOnCritTaken',
            test: 'endurance',
            difficulty: 'average',
            onFail: [{ condition: 'prone' }],
        };

        const grant = (effects: unknown[]) => ({
            kind: 'grantAbility',
            target: 'targets',
            duration: { rounds: 3 },
            ability: { id: 'g', name: 'Pain', trigger: { event: 'passive' }, effects },
        });

        expect(spellIssues(bodyRow([grant([reaction])], ally))).toEqual([]);
        expect(spellIssues(bodyRow([reaction], ally)).join('\n')).toMatch(/not allowed/);
        expect(
            spellIssues(
                bodyRow([grant([{ ...reaction, onFail: [{ condition: 'nonsense' }] }])], ally)
            ).join('\n')
        ).toMatch(/not honoured/);
    });
});

describe('spellIssues global test mods and small effects', () => {
    const row = (effects: unknown[]): Row => ({
        name: 'Fixture Calm',
        level: 1,
        cost: 'action',
        description: 'A hush that dulls what would rattle the mind.',
        casting: { magic: { cn: 4, kind: 'arcane', overcast: null } },
        targeting: { kind: 'ally', range: 30 },
        dice: 0,
        spellEffects: effects,
        lists: ['School of Embers'],
    });

    const grant = (effect: unknown) => ({
        kind: 'grantAbility',
        target: 'targets',
        duration: { rounds: 3 },
        ability: { id: 'g', name: 'Calm', trigger: { event: 'passive' }, effects: [effect] },
    });

    it('accepts the flags, the aura and ignoreImmunity inside a grant', () => {
        for (const e of [
            { kind: 'wfrpIgnoreConditionMods', scope: 'mental' },
            { kind: 'wfrpNoFortune' },
            { kind: 'wfrpAdvantageDrain', rangeFt: { cast: 'wpb*3' } },
            { kind: 'wfrpPsychology', psychology: 'fear', value: 1, ignoreImmunity: ['undead'] },
        ])
            expect(spellIssues(row([grant(e)]))).toEqual([]);
    });

    it('rejects a bad scope, an out-of-range aura and a stray field', () => {
        for (const e of [
            { kind: 'wfrpIgnoreConditionMods', scope: 'physical' },
            { kind: 'wfrpAdvantageDrain', rangeFt: 1 },
            { kind: 'wfrpNoFortune', extra: true },
        ])
            expect(spellIssues(row([grant(e)])).join('\n')).toMatch(/not honoured/);
    });
});

describe('spellIssues wider grants', () => {
    const row = (effects: unknown[], targeting: unknown): Row => ({
        name: 'Fixture Hex',
        level: 1,
        cost: 'action',
        description: 'A petty curse that tangles the footing of a foe.',
        casting: { magic: { cn: 4, kind: 'arcane', overcast: null } },
        targeting,
        dice: 0,
        spellEffects: effects,
        lists: ['School of Embers'],
    });

    const grantOf = (effects: unknown[], target = 'targets') => ({
        kind: 'grantAbility',
        target,
        duration: { rounds: 3 },
        ability: {
            id: 'g',
            name: 'Granted',
            trigger: { event: 'passive' },
            effects,
        },
    });

    const enemy = { kind: 'enemy', range: 30 };

    it('accepts a hostile grant on an enemy and on an enemy area', () => {
        const hex = grantOf([{ kind: 'wfrpTestMod', test: '*', sl: -1 }]);

        expect(spellIssues(row([hex], enemy))).toEqual([]);
        expect(
            spellIssues(row([hex], { kind: 'area', side: 'enemy', range: 30 }))
        ).toEqual([]);
    });

    it('lets a hostile grant carry an attribute, but not an allied one', () => {
        const hex = grantOf([{ kind: 'wfrpTestMod', test: '*', sl: -1 }]);

        const withAttribute = (base: Record<string, unknown>) => ({
            ...base,
            casting: {
                magic: {
                    cn: 4,
                    kind: 'arcane',
                    overcast: null,
                    attribute: { condition: 'prone', levels: 1 },
                },
            },
        });

        expect(spellIssues(withAttribute(row([hex], enemy)))).toEqual([]);

        const issues = spellIssues(
            withAttribute(row([hex], { kind: 'ally', range: 30 }))
        );

        expect(issues.join('\n')).toMatch(/cannot carry an attribute/);
    });

    it('does not tie a self cleanse to the spell targeting', () => {
        const drain = row(
            [
                { kind: 'dealDamage', amount: { spellRoll: 100 }, damageType: 'magic' },
                {
                    kind: 'wfrpCleanse',
                    conditions: ['fatigued'],
                    levels: 'all',
                    affects: 'self',
                },
            ],
            enemy
        );

        expect(spellIssues({ ...drain, damageBonus: 6 })).toEqual([]);
    });

    it('accepts regenerate, a granted attack and condition immunity', () => {
        const ally = { kind: 'ally', range: 30 };

        expect(
            spellIssues(row([grantOf([{ kind: 'wfrpRegenerate' }])], ally))
        ).toEqual([]);
        expect(
            spellIssues(
                row(
                    [
                        grantOf([
                            {
                                kind: 'wfrpAttack',
                                attack: 'melee',
                                damage: 3,
                                magical: true,
                            },
                        ]),
                    ],
                    ally
                )
            )
        ).toEqual([]);
        expect(
            spellIssues(
                row(
                    [
                        grantOf([
                            {
                                kind: 'flag',
                                flag: 'conditionImmunity',
                                conditions: ['ablaze'],
                            },
                        ]),
                    ],
                    ally
                )
            )
        ).toEqual([]);
    });

    it('rejects an unknown immunity condition', () => {
        const issues = spellIssues(
            row(
                [
                    grantOf([
                        {
                            kind: 'flag',
                            flag: 'conditionImmunity',
                            conditions: ['nope'],
                        },
                    ]),
                ],
                { kind: 'ally', range: 30 }
            )
        );

        expect(issues.join('\n')).toMatch(/not honoured/);
    });

    it('chooseOne takes grantAbility options and rejects others', () => {
        const quality = (damage: string) =>
            grantOf(
                [
                    {
                        kind: 'wfrpWeaponQuality',
                        appliesTo: 'melee',
                        damage,
                        damageMode: 'set',
                        magical: true,
                    },
                ],
                'self'
            );

        const self = { kind: 'self' };

        expect(
            spellIssues(
                row(
                    [
                        {
                            kind: 'chooseOne',
                            options: [quality('4'), quality('5'), quality('6')],
                        },
                    ],
                    self
                )
            )
        ).toEqual([]);
        expect(
            spellIssues(
                row(
                    [
                        {
                            kind: 'chooseOne',
                            options: [
                                quality('4'),
                                { kind: 'dealDamage', amount: { spellRoll: 100 } },
                            ],
                        },
                    ],
                    self
                )
            ).join('\n')
        ).toMatch(/chooseOne option "dealDamage" is not allowed/);
    });
});

describe('spellIssues attribute v2', () => {
    const withAttribute = (attribute: Record<string, unknown>): Row => ({
        ...emberDart,
        dice: undefined,
        upcastDice: undefined,
        spellEffects: [],
        casting: {
            magic: { cn: 4, kind: 'arcane', overcast: null, attribute },
        },
    });

    const issuesOf = (attribute: Record<string, unknown>) =>
        spellIssues(withAttribute(attribute)).join('\n');

    it('accepts swap unconscious, lock with an endTest and a roundTest', () => {
        expect(
            issuesOf({
                condition: 'prone',
                rounds: 2,
                ifState: { condition: 'prone', swap: 'unconscious' },
            })
        ).not.toMatch(/attribute/);
        expect(
            issuesOf({
                condition: 'stunned',
                rounds: 3,
                endTest: 'int',
                lock: true,
                roundTest: {
                    test: 'endurance',
                    at: 'roundStart',
                    onFail: 'loseTurn',
                },
            })
        ).not.toMatch(/attribute/);
    });

    it('rejects unconscious as the condition', () => {
        expect(issuesOf({ condition: 'unconscious' })).toMatch(
            /attribute condition "unconscious" is not allowed/
        );
    });

    it('rejects an unknown roundTest test', () => {
        expect(
            issuesOf({
                condition: 'stunned',
                roundTest: { test: 'foo', at: 'roundEnd', onFail: 'loseTurn' },
            })
        ).toMatch(/roundTest test "foo"/);
    });

    it('rejects unconscious as then, a then without rounds and strength off entangled', () => {
        const text = issuesOf({
            condition: 'fatigued',
            then: { condition: 'unconscious' },
            strength: 30,
        });

        expect(text).toMatch(/attribute then "unconscious"/);
        expect(text).toMatch(/attribute then needs rounds/);
        expect(text).toMatch(/strength is only for entangled/);
    });
});

describe('caster-gated body effects', () => {
    const body = (spellEffects: Record<string, unknown>[]): Row => ({
        name: 'Fixture Gleam',
        level: 1,
        cost: 'action',
        description: 'A cleansing light that mends the body of an ally.',
        casting: { magic: { cn: 8, kind: 'arcane', overcast: null } },
        targeting: { kind: 'ally', range: 15 },
        dice: 0,
        spellEffects,
        lists: ['School of Radiance'],
    });

    it('accepts a caster-rolled test and a plain-dice caster cost', () => {
        const effects = [
            { kind: 'wfrpCorruption', delta: -1, test: { test: 'channelling', difficulty: 'veryHard', by: 'caster' } },
            { kind: 'wfrpAilment', ailment: 'disease', op: 'cure', count: 1, perSl: 2, casterCost: { damage: '1d10', per: 'item' } },
        ];

        expect(spellIssues(body(effects))).toEqual([]);
    });

    it('rejects a caster cost with an unknown variable', () => {
        const effects = [
            { kind: 'wfrpAilment', ailment: 'disease', op: 'cure', casterCost: { damage: '1d10+foo', per: 'item' } },
        ];

        expect(spellIssues(body(effects)).length).toBeGreaterThan(0);
    });
});

describe('spellIssues p11b choices, clean bonus, fortune gate, armour wear', () => {
    const base = (spellEffects: unknown[], targeting: unknown, extra: Row = {}): Row => ({
        name: 'Fixture Rite',
        level: 1,
        cost: 'action',
        description: 'A quiet rite that mends what is broken.',
        casting: { magic: { cn: 0, kind: 'miracle', overcast: null } },
        targeting,
        dice: 0,
        spellEffects,
        lists: ['Rites of the Green Cradle'],
        ...extra,
    });

    const heal = { kind: 'heal', amount: { spellRoll: 100 } };

    const cure = { kind: 'wfrpAilment', ailment: 'disease', op: 'cure' };

    it('accepts a heal or cure choice on an ally with a damageBonus', () => {
        const row = base(
            [{ kind: 'chooseOne', options: [heal, cure] }],
            { kind: 'ally', range: 5 },
            { damageBonus: 0 }
        );

        expect(
            spellIssues(row).filter((i) => /chooseOne|does not fit|needs dice/.test(i))
        ).toEqual([]);
    });

    it('needs a power when a choice holds a heal', () => {
        const row = base(
            [{ kind: 'chooseOne', options: [heal, cure] }],
            { kind: 'ally', range: 5 }
        );

        expect(spellIssues(row).join('\n')).toMatch(/needs dice/);
    });

    it('rejects a heal option that is not a spell roll', () => {
        const row = base(
            [
                {
                    kind: 'chooseOne',
                    options: [{ kind: 'heal', amount: { percentOf: 'maxHp', value: 30 } }, cure],
                },
            ],
            { kind: 'ally', range: 5 },
            { damageBonus: 0 }
        );

        expect(spellIssues(row).join('\n')).toMatch(/chooseOne option "heal"/);
    });

    it('accepts ifClean on a cleanse, onlyAtZero on a fortune and armour wear on an enemy', () => {
        const area = { kind: 'area', side: 'ally', maxTargets: 2, range: 30 };

        const cleanse = {
            kind: 'wfrpCleanse',
            conditions: 'any',
            levels: 1,
            affects: 'targets',
            ifClean: { testMod: { test: '*', sl: 1 }, rounds: 1 },
        };

        expect(spellIssues(base([cleanse], area))).toEqual([]);
        expect(
            spellIssues(
                base(
                    [{ kind: 'wfrpFortune', pool: 'fortune', gain: 1, onlyAtZero: true }],
                    { kind: 'self' }
                )
            )
        ).toEqual([]);
        expect(
            spellIssues(
                base(
                    [{ kind: 'wfrpArmourWear', amount: 1, material: 'soft', location: 'random' }],
                    { kind: 'enemy', range: 5 },
                    { casting: { magic: { cn: 0, kind: 'petty', overcast: null } }, lists: ['Cantrips'] }
                )
            )
        ).toEqual([]);
    });

    it('rejects a malformed ifClean', () => {
        const cleanse = {
            kind: 'wfrpCleanse',
            conditions: 'any',
            levels: 1,
            affects: 'targets',
            ifClean: { testMod: { test: '*', sl: 9 }, rounds: 1 },
        };

        expect(spellIssues(base([cleanse], { kind: 'self' })).length).toBeGreaterThan(0);
    });
});

describe('spellIssues P12 T12 rows', () => {
    const base: Row = {
        name: 'Fixture Row',
        level: 1,
        cost: 'action',
        description: 'A fixture spell with a choice of outcomes.',
        casting: { magic: { cn: 6, kind: 'arcane', overcast: null } },
        dice: 0,
        lists: ['School of Embers'],
    };

    const ring = {
        kind: 'template',
        shape: 'circle',
        size: 5,
        side: 'all',
        maxTargets: 20,
        exact: true,
        range: 60,
    };

    it('allows departCondition surprised on a teleport and nothing else', () => {
        const row = (departCondition: string): Row => ({
            ...base,
            targeting: ring,
            spellEffects: [{ kind: 'teleportSelf', feet: 30, departCondition }],
        });

        expect(spellIssues(row('surprised'))).toEqual([]);
        expect(spellIssues(row('blinded')).join('\n')).toContain(
            'departCondition may only be "surprised"'
        );
    });

    it('accepts a damage-or-backfire choice on an enemy and rejects it on an ally', () => {
        const row = (targeting: unknown): Row => ({
            ...base,
            dice: 1,
            targeting,
            spellEffects: [
                {
                    kind: 'chooseOne',
                    options: [
                        { kind: 'dealDamage', amount: { spellRoll: 100 }, damageType: 'magic' },
                        { kind: 'wfrpBackfire', damage: '1d10', plusSl: true },
                    ],
                },
            ],
        });

        expect(spellIssues(row({ kind: 'enemy', range: 60 }))).toEqual([]);
        expect(spellIssues(row({ kind: 'ally', range: 5 })).join('\n')).toContain(
            'does not fit a choice spell'
        );
    });

    it('accepts a choice of ally grants with an SL-gated quality', () => {
        const grantOption = (extra: boolean) => ({
            kind: 'grantAbility',
            ability: {
                id: 'grant',
                name: 'Fixture Bands',
                trigger: { event: 'passive' },
                effects: [
                    {
                        kind: 'wfrpWeaponQuality',
                        appliesTo: 'all',
                        damage: { cast: 'wpb' },
                        damageMode: 'add',
                        qualities: [
                            { key: 'unbreakable' },
                            ...(extra ? [{ key: 'damaging', minSl: 3 }] : []),
                        ],
                        magical: true,
                        castSl: { cast: 'sl' },
                    },
                ],
            },
            target: 'targets',
            duration: { rounds: { formula: 'wpb' } },
        });

        const row: Row = {
            ...base,
            targeting: { kind: 'ally', range: 5 },
            spellEffects: [
                { kind: 'chooseOne', options: [grantOption(false), grantOption(true)] },
            ],
        };

        expect(spellIssues(row)).toEqual([]);
    });
});
