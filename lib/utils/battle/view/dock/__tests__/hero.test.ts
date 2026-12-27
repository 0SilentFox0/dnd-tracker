import { describe, expect, it } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import type { FlagEffect } from '@/lib/utils/abilities/schema';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { getEffectiveArmorClass } from '@/lib/utils/battle/participant/helpers';
import {
    abilityCharges,
    abilityOptions,
    bonusTargetCandidates,
    bonusTargetSide,
    canCastBonusSpell,
    lastAction,
    slotLevels,
    spellTier,
    weaponPreview,
} from '@/lib/utils/battle/view';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleAction } from '@/types/battle/actions';

const ability = (over: Partial<ResolvedAbility>): ResolvedAbility =>
    ({
        key: 'k',
        name: 'Друге дихання',
        trigger: { event: 'bonusAction' },
        effects: [{ kind: 'heal', amount: '1d10' }],
        source: { type: 'skill', id: 's', name: 'S' },
        ...over,
    }) as ResolvedAbility;

describe('мій герой', () => {
    it('spellTier', () => {
        expect([0, 1, 2, 3, 4, 5].map(spellTier)).toEqual([
            'iron',
            'bronze',
            'silver',
            'gold',
            'mithril',
            'platinum',
        ]);
    });

    it("slotLevels — п'ять кіл, відсутні з max 0", () => {
        const p = createMockParticipant();

        const s = slotLevels({
            ...p,
            spellcasting: {
                ...p.spellcasting,
                spellSlots: {
                    '1': { max: 4, current: 3 },
                    '3': { max: 2, current: 2 },
                },
            },
        });

        expect(s).toEqual([
            { level: 1, max: 4, current: 3 },
            { level: 2, max: 0, current: 0 },
            { level: 3, max: 2, current: 2 },
            { level: 4, max: 0, current: 0 },
            { level: 5, max: 0, current: 0 },
        ]);
    });

    it('abilityCharges — лише обмежені бонусні дії, з урахуванням використань', () => {
        const p = createMockParticipant();

        const limited = ability({ key: 'sw', limits: { perBattle: 1 } });

        const charges = abilityCharges(
            {
                ...p,
                battleData: {
                    ...p.battleData,
                    resolvedAbilities: [limited, ability({ key: 'free' })],
                    abilityUsage: { sw: { battle: 1, round: 1, turn: 1 } },
                },
            },
            1
        );

        expect(charges).toEqual([
            {
                key: 'sw',
                name: 'Друге дихання',
                icon: undefined,
                left: 0,
                limit: 1,
                per: 'battle',
                cooldownLeft: 0,
            },
        ]);
    });

    it('abilityCharges and abilityOptions include granted actives', () => {
        const p = createMockParticipant();

        const granted = ability({
            key: 'grant:x#0:g',
            limits: { perBattle: 1 },
        });

        const holder = {
            ...p,
            battleData: {
                ...p.battleData,
                resolvedAbilities: [],
                activeEffects: [
                    {
                        id: 'fx',
                        name: 'X',
                        duration: 3,
                        granted: { abilities: [granted], casterId: 'c' },
                    },
                ],
            },
        } as unknown as typeof p;

        expect(abilityCharges(holder, 1).map((c) => c.key)).toEqual([
            'grant:x#0:g',
        ]);
        expect(
            abilityOptions(holder, 'bonusAction', 1).map((o) => o.ability.key)
        ).toEqual(['grant:x#0:g']);
    });

    it('abilityCharges — перезарядка без лічильника', () => {
        const p = createMockParticipant();

        const cd = ability({ key: 'dv', limits: { cooldownRounds: 2 } });

        const used = {
            ...p,
            battleData: {
                ...p.battleData,
                resolvedAbilities: [cd],
                abilityUsage: {
                    dv: { battle: 1, round: 1, turn: 1, lastRound: 3 },
                },
            },
        };

        expect(abilityCharges(used, 4)[0]).toMatchObject({
            limit: null,
            left: 0,
            cooldownLeft: 2,
        });
        expect(abilityCharges(used, 6)[0]).toMatchObject({
            left: 1,
            cooldownLeft: 0,
        });
    });

    it('getEffectiveArmorClass враховує ауру союзника', () => {
        const base = createMockParticipant();

        const me = {
            ...base,
            basicInfo: { ...base.basicInfo, id: 'me' },
            combatStats: { ...base.combatStats, armorClass: 16 },
        };

        const paladin = {
            ...base,
            basicInfo: { ...base.basicInfo, id: 'pal' },
            battleData: {
                ...base.battleData,
                resolvedAbilities: [
                    ability({
                        key: 'aura',
                        trigger: { event: 'passive' },
                        effects: [
                            {
                                kind: 'modifyStat',
                                stat: 'armor',
                                flat: 4,
                                target: 'allAllies',
                            },
                        ] as ResolvedAbility['effects'],
                    }),
                ],
            },
        };

        expect(getEffectiveArmorClass(me, [me, paladin])).toBe(20);
    });

    it('bonusTargetSide', () => {
        expect(
            bonusTargetSide(
                ability({
                    effects: [
                        { kind: 'heal', amount: '1d8', target: 'eventTarget' },
                    ] as ResolvedAbility['effects'],
                })
            )
        ).toBe('ally');
        expect(
            bonusTargetSide(
                ability({
                    effects: [
                        {
                            kind: 'dealDamage',
                            amount: '2d6',
                            target: 'eventTarget',
                        },
                    ] as ResolvedAbility['effects'],
                })
            )
        ).toBe('enemy');
        expect(bonusTargetSide(ability({}))).toBeNull();
    });

    it('bonusTargetSide: прапорці, що шкодять цілі, — на ворога (Мисливець)', () => {
        const flag = (f: FlagEffect['flag']) =>
            ability({
                effects: [
                    {
                        kind: 'flag',
                        flag: f,
                        duration: { rounds: 1 },
                        target: 'eventTarget',
                    },
                ] as ResolvedAbility['effects'],
            });

        expect(bonusTargetSide(flag('advantageForAttackers'))).toBe('enemy');
        expect(bonusTargetSide(flag('disadvantage'))).toBe('enemy');
        expect(bonusTargetSide(flag('disadvantageForAttackers'))).toBe('ally');
    });

    it('lastAction пропускає end_turn', () => {
        const log = [
            { actionType: 'attack', actionIndex: 1 },
            { actionType: 'end_turn', actionIndex: 2 },
        ] as BattleAction[];

        expect(lastAction(log)?.actionIndex).toBe(1);
        expect(lastAction([])).toBeNull();
    });

    it('weaponPreview: бонус ближнього бою видно на мечі, але не на луку; оцінка з бонусом', () => {
        const base = createMockParticipant();

        const me = {
            ...base,
            basicInfo: { ...base.basicInfo, sourceType: 'unit' as const },
            battleData: {
                ...base.battleData,
                resolvedAbilities: [
                    ability({
                        key: 'ea',
                        name: 'Експертна атака',
                        trigger: { event: 'passive' },
                        effects: [
                            {
                                kind: 'damageBonus',
                                filter: { kind: 'melee' },
                                percent: 25,
                            },
                        ] as ResolvedAbility['effects'],
                    }),
                ],
            },
        };

        const sword = {
            name: 'Меч',
            type: AttackType.MELEE,
            attackBonus: 5,
            damageDice: '1d8',
            damageType: 'slashing',
        };

        const bow = { ...sword, name: 'Лук', type: AttackType.RANGED };

        const s = weaponPreview(me, sword, DEFAULT_RULES, [me]);

        expect(s.bonuses.map((b) => [b.label, b.percent])).toEqual([
            ['Експертна атака', 25],
        ]);
        expect(weaponPreview(me, bow, DEFAULT_RULES, [me]).bonuses).toEqual([]);
        expect(s.estimate).toBeGreaterThan(
            weaponPreview(
                {
                    ...me,
                    battleData: { ...me.battleData, resolvedAbilities: [] },
                },
                sword,
                DEFAULT_RULES,
                [me]
            ).estimate
        );
    });

    it('сторона з ParticipantSide лишається рядком', () => {
        expect(ParticipantSide.ALLY).toBe('ally');
        expect(AttackType.MELEE).toBeDefined();
    });
});

