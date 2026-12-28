import { describe, expect, it } from 'vitest';

import {
    AttackType,
    CombatStatus,
    ParticipantSide,
} from '@/lib/constants/battle';
import { courageIn, withCourage, withCourageScale } from '@/lib/test/courage';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { buildParticipantPatch } from '@/lib/utils/battle/store/participant-patch';
import {
    healthState,
    PLAYER_VIEWER,
    redactParticipantsForViewer,
    redactPatchesForViewer,
    redactPendingForViewer,
} from '@/lib/utils/battle/view';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipantPatch } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type { PendingStrike } from '@/types/battle/checks';

const base = createMockParticipant();

const foe = (
    over: Partial<BattleParticipant['combatStats']> = {}
): BattleParticipant => ({
    ...base,
    basicInfo: {
        ...base.basicInfo,
        id: 'foe',
        side: ParticipantSide.ENEMY,
        controlledBy: 'dm',
    },
    abilities: {
        ...base.abilities,
        strength: 22,
        system: { key: 'd20', data: { hp: 1, ext: { morale: { v: 3 } } } },
    },
    combatStats: {
        ...base.combatStats,
        maxHp: 40,
        currentHp: 30,
        tempHp: 4,
        armorClass: 18,
        ...over,
    },
    battleData: {
        ...base.battleData,
        hpMultiplier: 1.5,
        system: { key: 'd20', data: { ext: { lair: { x: 1 } } } },
    },
});

const player = { ...PLAYER_VIEWER, userId: 'u1' };

describe('redactParticipantsForViewer', () => {
    it('ДМ: той самий масив', () => {
        const all = [foe()];

        expect(
            redactParticipantsForViewer(
                { ...player, isDM: true },
                all,
                DEFAULT_RULES
            )
        ).toBe(all);
    });

    it('ворог: HP у відро, без AC/tempHp/scores/ext/множників', () => {
        const [p] = redactParticipantsForViewer(player, [foe()], DEFAULT_RULES);

        expect(p.combatStats).toMatchObject({
            maxHp: 100,
            currentHp: 75,
            tempHp: 0,
            armorClass: 0,
        });
        expect(p.abilities.strength).toBe(10);
        expect(JSON.stringify(p.abilities.system)).not.toContain('morale');
        expect(JSON.stringify(p)).not.toContain('lair');
        expect(p.battleData.hpMultiplier).toBeUndefined();
        expect(p.basicInfo.name).toBe(base.basicInfo.name);
    });

    it('проєкція зберігає healthState для кожного відра', () => {
        for (const currentHp of [40, 39, 21, 20, 11, 10, 1, 0]) {
            const raw = foe({ currentHp });

            const [p] = redactParticipantsForViewer(
                player,
                [raw],
                DEFAULT_RULES
            );

            expect(healthState(p)).toBe(healthState(raw));
        }

        const dead = foe({ currentHp: 5, status: CombatStatus.DEAD });

        expect(
            healthState(
                redactParticipantsForViewer(player, [dead], DEFAULT_RULES)[0]
            )
        ).toBe('down');
    });

    it('союзник, власний і exact-глядач не редагуються', () => {
        const ally = {
            ...foe(),
            basicInfo: { ...foe().basicInfo, side: ParticipantSide.ALLY },
        };

        const own = {
            ...foe(),
            basicInfo: { ...foe().basicInfo, controlledBy: 'u1' },
        };

        const all = [ally, own];

        expect(redactParticipantsForViewer(player, all, DEFAULT_RULES)).toBe(
            all
        );

        const enemies = [foe()];

        expect(
            redactParticipantsForViewer(
                { ...player, canSeeEnemyHp: true },
                enemies,
                DEFAULT_RULES
            )
        ).toBe(enemies);
    });

    it('pending: резерв стає заглушкою, приклик ворога проєктується', () => {
        const reserved = {
            ...foe(),
            battleData: { ...foe().battleData, reserved: true },
        };

        const [stub, summon] = redactPendingForViewer(
            player,
            [reserved, foe()],
            DEFAULT_RULES
        );

        expect(stub.battleData).toEqual({ reserved: true });
        expect(summon.combatStats.maxHp).toBe(100);
    });

    it('pending: ДМ бачить той самий масив без змін', () => {
        const reserved = {
            ...foe(),
            battleData: { ...foe().battleData, reserved: true },
        };

        const pending = [reserved, foe()];

        expect(
            redactPendingForViewer(
                { ...player, isDM: true },
                pending,
                DEFAULT_RULES
            )
        ).toBe(pending);
    });

    it('pending: a waiting enemy has no place, an ally keeps it', () => {
        const at = { x: 7, y: 7 };

        const placed = (p: BattleParticipant): BattleParticipant => ({
            ...p,
            battleData: { ...p.battleData, position: at, facing: 'e' },
        });

        const [enemy, ally] = redactPendingForViewer(
            player,
            [placed(foe()), placed(base)],
            DEFAULT_RULES
        );

        expect(enemy.battleData.position).toBeUndefined();
        expect(enemy.battleData.facing).toBeUndefined();
        expect(ally.battleData.position).toEqual(at);
    });

    it('pending: порожній список лишається порожнім', () => {
        expect(redactPendingForViewer(player, [], DEFAULT_RULES)).toEqual([]);
    });
});

