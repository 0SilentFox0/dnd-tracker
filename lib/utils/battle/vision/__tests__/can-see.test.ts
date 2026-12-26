import { describe, expect, it } from 'vitest';

import { canSee } from '../can-see';
import { sightEnvOf } from '../light-sources';

import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';

const sense = (kind: string, range: number) =>
    resolved({
        trigger: { event: 'passive' },
        effects: [{ kind: 'flag', flag: 'sense', sense: kind, range } as never],
    });

const dark = testMap(12, 12, { ambientLight: 'darkness' });

const sceneOf = (
    viewer: ReturnType<typeof placed>,
    extra: Partial<Parameters<typeof canSee>[2]> = {}
) => ({ ...sightEnvOf(dark, [viewer], 5), ...extra });

describe('canSee', () => {
    it('a map without ambient light data is fully lit', () => {
        const viewer = placed('v', { at: { x: 0, y: 0 } });

        expect(
            canSee(
                viewer,
                { x: 9, y: 0 },
                sightEnvOf(testMap(12, 12), [viewer], 5)
            )
        ).toBe(true);
    });

    it('darkness hides a distant cell, adjacent and own cells stay known', () => {
        const viewer = placed('v', { at: { x: 0, y: 0 } });

        expect(canSee(viewer, { x: 5, y: 0 }, sceneOf(viewer))).toBe(false);
        expect(canSee(viewer, { x: 1, y: 0 }, sceneOf(viewer))).toBe(true);
        expect(canSee(viewer, { x: 0, y: 0 }, sceneOf(viewer))).toBe(true);
    });

    it('a static light reveals the cell', () => {
        const viewer = placed('v', { at: { x: 0, y: 0 } });

        const lit = (c: { x: number; y: number }) => c.x === 5;

        expect(
            canSee(viewer, { x: 5, y: 0 }, sceneOf(viewer, { staticLit: lit }))
        ).toBe(true);
        expect(
            canSee(viewer, { x: 6, y: 0 }, sceneOf(viewer, { staticLit: lit }))
        ).toBe(false);
    });

    it('darkvision reaches its range in feet and no further', () => {
        const viewer = placed('v', {
            at: { x: 0, y: 0 },
            abilities: [sense('darkvision', 30)],
        });

        expect(canSee(viewer, { x: 6, y: 0 }, sceneOf(viewer))).toBe(true);
        expect(canSee(viewer, { x: 7, y: 0 }, sceneOf(viewer))).toBe(false);
    });

    it('geometry blocks even a lit or darkvision-reachable cell', () => {
        const viewer = placed('v', {
            at: { x: 0, y: 0 },
            abilities: [sense('darkvision', 60)],
        });

        expect(
            canSee(
                viewer,
                { x: 4, y: 0 },
                sceneOf(viewer, { inView: () => false, staticLit: () => true })
            )
        ).toBe(false);
    });

    it('magical darkness is not lit by lamps or darkvision', () => {
        const map = testMap(12, 12, {
            ambientLight: 'dim',
            terrain: { '4:0': { kind: 'hazard', light: 'darkness' } },
        });

        const viewer = placed('v', {
            at: { x: 0, y: 0 },
            abilities: [sense('darkvision', 60)],
        });

        expect(
            canSee(
                viewer,
                { x: 4, y: 0 },
                {
                    ...sightEnvOf(map, [viewer], 5),
                    staticLit: () => true,
                    cellFeet: 5,
                }
            )
        ).toBe(false);
    });

    it('an unplaced viewer sees nothing', () => {
        const viewer = placed('v', {});

        expect(canSee(viewer, { x: 1, y: 0 }, sceneOf(viewer))).toBe(false);
    });
});