describe('canCastBonusSpell', () => {
    const healingWord = { id: 'word', level: 1, cost: 'bonusAction' };

    const hero = (current: number, hasUsedBonusAction = false) => {
        const p = createMockParticipant();

        return {
            ...p,
            actionFlags: { ...p.actionFlags, hasUsedBonusAction },
            spellcasting: {
                ...p.spellcasting,
                spellSlots: { '1': { max: 2, current } },
            },
        };
    };

    it('потрібні бонусна дія, заклинання за бонусну дію і слот його кола', () => {
        const can = (p: ReturnType<typeof hero>, spell = healingWord) =>
            canCastBonusSpell(p, [spell], DEFAULT_RULES);

        expect(can(hero(1))).toBe(true);
        expect(can(hero(0))).toBe(false);
        expect(can(hero(1, true))).toBe(false);
        expect(can(hero(1), { ...healingWord, cost: 'action' })).toBe(false);
    });

    it('a system without slots asks only for the bonus action', () => {
        const rules = { ...DEFAULT_RULES, system: { key: 'wfrp' } };

        expect(canCastBonusSpell(hero(0), [healingWord], rules)).toBe(true);
        expect(canCastBonusSpell(hero(0, true), [healingWord], rules)).toBe(
            false
        );
    });

    it('a spell given by an ability asks for no slot', () => {
        const p = hero(0);

        const grants = [{ spellId: 'word' }];

        expect(
            canCastBonusSpell(
                { ...p, spellcasting: { ...p.spellcasting, grants } },
                [healingWord],
                DEFAULT_RULES
            )
        ).toBe(true);
    });
});