describe('redactPatchesForViewer', () => {
    it('патч ворога: HP проєктується за maxHp власника, AC/tempHp/ext зникають', () => {
        const owner = foe({ currentHp: 5 });

        const [patch] = redactPatchesForViewer(
            player,
            [
                {
                    id: 'foe',
                    combatStats: { currentHp: 5, armorClass: 20, tempHp: 2 },
                    battleData: {
                        hpMultiplier: 2,
                        system: { key: 'd20', data: { ext: { a: 1 } } },
                    },
                },
            ],
            [owner],
            DEFAULT_RULES
        );

        expect(patch.combatStats).toEqual({ currentHp: 10, maxHp: 100 });
        expect(patch.battleData?.hpMultiplier).toBeUndefined();
        expect(JSON.stringify(patch)).not.toContain('"ext"');
    });

    it('патч союзника без змін (той самий об єкт)', () => {
        const ally = {
            ...foe(),
            basicInfo: { ...foe().basicInfo, side: ParticipantSide.ALLY },
        };

        const patches = [{ id: 'foe', combatStats: { currentHp: 1 } }];

        expect(
            redactPatchesForViewer(player, patches, [ally], DEFAULT_RULES)
        ).toBe(patches);
    });
});

describe('a roll that is no longer pending', () => {
    const strike: PendingStrike = {
        kind: 'strike',
        id: 's1',
        ownerId: 'foe',
        abilityKey: 'mechanic:m:a',
        ability: { key: 'mechanic:m:a', name: 'Blow' },
        targetId: 'hero',
        attackKind: AttackType.MELEE,
        usesReaction: true,
        refundable: true,
        round: 1,
    };

    const waiting = (): BattleParticipant => ({
        ...foe(),
        battleData: { ...foe().battleData, pendingChecks: [strike] },
    });

    const redact = (patch: BattleParticipantPatch) =>
        redactPatchesForViewer(player, [patch], [foe()], DEFAULT_RULES)[0];

    it('tells the player a rolled strike back of a monster is gone', () => {
        const patch = buildParticipantPatch(waiting(), foe());

        expect(patch).toMatchObject({ cleared: ['pendingChecks'] });
        expect(redact(patch as BattleParticipantPatch).cleared).toEqual([
            'pendingChecks',
        ]);
    });

    it('keeps an emptied queue', () => {
        expect(
            redact({ id: 'foe', battleData: { pendingChecks: [] } }).battleData
        ).toEqual({ pendingChecks: [] });
    });

    it('names cleared projected fields but no hidden one', () => {
        const out = redact({
            id: 'foe',
            cleared: [
                'pendingChecks',
                'strikeBacks',
                'turnResume',
                'forcedAction',
                'resolvedAbilities',
                'system',
            ],
        });

        expect(out.cleared).toEqual([
            'pendingChecks',
            'resolvedAbilities',
            'system',
        ]);
    });

    it('keeps the label an unnamed mechanic is named by', () => {
        const label = { message: 'rules.readyMechanics.counterBlow.name' };

        const owner = waiting();

        owner.battleData.pendingChecks = [
            { ...strike, ability: { ...strike.ability, label } },
        ];

        const [seen] = redactParticipantsForViewer(
            player,
            [owner],
            DEFAULT_RULES
        );

        expect(seen.battleData.pendingChecks?.[0]).toMatchObject({
            ability: { label },
        });
    });

    it('shows a pending strike with no numbers, target or flags', () => {
        const [seen] = redactParticipantsForViewer(
            player,
            [waiting()],
            DEFAULT_RULES
        );

        expect(seen.battleData.pendingChecks).toEqual([
            {
                ...strike,
                targetId: '',
                usesReaction: false,
                refundable: false,
            },
        ]);
    });
});

