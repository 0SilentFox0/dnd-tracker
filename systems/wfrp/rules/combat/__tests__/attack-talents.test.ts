import { describe, expect, it } from 'vitest';

import { withWfrpState } from '../../state';
import { collectAttackMods } from '../attack-mods';
import { applyAttackFloors } from '../attack-mods/floors';
import {
    attackWith,
    canonRules,
    ctxOf,
    unit,
} from '../resolve-attack/__tests__/fixtures';
import { buildAttackSetup } from '../resolve-attack/setup';

import '@/lib/server/systems/registry';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { talentDamage } from '@/systems/wfrp/rules/combat/damage/bonus';
import { mitigateWfrpDamage } from '@/systems/wfrp/rules/combat/damage/mitigate';
import { ignoresDangerous, tuneWfrpReload } from '@/systems/wfrp/rules/combat/weapons/flaws';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { freeRerollOf } from '@/systems/wfrp/rules/percentile/fortune/free-reroll';
import { PARTICIPANT_SLOT } from '@/systems/wfrp/rules/slots';
import { must, trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';

const withTraits = (
    p: BattleParticipant,
    ...effects: unknown[]
): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        resolvedAbilities: effects.map((e, i) =>
            trait([e], { id: `a${i}`, key: `a${i}` })
        ),
    },
});

const floor = (
    attack: 'melee' | 'ranged',
    keys: string[],
    value: number,
    when?: string
) => ({
    kind: 'wfrpAttackModFloor',
    attack,
    keys,
    floor: value,
    ...(when && { when }),
});

const bonus = (attack: string, value: number, extra: object = {}) => ({
    kind: 'wfrpDamageBonus',
    attack,
    value,
    ...extra,
});

const modsCtx = (attacker: BattleParticipant, kind: 'melee' | 'ranged') => ({
    ctx: ctxOf({ attacker }),
    edition: editionOf(canonRules),
    kind,
});

const sl = (mods: { key: string; sl: number }[], key: string) =>
    mods.find((m) => m.key === key)?.sl;

describe('wfrpAttackModFloor', () => {
    const penalties = [
        { key: 'range.long', sl: -1 },
        { key: 'range.extreme', sl: -2 },
        { key: 'cover', sl: -1 },
    ];

    it('long-shot: Long -1 -> 0, Extreme -2 -> -1; without the talent unchanged', () => {
        const a = withTraits(
            unit('a'),
            floor('ranged', ['range.long'], 0),
            floor('ranged', ['range.extreme'], -1)
        );

        const out = applyAttackFloors(penalties, modsCtx(a, 'ranged'));

        expect(sl(out, 'range.long')).toBe(0);
        expect(sl(out, 'range.extreme')).toBe(-1);
        expect(sl(out, 'cover')).toBe(-1);
        expect(applyAttackFloors(penalties, modsCtx(unit('a'), 'ranged'))).toBe(
            penalties
        );
    });

    it('crack-marksman: cover and prone -> 0; the melee kind is untouched', () => {
        const a = withTraits(unit('a'), floor('ranged', ['cover', 'prone'], 0));

        const mods = [
            { key: 'cover', sl: -1 },
            { key: 'prone', sl: -1 },
        ];

        expect(
            applyAttackFloors(mods, modsCtx(a, 'ranged')).map((m) => m.sl)
        ).toEqual([0, 0]);
        expect(applyAttackFloors(mods, modsCtx(a, 'melee'))).toBe(mods);
    });

    it('measured-blow: Called Shot -2 -> -1, with Momentum -> 0', () => {
        const a = withTraits(
            unit('a'),
            floor('melee', ['calledShot'], -1),
            floor('melee', ['calledShot'], 0, 'advantage')
        );

        const mods = [{ key: 'calledShot', sl: -2 }];

        expect(
            sl(applyAttackFloors(mods, modsCtx(a, 'melee')), 'calledShot')
        ).toBe(-1);

        const held = withWfrpState(a, { momentum: true });

        expect(
            sl(applyAttackFloors(mods, modsCtx(held, 'melee')), 'calledShot')
        ).toBe(0);
    });

    it('pinpoint-shot: aiming at the target removes the called-shot penalty', () => {
        const a = withTraits(
            unit('a'),
            floor('ranged', ['calledShot'], -1),
            floor('ranged', ['calledShot'], 0, 'aimed')
        );

        const mods = [{ key: 'calledShot', sl: -2 }];

        expect(
            sl(applyAttackFloors(mods, modsCtx(a, 'ranged')), 'calledShot')
        ).toBe(-1);

        const aiming = withWfrpState(a, { aim: { targetId: 't' } });

        expect(
            sl(applyAttackFloors(mods, modsCtx(aiming, 'ranged')), 'calledShot')
        ).toBe(0);
    });

    it('tight-quarters-fighter: enclosed penalty is gone through collectAttackMods', () => {
        const input = { enclosed: true };

        const plain = collectAttackMods({
            ...modsCtx(unit('a'), 'melee'),
            input,
        });

        expect(plain.mods.some((m) => m.key === 'enclosed')).toBe(true);

        const a = withTraits(unit('a'), floor('melee', ['enclosed'], 0));

        expect(
            collectAttackMods({ ...modsCtx(a, 'melee'), input }).mods.some(
                (m) => m.key === 'enclosed'
            )
        ).toBe(false);
    });
});

