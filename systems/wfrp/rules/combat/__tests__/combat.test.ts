import { describe, expect, it } from 'vitest';

import { applyWfrpConditionTo } from '../../conditions/apply';
import type { WfrpConditionKey } from '../../conditions/catalog';
import { conditionLevel } from '../../conditions/levels';
import { reverseRoll } from '../../percentile';
import { SCENE_SLOT } from '../../slots';
import { LOCATIONS } from '../constants';
import { resolveOpposed } from '../opposed';
import { wfrpAbilitiesOf } from '../participant';
import { resolveWfrpAttack } from '../resolve-attack';

import {
    AttackType,
    CombatStatus,
    ParticipantSide,
} from '@/lib/constants/battle';
import { dynamicTextRef, textRef } from '@/lib/i18n/translate/text-ref';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { mulberry32 } from '@/lib/utils/common/rng';
import { slotStats } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { attackOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { applyWfrpCrit } from '@/systems/wfrp/rules/combat/crit/effect';
import {
    type CritResult,
    rollCrit,
} from '@/systems/wfrp/rules/combat/crit/table';
import { computeWfrpDamage } from '@/systems/wfrp/rules/combat/damage/damage';
import { hitLocation } from '@/systems/wfrp/rules/combat/damage/location';
import { mitigateWfrpDamage } from '@/systems/wfrp/rules/combat/damage/mitigate';
import { FORTUNE_INPUT } from '@/systems/wfrp/rules/percentile/fortune/fortune';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const rng = mulberry32(1);

const opposed = (
    attacker: number,
    defender: number,
    extra: Partial<Parameters<typeof resolveOpposed>[0]> = {}
) =>
    resolveOpposed({
        attackerTarget: 50,
        defenderTargets: [{ kind: 'parry', target: 40 }],
        rng,
        presetRolls: { attacker, defender },
        ...extra,
    });

describe('resolveOpposed', () => {
    it.each([
        ['auto success hits even vs strong defender', 5, 10, true],
        ['auto failure 96 misses', 96, 99, false],
        ['both fail is a miss', 70, 80, false],
        ['higher SL wins', 20, 35, true],
        ['defender higher SL wins', 45, 10, false],
        ['tie goes to attacker', 35, 25, true],
        ['fumble double misses', 55, 90, false],
        ['critical double on success hits', 22, 70, true],
    ])('%s', (_n, a, d, hit) => {
        const r = opposed(a, d);

        expect(r.isHit).toBe(hit);
        expect(r.attackerWon).toBe(hit);
    });

    it('computes net SL', () => {
        expect(opposed(10, 35).netSl).toBe(3);
        expect(opposed(10, 25).netSl).toBe(2);
    });

    it('picks the best defender target', () => {
        const r = resolveOpposed({
            attackerTarget: 50,
            defenderTargets: [
                { kind: 'parry', target: 30 },
                { kind: 'shield', target: 60 },
                { kind: 'dodge', target: 45 },
            ],
            rng,
            presetRolls: { attacker: 30, defender: 30 },
        });

        expect(r.defender.kind).toBe('shield');
        expect(r.defender.target).toBe(60);
    });

    it('applies attacker SL modifier', () => {
        expect(opposed(30, 80, { attackerSlMod: 2 }).attacker.sl).toBe(4);
    });

    it('works without defender targets', () => {
        expect(opposed(30, 80, { defenderTargets: [] }).isHit).toBe(true);
    });

    it('rolls with rng when no preset', () => {
        const r = resolveOpposed({
            attackerTarget: 50,
            defenderTargets: [{ kind: 'dodge', target: 30 }],
            rng: mulberry32(7),
        });

        expect(r.attacker.rawRoll).toBeGreaterThanOrEqual(1);
    });
});

describe('hitLocation', () => {
    it.each([
        [1, 'head'],
        [9, 'head'],
        [10, 'arm'],
        [24, 'arm'],
        [25, 'arm'],
        [44, 'arm'],
        [45, 'body'],
        [79, 'body'],
        [80, 'leg'],
        [89, 'leg'],
        [90, 'leg'],
        [100, 'leg'],
    ])('reversed %i is %s', (reversed, loc) => {
        expect(hitLocation(reverseRoll(reversed))).toBe(loc);
    });

    it('reverses the raw roll', () => {
        expect(hitLocation(90)).toBe('head');
        expect(hitLocation(1)).toBe('arm');
    });
});

describe('computeWfrpDamage', () => {
    it('sums and subtracts', () => {
        const r = computeWfrpDamage({
            weapon: 4,
            sb: 3,
            netSl: 2,
            tb: 3,
            ap: 1,
        });

        expect(r.total).toBe(5);
        expect(r.steps).toEqual([
            { key: 'weapon', value: 4 },
            { key: 'sb', value: 3 },
            { key: 'netSl', value: 2 },
            { key: 'tb', value: -3 },
            { key: 'ap', value: -1 },
        ]);
    });

    it('has minimum damage 1', () => {
        expect(
            computeWfrpDamage({ weapon: 1, sb: 0, netSl: 0, tb: 5, ap: 5 })
                .total
        ).toBe(1);
    });
});

describe('wfrpAbilitiesOf gear', () => {
    it('takes AP and the flexible flag from gear', () => {
        const gear = {
            ap: { head: 1, arm: 2, body: 3, leg: 0 },
            flexible: true,
        };

        expect(
            slotStats(wfrpAbilitiesOf(DEFAULT_CHARACTERISTICS, gear).system)
        ).toMatchObject({ ap: gear.ap, flexible: true });
        expect(
            slotStats(
                wfrpAbilitiesOf(DEFAULT_CHARACTERISTICS, {
                    ap: gear.ap,
                    flexible: false,
                }).system
            )
        ).not.toHaveProperty('flexible');
        expect(
            slotStats(wfrpAbilitiesOf(DEFAULT_CHARACTERISTICS).system)?.ap
        ).toEqual({ head: 0, arm: 0, body: 0, leg: 0 });
    });
});

describe('mitigateWfrpDamage', () => {
    const ctx = (amount: number) => {
        const attacker = makeParticipant({ id: 'a', hp: 10, maxHp: 10 });

        const target = makeParticipant({ id: 't', hp: 10, maxHp: 10 });

        return {
            attacker,
            target,
            weapon: 4,
            amount,
            margin: 2,
            location: 'body' as const,
            crit: false,
            rng,
            rules: WFRP_RULES,
            attack: {
                id: 'w',
                name: 'w',
                type: AttackType.MELEE,
                attackBonus: 0,
                damageDice: '',
                damageType: 'physical',
            } as BattleAttack,
        };
    };

    it('every step carries a label and side, plus totalLabel', () => {
        const r = mitigateWfrpDamage({
            ...ctx(5),
            target: {
                ...ctx(5).target,
                abilities: {
                    ...ctx(5).target.abilities,
                    ...wfrpAbilitiesOf(DEFAULT_CHARACTERISTICS, {
                        ap: { head: 0, arm: 0, body: 2, leg: 0 },
                    }),
                },
            },
        });

        expect(r.totalLabel).toEqual(textRef('battleWfrp.damage.total'));
        expect(r.steps.length).toBeGreaterThan(0);

        for (const s of r.steps) {
            expect(s.label).toEqual(
                dynamicTextRef(`battleWfrp.damage.steps.${s.key}`)
            );
            expect(s.side).toBe(
                s.key === 'tb' || s.key === 'ap' ? 'target' : 'attacker'
            );
        }
    });

    it('totalLabel is set for amount <= 0', () => {
        expect(mitigateWfrpDamage(ctx(0))).toMatchObject({
            amount: 0,
            steps: [],
            totalLabel: textRef('battleWfrp.damage.total'),
        });
    });
});

describe('rollCrit', () => {
    it('every row of every table is reachable', () => {
        for (const loc of LOCATIONS) {
            const ids = new Set<string>();

            for (let roll = 1; roll <= 100; roll++)
                ids.add(rollCrit(loc, WFRP_RULES, rng, { preset: roll }).id);

            expect([...ids].sort()).toEqual(
                [1, 2, 3, 4, 5].map((i) => `${loc}.${i}`)
            );
        }
    });

    it('returns text key, bonus and marker', () => {
        expect(rollCrit('head', WFRP_RULES, rng, { preset: 100 })).toEqual({
            id: 'head.5',
            text: dynamicTextRef('battleWfrp.crit.head.5'),
            bonusDamage: 5,
            conditions: [{ key: 'unconscious', levels: 1 }],
            markers: [],
            death: false,
        });
        expect(rollCrit('leg', WFRP_RULES, rng, { preset: 1 })).toEqual({
            id: 'leg.1',
            text: dynamicTextRef('battleWfrp.crit.leg.1'),
            bonusDamage: 1,
            conditions: [],
            markers: [],
            death: false,
        });
    });

    it('rolls from rng without preset', () => {
        expect(rollCrit('body', WFRP_RULES, mulberry32(3)).id).toMatch(
            /^body\.[1-5]$/
        );
    });
});

describe('resolveWfrpAttack conditions', () => {
    const sword: BattleAttack = {
        id: 'sw',
        name: 'Sword',
        type: AttackType.MELEE,
        attackBonus: 0,
        damageDice: '1d6',
        damageType: 'slashing',
    };

    const bow: BattleAttack = { ...sword, id: 'bw', type: AttackType.RANGED };

    const fighter = (id: string): BattleParticipant => {
        const p = makeParticipant({ id, hp: 20, maxHp: 20 });

        const characteristics = {
            ...DEFAULT_CHARACTERISTICS,
            base: { ...DEFAULT_CHARACTERISTICS.base, ws: 40, bs: 40, ag: 40 },
        };

        return {
            ...p,
            abilities: {
                ...p.abilities,
                ...wfrpAbilitiesOf(characteristics, {
                    ap: { head: 0, arm: 0, body: 0, leg: 0 },
                }),
            },
        };
    };

    const cond = (
        p: BattleParticipant,
        key: WfrpConditionKey,
        levels?: number
    ) =>
        applyWfrpConditionTo(p, {
            key,
            levels,
            round: 1,
            sourceName: textRef('battleWfrp.log.removed', {
                target: 'x',
                condition: 'y',
            }),
        }).participant;

    const run = (
        attacker: BattleParticipant,
        target: BattleParticipant,
        attack: BattleAttack
    ) =>
        resolveWfrpAttack({
            attacker,
            target,
            attack,
            participants: [attacker, target],
            rules: WFRP_RULES,
            rng: () => 0.5,
            manualRoll: 30,
            sceneState: undefined,
        });

    it('attacker condition lowers the attack target', () => {
        expect(
            attackOf(
                run(cond(fighter('a'), 'stunned', 1), fighter('t'), sword)
                    .attackRoll
            )?.target
        ).toBe(30);
    });

    it('prone target is easier to hit with ranged only if it has the bonus', () => {
        expect(
            attackOf(
                run(fighter('a'), cond(fighter('t'), 'prone'), bow).attackRoll
            )?.target
        ).toBe(40);
        expect(
            attackOf(
                run(fighter('a'), cond(fighter('t'), 'prone'), sword).attackRoll
            )?.target
        ).toBe(60);
    });

    it('defender condition lowers the defense target', () => {
        expect(
            attackOf(
                run(fighter('a'), cond(fighter('t'), 'fatigued', 2), sword)
                    .attackRoll
            )?.defender?.target
        ).toBe(20);
    });

    describe('crits', () => {
        const crit = (id: string, key: string): CritResult => ({
            id,
            text: dynamicTextRef(`battleWfrp.crit.${id}`),
            bonusDamage: 2,
            conditions:
                key === 'disarmed'
                    ? []
                    : [{ key: key as WfrpConditionKey, levels: 1 }],
            markers: key === 'disarmed' ? ['disarmed'] : [],
            death: false,
        });

        const crits = (p: BattleParticipant) =>
            p.battleData.activeEffects.filter((e) =>
                e.name.startsWith('crit.wfrp.')
            );

        it('condition markers apply a condition, no inert mark', () => {
            const r = applyWfrpCrit(
                fighter('t'),
                crit('head.2', 'bleeding'),
                1,
                undefined,
                undefined
            ).participant;

            expect(conditionLevel(r, 'bleeding')).toBe(1);
            expect(crits(r)).toHaveLength(0);
            expect(
                applyWfrpCrit(
                    fighter('t'),
                    crit('leg.3', 'prone'),
                    1,
                    undefined,
                    undefined
                ).participant
            ).toSatisfy(
                (p: BattleParticipant) => conditionLevel(p, 'prone') === 1
            );
        });

        it('unconscious marker sets the status', () => {
            expect(
                applyWfrpCrit(
                    fighter('t'),
                    crit('head.5', 'unconscious'),
                    1,
                    undefined,
                    undefined
                ).participant.combatStats.status
            ).toBe(CombatStatus.UNCONSCIOUS);
        });

        it('unconscious marker on an already unconscious target adds no second log line', () => {
            const down = applyWfrpCrit(
                fighter('t'),
                crit('head.5', 'unconscious'),
                1,
                undefined,
                undefined
            ).participant;

            const again = applyWfrpCrit(
                down,
                crit('head.5', 'unconscious'),
                2,
                undefined,
                undefined
            );

            expect(again.participant.combatStats.status).toBe(
                CombatStatus.UNCONSCIOUS
            );
            expect(conditionLevel(again.participant, 'unconscious')).toBe(1);
        });

        it('disarmed stays an inert mark', () => {
            const r = applyWfrpCrit(
                fighter('t'),
                crit('arm.3', 'disarmed'),
                1,
                undefined,
                undefined
            ).participant;

            expect(crits(r).map((e) => e.name)).toEqual([
                'crit.wfrp.arm.3.disarmed',
            ]);
        });
    });
});

describe('resolveWfrpAttack fortune', () => {
    const sword: BattleAttack = {
        id: 'sw',
        name: 'Sword',
        type: AttackType.MELEE,
        attackBonus: 0,
        damageDice: '1d6',
        damageType: 'slashing',
    };

    const bow: BattleAttack = { ...sword, id: 'bw', type: AttackType.RANGED };

    const fighter = (id: string): BattleParticipant => {
        const p = makeParticipant({ id, hp: 20, maxHp: 20 });

        const characteristics = {
            ...DEFAULT_CHARACTERISTICS,
            base: { ...DEFAULT_CHARACTERISTICS.base, ws: 40, bs: 40, ag: 40 },
        };

        return {
            ...p,
            abilities: {
                ...p.abilities,
                ...wfrpAbilitiesOf(characteristics, {
                    ap: { head: 0, arm: 0, body: 0, leg: 0 },
                }),
            },
        };
    };

    const run = (
        attack: BattleAttack,
        extra: Partial<Parameters<typeof resolveWfrpAttack>[0]>
    ) => {
        const attacker = fighter('a');

        const target = fighter('t');

        return resolveWfrpAttack({
            attacker,
            target,
            attack,
            participants: [attacker, target],
            rules: WFRP_RULES,
            rng: () => 0.5,
            sceneState: undefined,
            ...extra,
        });
    };

    it('melee reroll after a miss rerolls the attacker against the same defender roll', () => {
        const r = run(sword, {
            manualRoll: 90,
            system: FORTUNE_INPUT.write({ kind: 'reroll', manualReroll: 20 }),
        });

        expect(r.isHit).toBe(true);
        expect(r.attackerUpdate?.(fighter('a')).battleData.system).toEqual({
            key: 'wfrp',
            data: { fortune: 0 },
        });
        expect(JSON.stringify(r.lines)).toContain(
            'battleWfrp.log.fortuneReroll'
        );
        expect(attackOf(r.attackRoll)?.defender?.roll).toBe(51);
        expect(attackOf(r.attackRoll)?.fortune).toEqual({
            kind: 'reroll',
            firstRoll: 90,
            spent: 1,
        });
    });

    it('melee reroll is not spent when the first roll hits', () => {
        const r = run(sword, {
            manualRoll: 20,
            system: FORTUNE_INPUT.write({ kind: 'reroll', manualReroll: 10 }),
        });

        expect(r.attackerUpdate).toBeUndefined();
        expect(attackOf(r.attackRoll)?.fortune).toBeUndefined();
        expect(attackOf(r.attackRoll)?.roll).toBe(20);
    });

    it('ranged reroll after a miss', () => {
        const r = run(bow, {
            manualRoll: 90,
            system: FORTUNE_INPUT.write({ kind: 'reroll', manualReroll: 10 }),
        });

        expect(r.isHit).toBe(true);
        expect(r.attackerUpdate?.(fighter('a')).battleData.system).toEqual({
            key: 'wfrp',
            data: { fortune: 0 },
        });
    });

    it('ranged reroll without a manual roll uses rng', () => {
        const r = run(bow, {
            manualRoll: 90,
            rng: () => 0.05,
            system: FORTUNE_INPUT.write({ kind: 'reroll' }),
        });

        expect(r.isHit).toBe(true);
        expect(attackOf(r.attackRoll)?.roll).toBe(6);
    });

    it('sl adds one SL even on a miss', () => {
        const plain = run(sword, { manualRoll: 90 });

        const boosted = run(sword, {
            manualRoll: 90,
            system: FORTUNE_INPUT.write({ kind: 'sl' }),
        });

        expect(boosted.attackRoll.margin).toBe(
            (plain.attackRoll.margin ?? 0) + 1
        );
        expect(
            boosted.attackerUpdate?.(fighter('a')).battleData.system
        ).toEqual({
            key: 'wfrp',
            data: { fortune: 0 },
        });
        expect(attackOf(boosted.attackRoll)?.fortune).toEqual({
            kind: 'sl',
            spent: 1,
        });
    });
});

describe('resolveWfrpAttack attackBonus talent', () => {
    const sword: BattleAttack = {
        id: 'sw',
        name: 'Sword',
        type: AttackType.MELEE,
        attackBonus: 0,
        damageDice: '1d6',
        damageType: 'slashing',
    };

    const bow: BattleAttack = { ...sword, id: 'bw', type: AttackType.RANGED };

    const fighter = (
        id: string,
        flat = 0,
        attackKind?: 'melee' | 'ranged'
    ): BattleParticipant => {
        const abilities = flat
            ? [
                  resolved({
                      trigger: { event: 'passive' },
                      effects: [
                          {
                              kind: 'modifyStat',
                              stat: 'attackBonus',
                              flat,
                              ...(attackKind && { attackKind }),
                          },
                      ],
                  }),
              ]
            : [];

        const p = makeParticipant({ id, hp: 20, maxHp: 20, abilities });

        const characteristics = {
            ...DEFAULT_CHARACTERISTICS,
            base: { ...DEFAULT_CHARACTERISTICS.base, ws: 40, bs: 40, ag: 40 },
        };

        return {
            ...p,
            abilities: {
                ...p.abilities,
                ...wfrpAbilitiesOf(characteristics, {
                    ap: { head: 0, arm: 0, body: 0, leg: 0 },
                }),
            },
        };
    };

    const run = (attack: BattleAttack, attacker: BattleParticipant) => {
        const target = fighter('t');

        return resolveWfrpAttack({
            attacker,
            target,
            attack,
            participants: [attacker, target],
            rules: WFRP_RULES,
            rng: () => 0.5,
            sceneState: undefined,
            manualRoll: 30,
        });
    };

    it.each([
        ['melee', sword],
        ['ranged', bow],
    ] as const)(
        'adds SL on the %s test without moving the d100 target',
        (_, attack) => {
            const plain = run(attack, fighter('a'));

            const boosted = run(attack, fighter('a', 2));

            expect(boosted.attackRoll.margin).toBe(
                (plain.attackRoll.margin ?? 0) + 2
            );
            expect(attackOf(boosted.attackRoll)?.target).toBe(
                attackOf(plain.attackRoll)?.target
            );
            expect(attackOf(boosted.attackRoll)?.roll).toBe(
                attackOf(plain.attackRoll)?.roll
            );
        }
    );

    it('respects attackKind', () => {
        expect(run(sword, fighter('a', 2, 'ranged')).attackRoll.margin).toBe(
            run(sword, fighter('a')).attackRoll.margin
        );
        expect(run(bow, fighter('a', 2, 'ranged')).attackRoll.margin).toBe(
            (run(bow, fighter('a')).attackRoll.margin ?? 0) + 2
        );
    });
});

describe('resolveWfrpAttack as a strike back', () => {
    const sword: BattleAttack = {
        id: 'sw',
        name: 'Sword',
        type: AttackType.MELEE,
        attackBonus: 0,
        damageDice: '1d6',
        damageType: 'slashing',
    };

    const unit = (id: string, side: ParticipantSide): BattleParticipant => {
        const p = makeParticipant({ id, hp: 20, maxHp: 20, side });

        return {
            ...p,
            abilities: {
                ...p.abilities,
                ...wfrpAbilitiesOf(DEFAULT_CHARACTERISTICS, {
                    ap: { head: 0, arm: 0, body: 0, leg: 0 },
                }),
            },
        };
    };

    const strike = (
        attacker: BattleParticipant,
        target: BattleParticipant,
        held: ParticipantSide
    ) =>
        resolveWfrpAttack({
            attacker,
            target,
            attack: sword,
            participants: [attacker, target],
            rules: WFRP_RULES,
            rng: () => 0.5,
            sceneState: SCENE_SLOT.write({ [held]: true }),
            manualRoll: 30,
        });

    it('reads and settles Momentum for the side of whoever strikes, so the answer mirrors the first blow', () => {
        const a = unit('a', ParticipantSide.ALLY);

        const e = unit('e', ParticipantSide.ENEMY);

        const first = strike(a, e, ParticipantSide.ALLY);

        const back = strike(e, a, ParticipantSide.ENEMY);

        const mirror = (m: Partial<Record<ParticipantSide, true>>) =>
            Object.keys(m).map((k) =>
                k === ParticipantSide.ALLY
                    ? ParticipantSide.ENEMY
                    : ParticipantSide.ALLY
            );

        expect(Object.keys(SCENE_SLOT.read(back.scene) ?? {}).sort()).toEqual(
            mirror(SCENE_SLOT.read(first.scene) ?? {}).sort()
        );
    });
});