const SCALE_RULES = withCourageScale(DEFAULT_RULES);

describe('statblock numbers (L8b M1/morale)', () => {
    const armed = (): BattleParticipant => {
        const p = withCourage(foe(), 2);

        return {
            ...p,
            battleData: {
                ...p.battleData,
                attacks: [
                    {
                        id: 'a1',
                        name: 'Bite',
                        type: 'melee',
                        attackBonus: 9,
                        damageDice: '3d8',
                        damageType: 'fire',
                        range: '30',
                        reachCells: 2,
                        damageBonus: 4,
                        guaranteedDamage: 3,
                        versatileDice: '2d10',
                    },
                ],
                resolvedAbilities: [
                    {
                        key: 'r1',
                        effects: [
                            {
                                flag: 'resistance',
                                damageType: 'fire',
                                percent: 50,
                            },
                        ],
                    },
                    {
                        key: 'r2',
                        effects: [
                            {
                                flag: 'resistance',
                                damageType: 'cold',
                                percent: 100,
                            },
                            { flag: 'guaranteedHit' },
                        ],
                    },
                ],
            } as unknown as BattleParticipant['battleData'],
        };
    };

    it('ворог: опори й бонуси атак знято, дальність лишається', () => {
        const [p] = redactParticipantsForViewer(player, [armed()], SCALE_RULES);

        const [atk] = p.battleData.attacks;

        expect(atk).toMatchObject({
            name: 'Bite',
            range: '30',
            reachCells: 2,
            damageType: 'fire',
            attackBonus: 0,
            damageDice: '',
        });
        expect(atk.damageBonus).toBeUndefined();
        expect(atk.guaranteedDamage).toBeUndefined();
        expect(atk.versatileDice).toBeUndefined();
        expect(p.battleData.resolvedAbilities.map((a) => a.key)).toEqual([
            'r2',
        ]);
        expect(JSON.stringify(p.battleData.resolvedAbilities)).not.toContain(
            'resistance'
        );
    });

    it('здібність зі змішаними ефектами втрачає опис і details, що могли нести числа опорів', () => {
        const base = armed();

        const withText = {
            ...base,
            battleData: {
                ...base.battleData,
                resolvedAbilities: [
                    {
                        key: 'r3',
                        description: 'Resists fire 50%',
                        details: 'x',
                        effects: [
                            {
                                flag: 'resistance',
                                damageType: 'fire',
                                percent: 50,
                            },
                            { flag: 'guaranteedHit' },
                        ],
                    },
                ],
            },
        } as unknown as BattleParticipant;

        const [p] = redactParticipantsForViewer(
            player,
            [withText],
            SCALE_RULES
        );

        expect(JSON.stringify(p.battleData.resolvedAbilities)).not.toContain(
            '50'
        );
    });

    it('мораль ворога нейтральна, союзника лишається', () => {
        const [enemy] = redactParticipantsForViewer(
            player,
            [armed()],
            SCALE_RULES
        );

        expect(enemy.combatStats).toMatchObject({ morale: 0 });
        expect(enemy.battleData.scales?.courage).toBeUndefined();

        const ally = {
            ...armed(),
            basicInfo: { ...armed().basicInfo, side: ParticipantSide.ALLY },
        };

        expect(
            courageIn(
                redactParticipantsForViewer(player, [ally], SCALE_RULES)[0]
            )
        ).toBe(2);
    });

    it('глядач із seeEnemyHp і ДМ бачать усе', () => {
        const all = [armed()];

        expect(
            redactParticipantsForViewer(
                { ...player, canSeeEnemyHp: true },
                all,
                SCALE_RULES
            )
        ).toBe(all);
    });

    it('патч: мораль і числа атак ворога знято', () => {
        const owner = armed();

        const [patch] = redactPatchesForViewer(
            player,
            [
                {
                    id: 'foe',
                    combatStats: {
                        ...{ morale: 3 },
                        status: CombatStatus.ACTIVE,
                    },
                    battleData: {
                        attacks: owner.battleData.attacks,
                        system: owner.battleData.system,
                    },
                },
            ],
            [owner],
            SCALE_RULES
        );

        expect(patch.combatStats).not.toHaveProperty('morale');
        expect(patch.battleData?.system).toEqual({
            key: 'd20',
            data: {},
        });
        expect(patch.battleData?.attacks?.[0].attackBonus).toBe(0);
    });
});