describe('wfrpWeaponFlaw', () => {
    const powder = attackWith(AttackType.RANGED, {
        qualities: [{ key: 'blackpowder' }],
        flaws: [{ key: 'dangerous' }],
        group: 'blackpowder',
    } as never);

    const bow = attackWith(AttackType.RANGED, {
        qualities: [],
        flaws: [{ key: 'dangerous' }],
        group: 'bow',
    } as never);

    const flaw = {
        kind: 'wfrpWeaponFlaw',
        flaw: 'dangerous',
        ignore: true,
        groups: ['blackpowder', 'engineering'],
    };

    it('powder-hand: Dangerous is ignored for Blackpowder but not for a Bow', () => {
        const a = withTraits(unit('a'), flaw);

        expect(ignoresDangerous(a, powder)).toBe(true);
        expect(ignoresDangerous(a, bow)).toBe(false);
        expect(ignoresDangerous(unit('a'), powder)).toBe(false);
    });

    it('powder-hand: a failed roll with a 9 is no fumble for the talent bearer', () => {
        const dangerous = (p: BattleParticipant) =>
            buildAttackSetup(ctxOf({ attacker: p, attack: powder })).dangerous(
                19,
                false
            );

        expect(dangerous(unit('a'))).toBe(true);
        expect(dangerous(withTraits(unit('a'), flaw))).toBe(false);
    });

    it('swift-reload: Reload 2 -> 1, Reload 1 -> none', () => {
        const swift = [
            trait([{ kind: 'wfrpWeaponFlaw', flaw: 'reload', by: -1 }]),
        ];

        const gun = (reload: number) => ({
            ...powder,
            ammo: { capacity: 1, reload },
        });

        expect(tuneWfrpReload([gun(2)], swift)[0].ammo).toEqual({
            capacity: 1,
            reload: 1,
        });
        expect(tuneWfrpReload([gun(1)], swift)[0].ammo).toEqual({
            capacity: 1,
        });
        expect(tuneWfrpReload([gun(2)], [])[0].ammo?.reload).toBe(2);
    });
});

