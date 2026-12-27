import { describe, expect, it } from 'vitest';

import {
    banishedActionBlock,
    restrictedActionBlock,
} from '../restricted-actions';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { resolveTargetIds } from '@/lib/utils/abilities/engine/core/run/targets';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import { EffectSchema } from '@/lib/utils/abilities/schema';
import {
    byId,
    placed,
    testMap,
} from '@/lib/utils/battle/__tests__/fixtures/placed';
import { spellTargetInRange } from '@/lib/utils/battle/flows';
import { baseMovement } from '@/lib/utils/battle/grid/movement/movement-budget';
import { hazardUnder } from '@/lib/utils/battle/grid/obstacles/hazard';
import {
    isOffMap,
    offMapOf,
} from '@/lib/utils/battle/participant/presence/off-map';
import { resolveSpellTargets } from '@/lib/utils/battle/spell/spell-targeting';
import { skillAllTargets } from '@/lib/utils/battle/spell/targeting/skill-widening';
import { zonesAt } from '@/lib/utils/battle/spell/zones/triggers';
import { processStartOfTurn } from '@/lib/utils/battle/turn/start/turn-start';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { coreActionTargets } from '@/systems/d20/rules/actions/availability';
import type { BattleParticipant } from '@/types/battle';

type OffMap = NonNullable<ReturnType<typeof offMapOf>>;

const away = (p: BattleParticipant, offMap: OffMap): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        activeEffects: [makeEffect('away', { offMap })],
    },
});

const map = testMap(20, 20);

const ally = (id: string, x: number, y: number) =>
    placed(id, { side: ParticipantSide.ALLY, at: { x, y } });

const foe = (id: string, x: number, y: number) =>
    placed(id, { side: ParticipantSide.ENEMY, at: { x, y } });

describe('I2 self-cast leaveMap', () => {
    const run = (mode: 'ethereal' | 'engulfed') => {
        const owner = makeParticipant({ id: 'o' });

        const effect = {
            kind: 'leaveMap' as const,
            mode,
            duration: { rounds: 3 },
        };

        return applyEffect({
            participants: [owner],
            ability: resolved({
                trigger: { event: 'action' },
                effects: [effect],
            }),
            effectIndex: 0,
            ownerId: 'o',
            effect,
            targetIds: ['o'],
            event: { type: 'action', actorId: 'o', abilityKey: 'k' },
            ctx: { round: 1, rng: seq(0.5), rules: DEFAULT_RULES },
        });
    };

    it('ethereal on self takes effect', () => {
        const out = run('ethereal');

        expect(offMapOf(byId(out.participants, 'o'))).toEqual({
            mode: 'ethereal',
        });
    });

    it('engulfed on self is still skipped', () => {
        const out = run('engulfed');

        expect(isOffMap(byId(out.participants, 'o'))).toBe(false);
    });
});

describe('I3 movementMode feet cap', () => {
    const parse = (feet: number) =>
        EffectSchema.safeParse({
            kind: 'movementMode',
            mode: 'fly',
            feet,
            duration: { rounds: 10 },
        }).success;

    it('accepts 300 and rejects 305', () => {
        expect(parse(300)).toBe(true);
        expect(parse(305)).toBe(false);
    });
});

describe('I4 fly speed modifiers', () => {
    it('a speed debuff reduces the fly budget', () => {
        const base = placed('f', { at: { x: 0, y: 0 } });

        const slow = (percent: number): BattleParticipant => ({
            ...base,
            combatStats: { ...base.combatStats, speed: 30 },
            battleData: {
                ...base.battleData,
                movement: { fly: 80 },
                activeEffects: [
                    makeEffect('slow', {
                        abilityEffects: [
                            {
                                kind: 'modifyStat',
                                stat: 'speed',
                                percent,
                                duration: { rounds: 3 },
                            },
                        ],
                    }),
                ],
            },
        });

        expect(baseMovement(slow(0), DEFAULT_RULES)).toBe(16);
        expect(baseMovement(slow(-50), DEFAULT_RULES)).toBe(8);
    });
});