describe('enemy battleData allowlist', () => {
    const LEAKY = {
        hpMultiplier: 2,
        damageMultiplier: 2,
        lairResistances: 1,
        senses: { darkvision: 60 },
        languages: 'abyssal',
        telepathy: 120,
        pendingHits: [],
        ingredientStock: { x: 1 },
        legendary: { actions: 3 },
        equippedArtifacts: [{ artifactId: 'a1' }],
        artifactSets: [{ setId: 's1' }],
        pools: { mana: { current: 3, max: 9 } },
        abilityUsage: { k: { battle: 1, round: 1, turn: 1 } },
        pendingCast: { spellId: 'fireball' },
        transform: { formId: 'bear' },
        schoolMastery: { fire: 'expert' },
        ammo: { a: 3 },
        reload: { a: 1 },
        charmReturn: { side: 'enemy', controlledBy: 'dm' },
        extraMovement: 10,
        brandNewSecretKey: 'nope',
    };

    const withLeaks = (): BattleParticipant => {
        const p = foe();

        return {
            ...p,
            battleData: {
                ...p.battleData,
                ...LEAKY,
                position: { x: 1, y: 2 },
                dying: true,
            },
        } as unknown as BattleParticipant;
    };

    it.each(Object.keys(LEAKY))('ворог: %s не витікає', (key) => {
        const [p] = redactParticipantsForViewer(
            player,
            [withLeaks()],
            DEFAULT_RULES
        );

        expect(p.battleData[key as keyof typeof p.battleData]).toEqual(
            key === 'equippedArtifacts' ? [] : undefined
        );
    });

    it('невідомий ключ не проходить, публічні лишаються', () => {
        const [p] = redactParticipantsForViewer(
            player,
            [withLeaks()],
            DEFAULT_RULES
        );

        expect(p.battleData).not.toHaveProperty('brandNewSecretKey');
        expect(p.battleData).toMatchObject({
            position: { x: 1, y: 2 },
            dying: true,
        });
        expect(p.battleData.equippedArtifacts).toEqual([]);
    });

    it('resolvedAbilities зводяться до публічного підмножини', () => {
        const p = withLeaks();

        p.battleData.resolvedAbilities = [
            {
                key: 'k',
                name: 'n',
                description: 'secret text',
                details: 'secret',
                cost: { x: 1 },
                trigger: { event: 'passive' },
                effects: [{ flag: 'guaranteedHit' }],
                source: { type: 'unit', id: 'u', name: 'U' },
            },
        ] as unknown as BattleParticipant['battleData']['resolvedAbilities'];

        const [out] = redactParticipantsForViewer(player, [p], DEFAULT_RULES);

        const [ability] = out.battleData.resolvedAbilities as unknown as Record<
            string,
            unknown
        >[];

        expect(
            Object.keys(ability)
                .filter((k) => ability[k] !== undefined)
                .sort()
        ).toEqual(['effects', 'key', 'name', 'source', 'trigger']);
    });

    it('granted abilities on an active effect are redacted like resolvedAbilities', () => {
        const p = withLeaks();

        p.battleData.activeEffects = [
            {
                id: 'fx',
                name: 'Ward',
                type: 'buff',
                duration: 3,
                appliedAt: { round: 1, timestamp: new Date(0) },
                effects: [],
                granted: {
                    casterId: 'c',
                    abilities: [
                        {
                            key: 'grant:k',
                            name: 'n',
                            description: 'secret text',
                            trigger: { event: 'passive' },
                            effects: [{ kind: 'note', text: 'open' }],
                            source: { type: 'effect', id: 'e', name: 'E' },
                        },
                    ],
                },
            },
        ] as unknown as BattleParticipant['battleData']['activeEffects'];

        const [out] = redactParticipantsForViewer(player, [p], DEFAULT_RULES);

        const [ability] = out.battleData.activeEffects[0].granted
            ?.abilities as unknown as Record<string, unknown>[];

        expect(ability.description).toBeUndefined();
        expect(ability.key).toBe('grant:k');
    });

    it('movement is public (fly filter), the rest of the speeds stay out of the allowlist', () => {
        const p = withLeaks();

        p.battleData.movement = { fly: 60 } as never;

        const [out] = redactParticipantsForViewer(player, [p], DEFAULT_RULES);

        expect(out.battleData.movement).toEqual({ fly: 60 });

        const [patch] = redactPatchesForViewer(
            player,
            [
                {
                    id: 'foe',
                    battleData: {
                        movement: { fly: 30 } as never,
                        ammo: { a: 1 },
                    },
                },
            ],
            [foe()],
            DEFAULT_RULES
        );

        expect(patch.battleData).toEqual({ movement: { fly: 30 } });
    });

    it('all-public ability keeps id, condition and params; a secret effect drops them', () => {
        const mk = (effects: unknown[]) => {
            const p = withLeaks();

            p.battleData.resolvedAbilities = [
                {
                    key: 'k',
                    id: 'aura-1',
                    name: 'n',
                    condition: { type: 'always' },
                    params: { stat: 'ac' },
                    trigger: { event: 'passive' },
                    effects,
                    source: { type: 'unit', id: 'u', name: 'U' },
                },
            ] as unknown as BattleParticipant['battleData']['resolvedAbilities'];

            const [out] = redactParticipantsForViewer(
                player,
                [p],
                DEFAULT_RULES
            );

            return out.battleData.resolvedAbilities?.[0] as unknown as Record<
                string,
                unknown
            >;
        };

        const open = mk([{ type: 'stat', stat: 'ac', value: 1 }]);

        expect(open).toMatchObject({
            id: 'aura-1',
            condition: { type: 'always' },
            params: { stat: 'ac' },
        });

        const mixed = mk([
            { type: 'stat', stat: 'ac', value: 1 },
            { flag: 'resistance' },
        ]);

        expect(mixed.id).toBeUndefined();
        expect(mixed.condition).toBeUndefined();
        expect(mixed.params).toBeUndefined();
        expect(mixed.effects).toHaveLength(1);
    });

    it('патч: те саме обмеження ключів', () => {
        const [patch] = redactPatchesForViewer(
            player,
            [{ id: 'foe', battleData: { ...LEAKY, dying: true } as never }],
            [foe()],
            DEFAULT_RULES
        );

        expect(patch.battleData).toEqual({ dying: true });
    });

    it('союзник лишається цілим', () => {
        const ally = {
            ...withLeaks(),
            basicInfo: { ...foe().basicInfo, side: ParticipantSide.ALLY },
        };

        const all = [ally];

        expect(redactParticipantsForViewer(player, all, DEFAULT_RULES)).toBe(
            all
        );
    });
});

