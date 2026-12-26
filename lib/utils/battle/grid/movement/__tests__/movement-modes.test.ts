import { describe, expect, it } from 'vitest';

import { baseMovement, movementBudget } from '../movement-budget';
import { canFly, movementModes } from '../movement-modes';
import { reachable } from '../path';

import { EffectMarker } from '@/lib/constants/battle';
import { makeEffect, resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import type { Effect } from '@/lib/utils/abilities/schema';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { matchesTargetFilter } from '@/lib/utils/battle/spell/target-filter';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const grant = (effect: Effect) =>
    resolved({
        trigger: { event: 'passive' },
        effects: [effect],
    });

const withMode = (p: BattleParticipant, effect: Effect): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        resolvedAbilities: [grant(effect)],
    },
});

const withFly = (p: BattleParticipant, fly: number): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, movement: { fly } },
});

const base = () => placed('m', { at: { x: 0, y: 0 } });

describe('movementModes', () => {
    it('empty without statblock or effects', () => {
        expect(movementModes(base())).toEqual({});
        expect(canFly(base())).toBe(false);
    });

    it('takes the larger of statblock fly 60 and granted fly 30', () => {
        const p = withMode(withFly(base(), 60), {
            kind: 'movementMode',
            mode: 'fly',
            feet: 30,
        });

        expect(movementModes(p).fly).toBe(60);
    });

    it('granted fly without feet equals walking speed', () => {
        const p = withMode(base(), { kind: 'movementMode', mode: 'fly' });

        expect(movementModes(p).fly).toBe(p.combatStats.speed);
        expect(canFly(p)).toBe(true);
    });

    it('reads a timed active effect', () => {
        const p = base();

        const flying = {
            ...p,
            battleData: {
                ...p.battleData,
                activeEffects: [
                    makeEffect('fly', {
                        abilityEffects: [
                            { kind: 'movementMode', mode: 'swim', feet: 40 },
                        ] as unknown as ActiveEffect['abilityEffects'],
                    }),
                ],
            },
        };

        expect(movementModes(flying).swim).toBe(40);
    });
});

describe('flying paths', () => {
    const map = testMap(30, 1, { terrain: { '1:0': { kind: 'difficult' } } });

    it('budget uses fly speed when higher than walking', () => {
        const p = withFly(base(), 60);

        expect(baseMovement(p, DEFAULT_RULES)).toBe(12);
        expect(movementBudget(p, DEFAULT_RULES)).toBe(12);
    });

    it('a difficult cell costs 1 for a flyer and 2 for a walker', () => {
        const walker = base();

        const flyer = withFly(base(), 30);

        expect(
            reachable(map, [walker], walker, 5, { rules: DEFAULT_RULES }).get(
                '1:0'
            )
        ).toBe(2);
        expect(
            reachable(map, [flyer], flyer, 5, { rules: DEFAULT_RULES }).get(
                '1:0'
            )
        ).toBe(1);
    });

    it('IMMOBILIZED still gives 0 budget to a flyer', () => {
        const p = withFly(base(), 60);

        const stuck = {
            ...p,
            battleData: {
                ...p.battleData,
                activeEffects: [
                    makeEffect('root', {
                        effects: [{ type: EffectMarker.IMMOBILIZED, value: 1 }],
                    }),
                ],
            },
        };

        expect(baseMovement(stuck, DEFAULT_RULES)).toBe(0);
    });
});

describe('target filter movement fly', () => {
    it('granted fly passes the flying filter', () => {
        const filter = { movement: 'fly' } as never;

        const grounded = base();

        const flying = withMode(base(), { kind: 'movementMode', mode: 'fly' });

        expect(matchesTargetFilter(grounded, filter, { spellLevel: 1 }, DEFAULT_RULES)).toBe(
            false
        );
        expect(matchesTargetFilter(flying, filter, { spellLevel: 1 }, DEFAULT_RULES)).toBe(
            true
        );
    });
});
