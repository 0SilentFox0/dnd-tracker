import { describe, expect, it } from 'vitest';

import { mazeMap } from './fixtures';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { DEFAULT_ART } from '@/lib/constants/map-art/materials';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { attackReachError } from '@/lib/utils/battle/grid/reach/attack-reach';
import {
    modeAimHiddenText,
    modeSees,
    modeTargetHiddenText,
} from '@/lib/utils/battle/modes/engine';
import { assertAbilityTargets } from '@/lib/utils/battle/validation/ability-targets';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint, MapLight } from '@/types/battle/grid';

const lamp = (x: number, y: number): MapLight => ({
    x,
    y,
    radius: 2,
    color: '#ffffff',
    intensity: 1,
    flicker: 0,
});

const mapOf = (
    ambientLight: BattleMapConfig['ambientLight'],
    lights: MapLight[] = [],
    walls: string[] = []
): BattleMapConfig => ({
    ...mazeMap(
        {
            exit: { x: 11, y: 11 },
            walls,
            look: { floor: DEFAULT_ART.floor, wall: DEFAULT_ART.wall, lights },
        },
        12
    ),
    ...(ambientLight && { ambientLight }),
});

const sense = (range: number) =>
    resolved({
        trigger: { event: 'passive' },
        effects: [
            {
                kind: 'flag',
                flag: 'sense',
                sense: 'darkvision',
                range,
            } as never,
        ],
    });

function unit(
    id: string,
    position: GridPoint,
    side: ParticipantSide,
    abilities: ResolvedAbility[] = []
): BattleParticipant {
    const p = createMockParticipant();

    return {
        ...p,
        basicInfo: { ...p.basicInfo, id, side },
        battleData: {
            ...p.battleData,
            position,
            facing: 'e',
            resolvedAbilities: abilities,
        },
    };
}

const bow = {
    id: 'b',
    name: 'Bow',
    type: AttackType.RANGED,
    range: '80/320 ft',
} as BattleAttack;

const hero = unit('h', { x: 2, y: 5 }, ParticipantSide.ALLY);

const foe = unit('f', { x: 6, y: 5 }, ParticipantSide.ENEMY);

const single = {
    key: 'k',
    id: 'a',
    name: 'Zap',
    trigger: { event: 'action' },
    effects: [{ kind: 'note', text: 'x' }],
    maxTargets: 1,
    source: { type: 'unit', id: 'u', name: 'U' },
} as unknown as ResolvedAbility;

describe('hero torch in a maze', () => {
    const map = mapOf('darkness');

    const behind = unit('f2', { x: 2, y: 7 }, ParticipantSide.ENEMY);

    const far = unit('f3', { x: 2, y: 8 }, ParticipantSide.ENEMY);

    it('a hero sees a foe 2 cells away outside its cone, not 3', () => {
        expect(modeSees(map, hero, behind, 5)).toBe(true);
        expect(modeSees(map, hero, far, 5)).toBe(false);
    });

    it('a unit does not get the torch', () => {
        const brute = {
            ...hero,
            basicInfo: { ...hero.basicInfo, sourceType: 'unit' as const },
        };

        expect(modeSees(map, brute, behind, 5)).toBe(false);
    });
});

describe('light-aware targeting in a maze', () => {
    it('a lit-ambient map hides nothing extra', () => {
        const map = mapOf(undefined);

        expect(modeSees(map, hero, foe, 5)).toBe(true);
        expect(modeTargetHiddenText(map, hero, [foe], 5)).toBeNull();
    });

    it('an enemy in the dark is not seen and cannot be targeted', () => {
        const map = mapOf('darkness');

        expect(modeSees(map, hero, foe, 5)).toBe(false);
        expect(modeTargetHiddenText(map, hero, [foe], 5)).not.toBeNull();
    });

    it('a lamp lighting the enemy makes it targetable', () => {
        const map = mapOf('darkness', [lamp(6, 5)]);

        expect(modeSees(map, hero, foe, 5)).toBe(true);
        expect(modeTargetHiddenText(map, hero, [foe], 5)).toBeNull();
    });

    it('a wall between lamp and enemy keeps it dark', () => {
        const map = mapOf('darkness', [lamp(8, 5)], ['6:5:e']);

        expect(modeSees(map, hero, foe, 5)).toBe(false);
    });

    it('darkvision in range reveals the enemy, out of range does not', () => {
        const map = mapOf('darkness');

        const seer = (range: number) =>
            unit('h', { x: 2, y: 5 }, ParticipantSide.ALLY, [sense(range)]);

        expect(modeSees(map, seer(30), foe, 5)).toBe(true);
        expect(modeSees(map, seer(10), foe, 5)).toBe(false);
    });

    it('ranged attack on an unseen enemy is rejected, on a lit one allowed', () => {
        const dark = mapOf('darkness');

        const lit = mapOf('darkness', [lamp(6, 5)]);

        expect(
            attackReachError(dark, [hero, foe], hero, bow, [foe], DEFAULT_RULES)
        ).not.toBeNull();
        expect(
            attackReachError(lit, [hero, foe], hero, bow, [foe], DEFAULT_RULES)
        ).toBeNull();
    });

    it('a single-target ability on an unseen enemy throws targetNotVisible', () => {
        const dark = mapOf('darkness');

        expect(() =>
            assertAbilityTargets(single, [hero, foe], ['f'], {
                owner: hero,
                map: dark,
                rules: DEFAULT_RULES,
            })
        ).toThrow('battleActions.targetOutOfSight');

        expect(() =>
            assertAbilityTargets(single, [hero, foe], ['f'], {
                owner: hero,
                map: mapOf('darkness', [lamp(6, 5)]),
                rules: DEFAULT_RULES,
            })
        ).not.toThrow();
    });

    it('aiming an area at a dark cell stays allowed', () => {
        expect(
            modeAimHiddenText(mapOf('darkness'), hero, { x: 5, y: 5 })
        ).toBeNull();
    });

    it("another participant's torch lights the enemy only when participants are passed", () => {
        const torch = resolved({
            trigger: { event: 'passive' },
            effects: [{ kind: 'emitLight', bright: 20, dim: 20 } as never],
        });

        const bearer = unit('t', { x: 7, y: 5 }, ParticipantSide.ALLY, [torch]);

        const map = mapOf('darkness');

        const all = [hero, foe, bearer];

        expect(modeSees(map, hero, foe, 5)).toBe(false);
        expect(modeSees(map, hero, foe, 5, all)).toBe(true);
        expect(modeTargetHiddenText(map, hero, [foe], 5)).not.toBeNull();
        expect(modeTargetHiddenText(map, hero, [foe], 5, all)).toBeNull();
        expect(
            attackReachError(map, all, hero, bow, [foe], DEFAULT_RULES)
        ).toBeNull();
        expect(() =>
            assertAbilityTargets(single, all, ['f'], {
                owner: hero,
                map,
                rules: DEFAULT_RULES,
            })
        ).not.toThrow();
    });

    it('an adjacent enemy in the dark is still seen', () => {
        const near = unit('f', { x: 3, y: 5 }, ParticipantSide.ENEMY);

        expect(modeSees(mapOf('darkness'), hero, near, 5)).toBe(true);
    });
});
