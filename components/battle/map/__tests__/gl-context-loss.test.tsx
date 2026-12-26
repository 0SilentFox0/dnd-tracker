// @vitest-environment happy-dom
import type { ReactElement } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AnimatedFloorCanvas } from '../art/AnimatedFloorCanvas';
import { HazardFxCanvas } from '../hazard-fx/HazardFxCanvas';

import { type StatefulGl, statefulGl } from '@/lib/utils/canvas/__tests__/gl-state';
import { tracing2d } from '@/lib/utils/canvas/__tests__/trace';
import type { BattleMapConfig } from '@/types/battle/grid';

const frames = vi.hoisted(() => ({ run: new Set<(now: number) => void>() }));

vi.mock('@/lib/utils/canvas/ticker', () => ({
    subscribe: (fn: (now: number) => void) => {
        frames.run.add(fn);

        return () => frames.run.delete(fn);
    },
}));

vi.mock('@/lib/hooks/battle/fx/useFxEnabled', () => ({ useFxEnabled: () => ({ enabled: true }) }));

const contexts = new Map<HTMLCanvasElement, StatefulGl>();

const onLive = vi.fn();

const material = { code: 1, key: 'lava-1', texture: '/t.webp', animation: { speed: 0.03, pulse: 0.1 } };

const floorGroups = [{ code: 1, material, cells: [], maskUrl: '/anim.png' }] as never;

const floorMap = { cols: 4, rows: 4, gridType: 'square' } as const;

const css = { width: 100, height: 100 };

const picture = () => document.createElement('canvas');

const floorAssets = new Map([
    ['/t.webp', picture()],
    ['/anim.png', picture()],
]) as never;

const floor = () => (
    <AnimatedFloorCanvas map={floorMap} groups={floorGroups} assets={floorAssets} mode="live" css={css} onLive={onLive} />
);

const fire = { '1:1': { kind: 'hazard' as const, damage: { dice: '1d6', type: 'fire' } } };

const hazards = (terrain: BattleMapConfig['terrain'] = fire) => (
    <HazardFxCanvas map={{ cols: 4, rows: 4, background: null, opacity: 0.3, terrain }} isDM phone={false} onLive={onLive} />
);

function show(ui: ReactElement) {
    const view = render(ui);

    const canvas = () => view.container.querySelector('canvas')!;

    return { ...view, canvas, gl: () => contexts.get(canvas())! };
}

const tick = () => act(() => frames.run.forEach((fn) => fn(performance.now())));

const loseEvent = () => new Event('webglcontextlost', { cancelable: true });

const restoreEvent = () => new Event('webglcontextrestored');

const live = () => onLive.mock.lastCall?.[0];

const drawn = (gl: StatefulGl) => {
    const before = gl.draws.length;

    tick();

    return gl.draws.length - before;
};

describe('battle WebGL canvases: a lost context', () => {
    beforeEach(() => {
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement, kind: string) {
            if (kind !== 'webgl2') return tracing2d(this, () => undefined) as never;

            const known = contexts.get(this) ?? statefulGl(this);

            contexts.set(this, known);

            return known.gl as never;
        });
    });

    afterEach(() => {
        cleanup();
        frames.run.clear();
        contexts.clear();
        onLive.mockClear();
        vi.restoreAllMocks();
    });

    it.each([
        ['animated floor', floor],
        ['hazards', () => hazards()],
    ])('%s: steps aside, then draws again', (_name, ui) => {
        const { canvas, gl } = show(ui());

        expect(live()).toBe(true);
        expect(drawn(gl())).toBeGreaterThan(0);

        const picture = gl().draws.at(-1);

        const lost = loseEvent();

        gl().lose();
        act(() => void canvas().dispatchEvent(lost));

        expect(lost.defaultPrevented).toBe(true);
        expect(live()).toBe(false);
        expect(drawn(gl())).toBe(0);

        gl().restore();
        act(() => void canvas().dispatchEvent(restoreEvent()));

        expect(live()).toBe(true);
        expect(drawn(gl())).toBeGreaterThan(0);
        expect({ ...gl().draws.at(-1), uniforms: null }).toEqual({ ...picture, uniforms: null });
    });

    it.each([
        ['animated floor', floor],
        ['hazards', () => hazards()],
    ])('%s: survives a loss and a return within one render', (_name, ui) => {
        const { canvas, gl } = show(ui());

        act(() => {
            gl().lose();
            canvas().dispatchEvent(loseEvent());
            gl().restore();
            canvas().dispatchEvent(restoreEvent());
        });

        expect(gl().isLost()).toBe(false);
        expect(live()).toBe(true);
        expect(drawn(gl())).toBeGreaterThan(0);
    });

    it('hazards: a new canvas is not held by the loss of the previous one', () => {
        const { canvas, gl, rerender } = show(hazards());

        gl().lose();
        act(() => void canvas().dispatchEvent(loseEvent()));

        rerender(hazards({}));
        expect(canvas()).toBeNull();
        expect(live()).toBe(false);

        rerender(hazards());
        expect(live()).toBe(true);
        expect(drawn(gl())).toBeGreaterThan(0);
    });

    it.each([
        ['animated floor', floor],
        ['hazards', () => hazards()],
    ])('%s: gives the context back on unmount', (_name, ui) => {
        const { gl, unmount } = show(ui());

        const state = gl();

        unmount();

        expect(state.isLost()).toBe(true);
        expect(live()).toBe(false);
        expect(frames.run.size).toBe(0);
    });
});
