import { describe, expect, it } from 'vitest';

import { carriedLights } from '../emitter-lights';
import { lightEmitters } from '../emitters';
import { litSees } from '../lit-sees';

import {
    HERO_TORCH_CELLS,
    ParticipantSourceType,
} from '@/lib/constants/battle';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import type { BattleParticipant } from '@/types/battle';

const dark = testMap(30, 30, { ambientLight: 'darkness' });

const asType = (
    p: BattleParticipant,
    sourceType: BattleParticipant['basicInfo']['sourceType']
): BattleParticipant => ({ ...p, basicInfo: { ...p.basicInfo, sourceType } });

const hero = (id: string, x: number, y: number, abilities = [] as never[]) =>
    asType(
        placed(id, { at: { x, y }, abilities }),
        ParticipantSourceType.CHARACTER
    );

const unit = (id: string, x: number, y: number) =>
    asType(placed(id, { at: { x, y } }), ParticipantSourceType.UNIT);

const draw = (list: BattleParticipant[]) =>
    carriedLights(list, lightEmitters(list, dark), dark, 5);

describe('hero torch (drawing)', () => {
    it('a character carries a torch of HERO_TORCH_CELLS', () => {
        expect(draw([hero('h', 3, 4)])).toEqual([
            expect.objectContaining({
                x: 3,
                y: 4,
                radius: HERO_TORCH_CELLS + 1,
            }),
        ]);
    });

    it('units carry nothing', () => {
        expect(draw([unit('u', 1, 1)])).toEqual([]);
    });

    it('an own emitLight replaces the torch instead of stacking', () => {
        const bearer = hero('h', 3, 4, [
            resolved({
                trigger: { event: 'passive' },
                effects: [{ kind: 'emitLight', bright: 20, dim: 20 }],
            }),
        ] as never[]);

        expect(draw([bearer])).toEqual([
            expect.objectContaining({ x: 3, y: 4, radius: 8 }),
        ]);
    });

    it('does not touch lighting rules', () => {
        expect(lightEmitters([hero('h', 3, 4)], dark)).toEqual([]);
    });
});

describe('hero own sight', () => {
    it('a hero sees HERO_TORCH_CELLS around in the dark, not beyond', () => {
        const viewer = hero('v', 0, 0);

        expect(litSees(dark, viewer, unit('a', HERO_TORCH_CELLS, 0), 5)).toBe(
            true
        );
        expect(
            litSees(dark, viewer, unit('b', HERO_TORCH_CELLS + 1, 0), 5)
        ).toBe(false);
    });

    it('a unit still sees only adjacent cells', () => {
        const viewer = unit('v', 0, 0);

        expect(litSees(dark, viewer, unit('a', 1, 0), 5)).toBe(true);
        expect(litSees(dark, viewer, unit('b', 2, 0), 5)).toBe(false);
    });

    it('magical darkness is not pierced by the torch', () => {
        const map = testMap(30, 30, {
            ambientLight: 'darkness',
            terrain: { '2:0': { kind: 'hazard', light: 'darkness' } },
        });

        expect(litSees(map, hero('v', 0, 0), unit('a', 2, 0), 5)).toBe(false);
    });
});
