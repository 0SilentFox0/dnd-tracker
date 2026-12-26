import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import {
    forceMove,
    pushAway,
    towardStep,
} from '@/lib/utils/battle/grid/movement/push';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleMapConfig } from '@/types/battle/grid';

const caster = placed('c', { side: ParticipantSide.ALLY, at: { x: 0, y: 3 } });

const target = (x: number) => placed('t', { at: { x, y: 3 } });

describe('forceMove', () => {
    it('away matches pushAway', () => {
        const t = target(1);

        const map = testMap(10, 8);

        expect(
            forceMove(map, [caster, t], t, {
                mode: 'away',
                from: { x: 0, y: 3 },
                cells: 3,
                rules: DEFAULT_RULES,
            })
        ).toEqual(
            pushAway(map, [caster, t], { x: 0, y: 3 }, t, 3, DEFAULT_RULES)
        );
    });

    it('toward stops adjacent to the caster', () => {
        const t = target(6);

        const r = forceMove(testMap(10, 8), [caster, t], t, {
            mode: 'toward',
            from: { x: 0, y: 3 },
            cells: 10,
            rules: DEFAULT_RULES,
        });

        expect(r.position).toEqual({ x: 1, y: 3 });
        expect(r.steps).toBe(5);
    });

    it('toCell stops at cells', () => {
        const t = target(6);

        const r = forceMove(testMap(10, 8), [t], t, {
            mode: 'toCell',
            from: { x: 0, y: 3 },
            to: { x: 0, y: 3 },
            cells: 2,
            rules: DEFAULT_RULES,
        });

        expect(r.position).toEqual({ x: 4, y: 3 });
    });

    it('teleport ignores a wall between', () => {
        const t = target(6);

        const map = testMap(10, 8, { walls: ['3:3:e'] });

        const r = forceMove(map, [t], t, {
            mode: 'toCell',
            from: { x: 0, y: 3 },
            to: { x: 2, y: 3 },
            cells: 6,
            teleport: true,
            rules: DEFAULT_RULES,
        });

        expect(r.position).toEqual({ x: 2, y: 3 });
    });

    it('teleport onto an occupied cell does not move', () => {
        const t = target(6);

        const r = forceMove(testMap(10, 8), [caster, t], t, {
            mode: 'toCell',
            from: { x: 0, y: 3 },
            to: { x: 0, y: 3 },
            cells: 10,
            teleport: true,
            rules: DEFAULT_RULES,
        });

        expect(r).toEqual({ position: { x: 6, y: 3 }, steps: 0 });
    });

    it('a teleport onto a taken cell lands on the nearest free one when asked to', () => {
        const t = target(6);

        const r = forceMove(testMap(10, 8), [caster, t], t, {
            mode: 'toCell',
            from: { x: 0, y: 3 },
            to: { x: 0, y: 3 },
            cells: 10,
            teleport: true,
            nearest: true,
            rules: DEFAULT_RULES,
        });

        expect(r.steps).toBeGreaterThan(0);
        expect(r.position).not.toEqual({ x: 0, y: 3 });
        expect(
            Math.abs(r.position.x) + Math.abs(r.position.y - 3)
        ).toBeLessThanOrEqual(2);
    });

    it('a barrier blocking enter stops the push at the edge', () => {
        const t = target(1);

        const map: BattleMapConfig = testMap(10, 8, {
            terrain: {
                '4:3': { kind: 'hazard', zoneId: 'z' },
            },
            spellZones: {
                z: {
                    casterId: 'c',
                    spellId: 's',
                    spellName: 'S',
                    side: 'enemies',
                    triggers: {},
                    barrier: { who: 'all', blocks: 'enter' },
                },
            },
        });

        expect(
            forceMove(map, [caster, t], t, {
                mode: 'away',
                from: { x: 0, y: 3 },
                cells: 6,
                rules: DEFAULT_RULES,
            }).position
        ).toEqual({ x: 3, y: 3 });
    });

    it('towardStep steps one cell', () => {
        expect(towardStep({ x: 0, y: 0 }, { x: 3, y: 2 }, 'square')).toEqual({
            x: 2,
            y: 1,
        });
    });
});