describe('granted attacks of an enemy', () => {
    it('hides bonus and dice of ActiveEffect.grantedAttacks', () => {
        const claw = {
            id: 'granted:c:0',
            name: 'Claw',
            attackBonus: 9,
            damageDice: '3d8',
            damageType: 'slashing',
        } as BattleParticipant['battleData']['attacks'][number];

        const raw = foe();

        const withGrant: BattleParticipant = {
            ...raw,
            battleData: {
                ...raw.battleData,
                attacks: [claw],
                activeEffects: [
                    {
                        id: 'fx',
                        name: 'fx',
                        type: 'buff',
                        duration: 2,
                        appliedAt: { round: 1, timestamp: new Date(0) },
                        effects: [],
                        grantedAttacks: [claw],
                    },
                ],
            },
        };

        const [p] = redactParticipantsForViewer(
            player,
            [withGrant],
            DEFAULT_RULES
        );

        const [fx] = p.battleData.activeEffects;

        expect(fx.grantedAttacks?.[0]).toMatchObject({
            attackBonus: 0,
            damageDice: '',
        });
        expect(JSON.stringify(p)).not.toContain('3d8');
    });
});

describe('weapon override of an enemy', () => {
    it('keeps only the scope and the magical flag', () => {
        const raw = foe();

        const withOverride: BattleParticipant = {
            ...raw,
            battleData: {
                ...raw.battleData,
                activeEffects: [
                    {
                        id: 'fx',
                        name: 'fx',
                        type: 'buff',
                        duration: 2,
                        appliedAt: { round: 1, timestamp: new Date(0) },
                        effects: [],
                        weaponOverride: {
                            appliesTo: 'melee',
                            die: '1d12',
                            attackBonus: 3,
                            damageBonus: 4,
                            ability: 'wisdom',
                            magical: true,
                        },
                    },
                ],
            },
        };

        const [p] = redactParticipantsForViewer(
            player,
            [withOverride],
            DEFAULT_RULES
        );

        expect(p.battleData.activeEffects[0].weaponOverride).toEqual({
            appliesTo: 'melee',
            magical: true,
        });
        expect(JSON.stringify(p)).not.toContain('1d12');
    });
});