describe('wfrpDamageBonus', () => {
    const melee = attackWith(AttackType.MELEE);

    const ranged = attackWith(AttackType.RANGED);

    it('heavy-hitter: melee +1, with Momentum +2 (one talent, best bonus), ranged +0', () => {
        const a: BattleParticipant = {
            ...unit('a'),
            battleData: {
                ...unit('a').battleData,
                resolvedAbilities: [
                    trait([
                        bonus('melee', 1),
                        bonus('melee', 2, { when: 'advantage' }),
                    ]),
                ],
            },
        };

        expect(talentDamage(a, melee).value).toBe(1);
        expect(
            talentDamage(withWfrpState(a, { momentum: true }), melee).value
        ).toBe(2);
        expect(talentDamage(a, ranged).value).toBe(0);
    });

    it('reckless-rush: +2 only on a Charge', () => {
        const a = withTraits(unit('a'), bonus('melee', 2, { when: 'charge' }));

        expect(talentDamage(a, melee).value).toBe(0);
        expect(
            talentDamage(withWfrpState(a, { moveMode: 'charge' }), melee).value
        ).toBe(2);
    });

    it('telling-shot: ranged +1 and the armour flaws are ignored', () => {
        const a = withTraits(
            unit('a'),
            bonus('ranged', 1, { ignoreFlaws: ['partial', 'weakpoints'] })
        );

        expect(talentDamage(a, ranged)).toEqual({
            value: 1,
            ignorePartial: true,
            ignoreWeakpoints: true,
        });
    });
});

describe('mitigate with talent damage', () => {
    const armoured = (): BattleParticipant => {
        const t = unit('t', ParticipantSide.ENEMY, 1);

        const slot = must(PARTICIPANT_SLOT.read(t.abilities.system));

        return {
            ...t,
            abilities: {
                ...t.abilities,
                system: PARTICIPANT_SLOT.write({
                    characteristics: slot.characteristics,
                    stats: {
                        ...slot.stats,
                        ap: { head: 0, arm: 0, body: 4, leg: 0 },
                        marks: { partial: { head: 0, arm: 0, body: 4, leg: 0 } },
                    },
                }),
            },
        };
    };

    const run = (attacker: BattleParticipant, roll: number) =>
        mitigateWfrpDamage({
            attacker,
            target: armoured(),
            weapon: 4,
            amount: 5,
            margin: 1,
            location: 'body',
            crit: false,
            attackRoll: roll,
            rng: () => 0.5,
            rules: canonRules,
            attack: attackWith(AttackType.RANGED, {
                qualities: [{ key: 'impale' }],
                flaws: [],
            } as never),
        });

    it('adds a damageBonus step and ignores Partial armour on any roll', () => {
        const plain = run(unit('a'), 11);

        const a = withTraits(
            unit('a'),
            bonus('ranged', 1, { ignoreFlaws: ['partial'] })
        );

        const talent = run(a, 11);

        expect(plain.amount).toBeLessThan(talent.amount);
        expect(talent.steps.some((s) => s.key === 'damageBonus')).toBe(true);
        expect(plain.steps.some((s) => s.key === 'damageBonus')).toBe(false);
    });
});

describe('vital-strike (wfrpReroll critInflicted)', () => {
    const reroll = {
        kind: 'wfrpReroll',
        on: 'critInflicted',
        mode: 'keepBetter',
    };

    it('a passive bearer rolls the crit table with keepBetter', () => {
        expect(
            freeRerollOf(withTraits(unit('a'), reroll), 'critInflicted')
        ).toBe(true);
        expect(freeRerollOf(unit('a'), 'critInflicted')).toBe(false);
    });

    it('the crit table is rolled more than once', () => {
        const run = (attacker: BattleParticipant, rng: () => number) =>
            mitigateWfrpDamage({
                attacker,
                target: unit('t', ParticipantSide.ENEMY, 1),
                weapon: 4,
                amount: 5,
                margin: 1,
                location: 'body',
                crit: true,
                attackRoll: 11,
                rng,
                rules: canonRules,
                attack: attackWith(AttackType.MELEE),
            });

        const draws: number[] = [];

        const counting = () => {
            draws.push(1);

            return 0.5;
        };

        run(unit('a'), counting);

        const single = draws.length;

        draws.length = 0;

        run(withTraits(unit('a'), reroll), counting);

        expect(draws.length).toBeGreaterThan(single);
    });
});
