import { describe, expect, it } from 'vitest';

import { isDimmed, litSees } from '../lit-sees';

import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { canonicalEdge } from '@/lib/utils/battle/grid/obstacles/edge-keys';
import type { BattleMapConfig, MapLight } from '@/types/battle/grid';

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

const lamp = (x: number, y: number, radius = 3): MapLight => ({
    x,
    y,
    radius,
    color: '#ffffff',
    intensity: 1,
    flicker: 0,
});

const darkMap = (extra: Partial<BattleMapConfig> = {}) =>
    testMap(30, 30, { ambientLight: 'darkness', ...extra });

const hero = (
    x: number,
    y: number,
    abilities = [] as ReturnType<typeof sense>[]
) => placed('hero', { at: { x, y }, abilities });

const foe = (x: number, y: number) => placed('foe', { at: { x, y } });

describe('isDimmed', () => {
    it('is true for dim and darkness only', () => {
        expect(isDimmed(testMap(5))).toBe(false);
        expect(isDimmed(testMap(5, 5, { ambientLight: 'bright' }))).toBe(false);
        expect(isDimmed(testMap(5, 5, { ambientLight: 'dim' }))).toBe(true);
        expect(isDimmed(darkMap())).toBe(true);
        expect(isDimmed(null)).toBe(false);
    });
});

describe('litSees', () => {
    it('a bright map never hides a target', () => {
        expect(litSees(testMap(30), hero(0, 0), foe(9, 0), 5)).toBe(true);
    });

    it('darkness hides a distant target without senses, adjacent stays known', () => {
        expect(litSees(darkMap(), hero(0, 0), foe(3, 0), 5)).toBe(false);
        expect(litSees(darkMap(), hero(0, 0), foe(1, 0), 5)).toBe(true);
    });

    it('darkvision reaches its range in feet', () => {
        const viewer = hero(0, 0, [sense(60)]);

        expect(litSees(darkMap(), viewer, foe(3, 0), 5)).toBe(true);
        expect(litSees(darkMap(), viewer, foe(20, 0), 5)).toBe(false);
    });

    it('a lamp with a clear line lights the target', () => {
        expect(
            litSees(darkMap({ lights: [lamp(6, 0)] }), hero(0, 0), foe(4, 0), 5)
        ).toBe(true);
        expect(
            litSees(darkMap({ lights: [lamp(6, 0)] }), hero(0, 0), foe(4, 4), 5)
        ).toBe(false);
    });

    it('a wall between the lamp and the target keeps it dark', () => {
        const map = darkMap({ lights: [lamp(6, 0)], walls: ['4:0:e'] });

        expect(litSees(map, hero(0, 0), foe(4, 0), 5)).toBe(false);
    });

    it('a closed door blocks lamp light, an open door does not', () => {
        const withDoor = (open: boolean) =>
            darkMap({ lights: [lamp(6, 0)], doors: { '4:0:e': { open } } });

        expect(litSees(withDoor(false), hero(0, 0), foe(4, 0), 5)).toBe(false);
        expect(litSees(withDoor(true), hero(0, 0), foe(4, 0), 5)).toBe(true);
    });

    it('a wall between viewer and target blocks sight even when lit', () => {
        const map = darkMap({ lights: [lamp(3, 0)], walls: ['1:0:e'] });

        expect(litSees(map, hero(0, 0), foe(3, 0), 5)).toBe(false);
    });

    describe('multi-cell targets', () => {
        const large = (x: number, y: number) =>
            placed('big', { at: { x, y }, size: 2 });

        it('a Large target is visible when any footprint cell is lit', () => {
            const map = darkMap({ lights: [lamp(6, 4, 1)] });

            expect(litSees(map, hero(0, 4), foe(4, 4), 5)).toBe(false);
            expect(litSees(map, hero(0, 4), large(4, 4), 5)).toBe(true);
        });

        it('a Large target on a fully dark footprint stays hidden', () => {
            const map = darkMap({ lights: [lamp(12, 12, 1)] });

            expect(litSees(map, hero(0, 4), large(4, 4), 5)).toBe(false);
        });

        it('a lit footprint cell behind a wall does not reveal the target', () => {
            const map = darkMap({
                lights: [lamp(6, 4, 1)],
                walls: ['3:4:e', '3:5:e'],
            });

            expect(litSees(map, hero(0, 4), large(4, 4), 5)).toBe(false);
        });
    });

    describe('hex grid', () => {
        const hexDark = (extra: Partial<BattleMapConfig> = {}) =>
            darkMap({ gridType: 'hex', ...extra });

        it('uses hex distance for darkness and darkvision', () => {
            expect(litSees(hexDark(), hero(3, 5), foe(3, 2), 5)).toBe(false);
            expect(litSees(hexDark(), hero(3, 5), foe(3, 4), 5)).toBe(true);
            expect(
                litSees(hexDark(), hero(3, 5, [sense(30)]), foe(3, 2), 5)
            ).toBe(true);
        });

        it('a lamp lights its hex radius, a hex wall blocks it', () => {
            const lit = hexDark({ lights: [lamp(3, 1, 2)] });

            expect(litSees(lit, hero(3, 5), foe(3, 2), 5)).toBe(true);

            const walled = hexDark({
                lights: [lamp(3, 1, 2)],
                walls: [canonicalEdge('hex', { x: 3, y: 2 }, 'n')],
            });

            expect(litSees(walled, hero(3, 5), foe(3, 2), 5)).toBe(false);
        });
    });

    it('never throws or blocks when a position is missing', () => {
        const off = placed('off', {});

        expect(litSees(darkMap(), off, foe(5, 0), 5)).toBe(true);
        expect(litSees(darkMap(), hero(0, 0), off, 5)).toBe(true);
    });
});

describe('litSees far lines', () => {
    it('sees the far corner of a dim 20x10 map', () => {
        expect(
            litSees(
                testMap(20, 10, { ambientLight: 'dim' }),
                hero(0, 0),
                foe(19, 9),
                5
            )
        ).toBe(true);
    });

    it('sees a lamp-lit target 50 cells away on a 60x60 dark map', () => {
        const map = testMap(60, 60, {
            ambientLight: 'darkness',
            lights: [lamp(50, 0, 5)],
        });

        expect(litSees(map, hero(0, 0), foe(50, 0), 5)).toBe(true);
    });

    it('a wall still blocks a far line', () => {
        const map = testMap(60, 60, {
            ambientLight: 'darkness',
            lights: [lamp(50, 0, 5)],
            walls: [canonicalEdge('square', { x: 25, y: 0 }, 'e')],
        });

        expect(litSees(map, hero(0, 0), foe(50, 0), 5)).toBe(false);
    });
});