describe('redactParticipantsForViewer: DCs of effects', () => {
    const effect = {
        id: 'e1',
        name: 'Held',
        type: 'condition' as const,
        duration: 3,
        appliedAt: { round: 1, timestamp: new Date(0) },
        effects: [],
        saveEnds: { ability: 'wisdom' as const, dc: 17 },
        cureSave: { ability: 'constitution' as const, dc: 15 },
        escapeDc: 14,
        dotDamage: {
            damagePerRound: 2,
            damageType: 'fire',
            studyDc: 13,
            endCheck: { skill: 'medicine', dc: 12 },
        },
        hitRider: {
            attackKind: 'any' as const,
            extraDice: '1d4',
            damageType: 'fire',
            chargesLeft: 1,
            casterId: 'foe',
            save: { ability: 'wisdom' as const, dc: 16, onFail: [] },
        },
        offMap: {
            mode: 'engulfed' as const,
            escape: { ability: 'strength' as const, dc: 18 },
            regurgitate: { damage: 20, dc: 19, feet: 5 },
        },
    };

    const holding = (): BattleParticipant => {
        const p = foe();

        return {
            ...p,
            battleData: { ...p.battleData, activeEffects: [effect] },
        };
    };

    it('an enemy effect reaches a player without any of its DCs', () => {
        const [out] = redactParticipantsForViewer(
            player,
            [holding()],
            DEFAULT_RULES
        );

        const sent = JSON.stringify(out.battleData.activeEffects);

        for (const dc of [12, 13, 14, 15, 16, 17, 18, 19])
            expect(sent).not.toMatch(new RegExp(`Dc":${dc}|"dc":${dc}`));

        expect(out.battleData.activeEffects[0]).toMatchObject({
            saveEnds: { ability: 'wisdom' },
            cureSave: { ability: 'constitution' },
            offMap: { mode: 'engulfed' },
        });
    });

    const ownHero = (): BattleParticipant => {
        const p = holding();

        return {
            ...p,
            basicInfo: {
                ...p.basicInfo,
                side: ParticipantSide.ALLY,
                controlledBy: 'u1',
            },
        };
    };

    it('nor on the player own hero, told whole otherwise', () => {
        const hero = ownHero();

        const [out] = redactParticipantsForViewer(
            player,
            [hero],
            DEFAULT_RULES
        );

        const sent = JSON.stringify(out.battleData.activeEffects);

        for (const dc of [12, 13, 14, 15, 16, 17, 18, 19])
            expect(sent).not.toMatch(new RegExp(`Dc":${dc}|"dc":${dc}`));

        expect(out.combatStats).toBe(hero.combatStats);
        expect(out.abilities).toBe(hero.abilities);
    });

    it('nor in a patch of an ally', () => {
        const hero = ownHero();

        const [out] = redactPatchesForViewer(
            player,
            [
                {
                    id: hero.basicInfo.id,
                    battleData: { activeEffects: [effect] },
                },
            ],
            [hero],
            DEFAULT_RULES
        );

        expect(JSON.stringify(out)).not.toContain('"dc":17');
    });

    it('an ally without effect DCs is passed through untouched', () => {
        const list = [
            {
                ...ownHero(),
                battleData: { ...ownHero().battleData, activeEffects: [] },
            },
        ];

        expect(redactParticipantsForViewer(player, list, DEFAULT_RULES)).toBe(
            list
        );
    });
});