describe('targetSide', () => {
    const damage = (targetSide?: 'enemy' | 'ally' | 'any' | 'allyOrSelf') =>
        ability({
            ...(targetSide && { targetSide }),
            effects: [
                {
                    kind: 'dealDamage',
                    amount: { percentOf: 'maxHp', value: 100 },
                    target: 'eventTarget',
                },
            ] as ResolvedAbility['effects'],
        });

    const me = createMockParticipant();

    const mate = createMockParticipant({
        basicInfo: { ...me.basicInfo, id: 'mate' },
    });

    const foe = createMockParticipant({
        basicInfo: { ...me.basicInfo, id: 'foe', side: ParticipantSide.ENEMY },
    });

    const ids = (a: ResolvedAbility) =>
        bonusTargetCandidates(a, [me, mate], [foe], me).map(
            (p) => p.basicInfo.id
        );

    it('overrides the hostile guess of a damaging effect', () => {
        expect(bonusTargetSide(damage())).toBe('enemy');
        expect(bonusTargetSide(damage('ally'))).toBe('ally');
        expect(bonusTargetSide(damage('any'))).toBe('any');
        expect(ids(damage())).toEqual(['foe']);
    });

    it('ally offers only other allies, any offers both sides and the hero too', () => {
        expect(ids(damage('ally'))).toEqual(['mate']);
        expect(ids(damage('any')).sort()).toEqual(
            [me.basicInfo.id, 'foe', 'mate'].sort()
        );
        expect(ids(damage('enemy'))).toEqual(['foe']);
    });

    it('allyOrSelf offers the hero and allies, never an enemy', () => {
        expect(bonusTargetSide(damage('allyOrSelf'))).toBe('allyOrSelf');
        expect(ids(damage('allyOrSelf')).sort()).toEqual(
            [me.basicInfo.id, 'mate'].sort()
        );
    });

    it('picker leaves out bloodless creatures when the condition says so', () => {
        const typed = (id: string, creatureType: string) =>
            createMockParticipant({
                basicInfo: { ...me.basicInfo, id },
                abilities: { ...me.abilities, creatureType },
            });

        const sacrifice = {
            ...damage('allyOrSelf'),
            condition: {
                type: 'not',
                condition: {
                    type: 'targetCreatureType',
                    types: ['undead', 'construct', 'elemental'],
                    who: 'eventTarget',
                },
            },
        } as ResolvedAbility;

        const allies = [
            me,
            typed('skeleton', 'undead'),
            typed('golem', 'construct'),
            typed('spirit', 'elemental'),
            typed('knight', 'humanoid'),
        ];

        expect(
            bonusTargetCandidates(sacrifice, allies, [foe], me)
                .map((p) => p.basicInfo.id)
                .sort()
        ).toEqual([me.basicInfo.id, 'knight'].sort());
    });

    it('has no effect on an ability that aims at nobody', () => {
        expect(
            bonusTargetSide(
                ability({
                    targetSide: 'ally',
                    effects: [
                        { kind: 'heal', amount: '1d4' },
                    ] as ResolvedAbility['effects'],
                })
            )
        ).toBeNull();
    });

    it('abilityOptions hides an ability whose self-HP gate fails', () => {
        const gated = ability({
            key: 'gated',
            condition: { type: 'hpAbove', who: 'self', percent: 50 },
        });

        const withHp = (currentHp: number) => ({
            ...me,
            combatStats: { ...me.combatStats, currentHp, maxHp: 20 },
            battleData: { ...me.battleData, resolvedAbilities: [gated] },
        });

        expect(
            abilityOptions(withHp(9), 'bonusAction', 1).map((o) => o.ability.key)
        ).toEqual([]);
        expect(
            abilityOptions(withHp(10), 'bonusAction', 1).map(
                (o) => o.ability.key
            )
        ).toEqual(['gated']);
    });
});
