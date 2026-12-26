import { describe, expect, it } from 'vitest';

import { trapBladeResult } from '../combat/trap-blade';
import { resolveWfrpAttack } from '../combat/resolve-attack';
import {
    attackWith,
    canonRules,
    ctxOf,
    unit,
} from '../combat/resolve-attack/__tests__/fixtures';
import { talentStatsOf } from '../characteristics/talent-stats';
import { resolvePercentileTest } from '../percentile';
import { selfTest } from '../percentile/psych-test';
import { combatTestEdge } from '../percentile/test-bonus';

import '@/lib/server/systems/registry';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { withWfrpState } from '@/systems/wfrp/rules/state';
import { FORTUNE_INPUT } from '@/systems/wfrp/rules/percentile/fortune';
import { ACTION_SLOT } from '@/systems/wfrp/rules/slots';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';

const edition = editionOf(canonRules);

const mod = (test: string, extra: object): BattleParticipant['battleData'] =>
    ({
        resolvedAbilities: [
            trait([{ kind: 'wfrpTestMod', test, ...extra }]),
        ],
    }) as never;

const bearing = (
    p: BattleParticipant,
    test: string,
    extra: object
): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, ...mod(test, extra) },
});

const details = (r: ReturnType<typeof resolveWfrpAttack>) =>
    ACTION_SLOT.read(r.attackRoll.system)!.attack!;

const swing = (attacker = unit('a'), over: object = {}) =>
    resolveWfrpAttack(ctxOf({ attacker, manualRoll: 62, ...over }));

describe('a test modifier reaches the attack itself', () => {
    const plain = details(swing());

    it('Advantage on Melee reverses the attacker roll', () => {
        const r = swing(
            bearing(unit('a'), 'melee', { advantage: 'advantage' })
        );

        expect(details(r).roll).toBe(26);
        expect(plain.roll).toBe(62);
    });

    it('an easier difficulty step adds SL', () => {
        const r = swing(bearing(unit('a'), 'melee', { difficultyStep: 1 }));

        expect(details(r).sl).toBe(plain.sl + 2);
    });

    it('a mod declared for combat applies', () => {
        const r = swing(
            bearing(unit('a'), 'melee', { sl: 3, when: 'inCombat' })
        );

        expect(details(r).sl).toBe(plain.sl + 3);
    });

    it('a shield parry against a shot takes the parry mods', () => {
        const shot = (target: BattleParticipant) =>
            resolveWfrpAttack(
                ctxOf({
                    target,
                    attack: {
                        ...attackWith(AttackType.RANGED),
                        range: '60 ft',
                    },
                    map: { gridSizeX: 10, gridSizeY: 10 } as never,
                    manualRoll: 20,
                    rng: () => 0.5,
                })
            );

        const foe = unit('t', ParticipantSide.ENEMY, 1);

        const base = details(shot(foe)).defender!;

        const hexed = details(shot(bearing(foe, 'melee', { sl: -2 })))
            .defender!;

        expect(base.kind).toBe('parry');
        expect(hexed.sl).toBe(base.sl - 2);
    });
});

describe('a test modifier reaches the side tests', () => {
    it('the Intuition defence against a Feint', () => {
        const hero = unit('a');

        const primed = withWfrpState(
            {
                ...hero,
                battleData: {
                    ...hero.battleData,
                    resolvedAbilities: [
                        trait([{ kind: 'wfrpTalent', talent: 'feint' }]),
                    ],
                },
            },
            { momentum: true }
        );

        const feint = (target: BattleParticipant) =>
            details(
                resolveWfrpAttack(
                    ctxOf({
                        attacker: primed,
                        target,
                        manualRoll: 20,
                        system: FORTUNE_INPUT.write({
                            kind: 'none',
                            mods: { feint: true },
                        }),
                    })
                )
            ).defender!;

        const foe = unit('t', ParticipantSide.ENEMY, 1);

        const base = feint(foe);

        expect(base.kind).toBe('intuition');
        expect(feint(bearing(foe, 'intuition', { sl: 2 })).sl).toBe(
            base.sl + 2
        );
    });

    it('the Strength test that snaps a caught blade', () => {
        const broken = (defender: BattleParticipant) =>
            trapBladeResult({
                defender,
                attacker: unit('a'),
                incoming: attackWith(),
                parrySl: 0,
                participants: [defender],
                rules: canonRules,
                rng: () => 0.5,
            }).line;

        const plain = broken(unit('t'));

        const helped = broken(
            bearing(unit('t'), 's', { sl: 9, advantage: 'advantage' })
        );

        expect(JSON.stringify(helped)).toContain('trapBladeBroken');
        expect(JSON.stringify(plain)).toContain('trapBladeCaught');
    });

    it('a difficulty step and unit-die SL reach a characteristic test', () => {
        const p = bearing(unit('a'), 'wp', { difficultyStep: 1 });

        const run = (x: BattleParticipant) =>
            selfTest(x, edition, () => 0.5, 45, 9, {
                characteristic: 'wp',
            }).t.sl;

        expect(run(p)).toBe(run(unit('a')) + 2);
        expect(run(bearing(unit('a'), 'wp', { unitsSl: true }))).toBe(9);
    });

    it('a combat test made at Average moves from there', () => {
        const p = bearing(unit('a'), 'athletics', {
            difficultyStep: 1,
            unitsSl: true,
        });

        const edge = combatTestEdge(
            [p],
            p,
            {
                skill: 'athletics',
                characteristic: 'ag',
                difficulty: 'average',
            },
            { rules: canonRules }
        );

        expect(edge).toMatchObject({ sl: 2, unitsSl: true });
        expect(
            resolvePercentileTest({
                target: 45,
                presetRoll: 9,
                unitsSl: edge.unitsSl,
                rng: () => 0,
            }).sl
        ).toBe(9);
    });
});

describe('the talent cache', () => {
    it('leaves a conditional talent out', () => {
        const feat = (extra: object) => ({
            abilities: [
                {
                    trigger: { event: 'passive' },
                    effects: [
                        { kind: 'modifyStat', stat: 'wfrpWs', flat: 5 },
                        { kind: 'wfrpFortuneMax', add: 1 },
                    ],
                    ...extra,
                },
            ],
        });

        const stats = (extra: object) =>
            talentStatsOf({ t: 1 }, new Map([['t', feat(extra)]]));

        expect(stats({})).toEqual({ charMods: { ws: 5 }, fortune: 1 });
        expect(stats({ condition: { kind: 'any' } })).toBeUndefined();
    });
});