describe('I5 group targeting skips off-map creatures', () => {
    const owner = foe('o', 5, 5);

    const banished = away(ally('b', 6, 5), { mode: 'banish' });

    const visible = ally('v', 7, 5);

    const ps = [owner, banished, visible];

    const event = { type: 'action' as const, actorId: 'o', abilityKey: 'k' };

    it('all-enemies and everyone leave out the banished one', () => {
        expect(
            resolveTargetIds('allEnemies', 'o', event, ps, {
                rules: DEFAULT_RULES,
            })
        ).toEqual(['v']);
        expect(
            resolveTargetIds('everyone', 'o', event, ps, {
                rules: DEFAULT_RULES,
            }).sort()
        ).toEqual(['o', 'v']);
    });

    it('skill-wide targets skip the banished one', () => {
        expect(skillAllTargets(ps, owner, 'enemy', map)).toEqual(['v']);
    });

    it('an off-map ally is skipped for allAllies of its side too', () => {
        const caster = ally('c', 1, 1);

        const gone = away(ally('g', 2, 1), { mode: 'banish' });

        expect(
            resolveTargetIds('allAllies', 'c', event, [caster, gone], {
                rules: DEFAULT_RULES,
            }).sort()
        ).toEqual(['c']);
    });

    it('template area results drop off-map creatures', () => {
        const caster = ally('c', 1, 1);

        const out = resolveSpellTargets(
            [caster, away(foe('x', 6, 6), { mode: 'banish' }), foe('y', 6, 7)],
            caster,
            { id: 's', groupId: null, level: 3 },
            {
                kind: 'template',
                shape: 'circle',
                size: 20,
                side: 'enemy',
                maxTargets: 5,
                range: 150,
            },
            [],
            { map, rules: DEFAULT_RULES, targetCell: { x: 6, y: 6 } }
        );

        expect(out.ok && out.targetIds).toEqual(['y']);
    });
});

describe('I6 core actions and range with off-map creatures', () => {
    it('cannot grapple a banished neighbour', () => {
        const actor = ally('a', 5, 5);

        const gone = away(foe('g', 6, 5), { mode: 'banish' });

        expect(coreActionTargets('grapple', actor, [actor, gone], map)).toEqual(
            []
        );
    });

    it('a swallowed creature does not reach far enemies', () => {
        const swallowed = away(ally('s', 1, 1), {
            mode: 'engulfed',
            hostId: 'h',
        });

        const far = foe('f', 15, 15);

        const host = foe('h', 10, 10);

        expect(
            coreActionTargets(
                'grapple',
                swallowed,
                [swallowed, far, host],
                map
            ).map((p) => p.basicInfo.id)
        ).toEqual(['h']);
    });

    it('ethereal pairs are limited by adjacency', () => {
        const a = away(ally('a', 2, 2), { mode: 'ethereal' });

        const near = away(foe('n', 3, 2), { mode: 'ethereal' });

        const far = away(foe('f', 12, 2), { mode: 'ethereal' });

        expect(
            coreActionTargets('grapple', a, [a, near, far], map).map(
                (p) => p.basicInfo.id
            )
        ).toEqual(['n']);
    });

    it('spell range is measured for an ethereal caster', () => {
        const caster = away(ally('c', 2, 2), { mode: 'ethereal' });

        const target = away(foe('t', 12, 2), { mode: 'ethereal' });

        expect(spellTargetInRange(map, caster, target, 30, DEFAULT_RULES)).toBe(
            false
        );
    });
});

describe('I7 off-map creatures ignore position-based damage', () => {
    it('zones and hazards are empty for an off-map creature', () => {
        const zoned = {
            ...map,
            terrain: {
                '3:3': { kind: 'normal', zoneId: 'z' },
                '4:4': {
                    kind: 'hazard',
                    damage: { amount: '1d6', damageType: 'fire' },
                },
            },
            spellZones: { z: {} },
        } as never;

        const onMap = ally('a', 3, 3);

        const gone = away(onMap, { mode: 'banish' });

        expect(zonesAt(zoned, onMap).size).toBe(1);
        expect(zonesAt(zoned, gone).size).toBe(0);

        const burning = ally('b', 4, 4);

        expect(hazardUnder(zoned, burning)).not.toBeNull();
        expect(
            hazardUnder(zoned, away(burning, { mode: 'engulfed', hostId: 'h' }))
        ).toBeNull();
    });
});

describe('I8 banished with an escape', () => {
    const escape = { ability: 'intelligence' as const, dc: 20 };

    const trapped = (withEscape: boolean) =>
        away(ally('m', 3, 3), {
            mode: 'banish',
            ...(withEscape && { escape }),
        });

    it('keeps its turn when it can escape, and only the escape action is allowed', () => {
        const out = processStartOfTurn(
            trapped(true),
            1,
            [trapped(true)],
            Math.random,
            map,
            DEFAULT_RULES
        );

        expect(out.skipTurn).toBeUndefined();
        expect(banishedActionBlock(trapped(true), 'escape')).toBeNull();
        expect(banishedActionBlock(trapped(true), 'spell')).not.toBeNull();
        expect(restrictedActionBlock(trapped(true), 'attack1', DEFAULT_RULES)).not.toBeNull();
        expect(restrictedActionBlock(trapped(true), 'escape', DEFAULT_RULES)).toBeNull();
    });

    it('still skips without an escape and blocks nothing', () => {
        const out = processStartOfTurn(
            trapped(false),
            1,
            [trapped(false)],
            Math.random,
            map,
            DEFAULT_RULES
        );

        expect(out.skipTurn).toBe(true);
        expect(banishedActionBlock(trapped(false), 'spell')).toBeNull();
    });
});
