import { describe, expect, it } from 'vitest';

import { lightEmitters } from '../emitters';

import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { evaluateCondition } from '@/lib/utils/abilities/registry/conditions';
import type { Condition } from '@/lib/utils/abilities/schema';
import {
    AbilitySchema,
    ConditionSchema,
    EffectSchema,
} from '@/lib/utils/abilities/schema';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const torchBearer = (id: string, at: { x: number; y: number }) =>
    placed(id, {
        at,
        abilities: [
            resolved({
                trigger: { event: 'passive' },
                effects: [{ kind: 'emitLight', bright: 20, dim: 20 }],
            }),
        ],
    });

const dark = testMap(20, 20, { ambientLight: 'darkness' });

const inLight = (level: 'bright' | 'dim' | 'darkness'): Condition => ({
    type: 'inLight',
    who: 'self',
    level,
});

const check = (
    owner: BattleParticipant,
    all: BattleParticipant[],
    level: 'bright' | 'dim' | 'darkness',
    map = dark
) =>
    evaluateCondition(inLight(level), {
        owner,
        event: null,
        participants: all,
        map,
        rules: DEFAULT_RULES,
        emitters: lightEmitters(all, map),
    });

describe('lightEmitters', () => {
    it('collects passive emitLight from participants on the map', () => {
        const a = torchBearer('a', { x: 2, y: 2 });

        const b = placed('b', { at: { x: 9, y: 9 } });

        const emitters = lightEmitters([a, b], dark);

        expect(emitters).toHaveLength(1);
        expect(emitters[0]).toMatchObject({ bright: 20, dim: 20 });
    });

    it('ignores participants off the map', () => {
        const a = torchBearer('a', { x: 2, y: 2 });

        const off = { ...a, battleData: { ...a.battleData, position: undefined } };

        expect(lightEmitters([off as BattleParticipant], dark)).toEqual([]);
    });
});

describe('inLight condition', () => {
    const bearer = torchBearer('a', { x: 2, y: 2 });

    it('reads the carrier cell as bright next to the emitter', () => {
        expect(check(bearer, [bearer], 'bright')).toBe(true);
    });

    it('reads dim between the bright and dim radii', () => {
        const ally = placed('b', { at: { x: 7, y: 2 } });

        expect(check(ally, [bearer, ally], 'dim')).toBe(true);
        expect(check(ally, [bearer, ally], 'bright')).toBe(false);
    });

    it('reads darkness far from any source (ambient)', () => {
        const far = placed('c', { at: { x: 15, y: 15 } });

        expect(check(far, [bearer, far], 'darkness')).toBe(true);
    });

    it('reads magical darkness over an emitter', () => {
        const map = testMap(20, 20, {
            ambientLight: 'bright',
            terrain: { '2:2': { kind: 'hazard', light: 'darkness' } },
        });

        expect(check(bearer, [bearer], 'darkness', map)).toBe(true);
    });

    it('is false without a map', () => {
        expect(
            evaluateCondition(inLight('bright'), {
                owner: bearer,
                event: null,
                participants: [bearer],
            })
        ).toBe(false);
    });
});

describe('light schemas', () => {
    it('validates emitLight, seeInvisible, revealed and inLight', () => {
        expect(
            EffectSchema.safeParse({ kind: 'emitLight', bright: 20, dim: 20 })
                .success
        ).toBe(true);
        expect(
            EffectSchema.safeParse({ kind: 'emitLight', bright: 200, dim: 0 })
                .success
        ).toBe(false);
        expect(
            EffectSchema.safeParse({
                kind: 'flag',
                flag: 'sense',
                sense: 'seeInvisible',
                range: 30,
            }).success
        ).toBe(true);
        expect(
            EffectSchema.safeParse({ kind: 'flag', flag: 'revealed' }).success
        ).toBe(true);
        expect(ConditionSchema.safeParse(inLight('dim')).success).toBe(true);
        expect(
            ConditionSchema.safeParse({ ...inLight('dim'), level: 'pitch' })
                .success
        ).toBe(false);
    });

    it('accepts a passive emitLight ability and rejects a duration on it', () => {
        const base = {
            id: 'x',
            name: 'Glow',
            trigger: { event: 'passive' },
            effects: [{ kind: 'emitLight', bright: 10, dim: 10 }],
        };

        expect(AbilitySchema.safeParse(base).success).toBe(true);
        expect(
            AbilitySchema.safeParse({
                ...base,
                effects: [
                    {
                        kind: 'emitLight',
                        bright: 10,
                        dim: 10,
                        duration: { rounds: 2 },
                    },
                ],
            }).success
        ).toBe(false);
    });
});