describe('the actions of another side', () => {
    const actionBudget = {
        spent: { main: 2 },
        extra: { main: 1 },
        uses: { move: 1, 'action:hide': 1, spell: 1, ability: 2 },
    };

    const budgeted = (p: BattleParticipant): BattleParticipant => ({
        ...p,
        battleData: { ...p.battleData, actionBudget },
    });

    const shown = {
        spent: { main: 2 },
        extra: { main: 1 },
        uses: { move: 1 },
    };

    const patchOf = (p: BattleParticipant) => ({
        id: p.basicInfo.id,
        battleData: { actionBudget: p.battleData.actionBudget },
    });

    it('tells only the counts and the bought moves', () => {
        const raw = budgeted(foe());

        const [p] = redactParticipantsForViewer(player, [raw], DEFAULT_RULES);

        expect(p.battleData.actionBudget).toEqual(shown);

        const [patch] = redactPatchesForViewer(
            player,
            [patchOf(raw)],
            [raw],
            DEFAULT_RULES
        );

        expect(patch.battleData?.actionBudget).toEqual(shown);
    });

    it('tells the owner and the DM everything', () => {
        const raw = budgeted({
            ...foe(),
            basicInfo: { ...foe().basicInfo, controlledBy: 'u1' },
        });

        for (const viewer of [player, { ...player, isDM: true }]) {
            const [p] = redactParticipantsForViewer(
                viewer,
                [raw],
                DEFAULT_RULES
            );

            const [patch] = redactPatchesForViewer(
                viewer,
                [patchOf(raw)],
                [raw],
                DEFAULT_RULES
            );

            expect(p.battleData.actionBudget).toEqual(actionBudget);
            expect(patch.battleData?.actionBudget).toEqual(actionBudget);
        }
    });
});
