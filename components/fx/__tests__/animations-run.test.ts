// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    centreOf,
    FRAME_MS,
    type FxRig,
    installFxRig,
    mountLayer,
    mountRow,
} from './fx-rig';

import { DEFAULT_BADGE_LABELS } from '@/components/fx/runtime/badge-labels';
import { FX_ARCHETYPES, type FxArchetype } from '@/lib/utils/battle/fx';
import { stubCanvasContexts } from '@/lib/utils/canvas/__tests__/recording-canvas';

// Area spells rarely catch more; each extra target adds its stagger to the run.
const MAX_TARGETS = 6;

// Below 20 fps the stage's 50 ms dt cap stretches a run in wall-clock time; this much headroom covers ~15 fps.
const SLOW_FRAMES = 1.3;

let rig: FxRig;

async function setup() {
    const { loadAnimation } = await import('@/components/fx/animations');

    const { PALETTE } = await import('@/components/fx/runtime/palette');

    const { cancelLayer, stageFor } = await import(
        '@/components/fx/runtime/stage'
    );

    const { MAX_FX_MS } = await import('@/lib/utils/battle/fx');

    const layer = mountLayer();

    const play = async (archetype: FxArchetype, targets: number) => {
        const animation = await loadAnimation(archetype);

        const actorEl = mountRow(40, 40);

        const targetEls = Array.from({ length: targets }, (_, i) =>
            mountRow(600, 60 + i * 110)
        );

        const stage = stageFor(layer);

        const spec = {
            key: 'k',
            archetype,
            element: 'fire' as const,
            actorId: 'a',
            actorSide: 'ally' as const,
            targetIds: targetEls.map((_, i) => `t${i}`),
            hit: true,
            critical: false,
        };

        let done = false;

        const run = animation({
            spec,
            stage,
            from: centreOf(actorEl),
            to: targetEls.map(centreOf),
            targets: targetEls.map((el) => ({ at: centreOf(el), el })),
            actorEl,
            palette: PALETTE[spec.element],
            labels: DEFAULT_BADGE_LABELS,
        }).then(() => {
            done = true;
        });

        return { stage, run, isDone: () => done };
    };

    return { MAX_FX_MS, layer, play, cancelLayer };
}

beforeEach(() => {
    rig = installFxRig();
    stubCanvasContexts();
});

afterEach(() => rig.uninstall());

const ARCHETYPES = FX_ARCHETYPES;

describe('animation runs', () => {
    it.each(ARCHETYPES)(
        `%s: finishes well within MAX_FX_MS on ${MAX_TARGETS} targets and leaves nothing behind`,
        async (archetype) => {
            const { MAX_FX_MS, layer, play } = await setup();

            const { stage, isDone } = await play(archetype, MAX_TARGETS);

            let elapsed = 0;

            while (!isDone() && elapsed < MAX_FX_MS + 2000) {
                await rig.frame();
                elapsed += FRAME_MS;
            }

            expect(isDone()).toBe(true);
            expect(elapsed * SLOW_FRAMES).toBeLessThan(MAX_FX_MS);
            expect(stage.draws.size).toBe(0);
            expect(stage.tweens.size).toBe(0);
            expect(stage.animations.size).toBe(0);
            expect(rig.live.size).toBe(0);
            expect(
                layer.querySelectorAll('.fx-ghost, .fxs-sheet')
            ).toHaveLength(0);

            // Particles may outlive the run by their lifetime, then the stage goes idle.
            for (let i = 0; i < 120 && rig.pendingFrames(); i++) await rig.frame();

            expect(stage.particles.count).toBe(0);
            expect(rig.pendingFrames()).toBe(0);
        }
    );

    it.each(ARCHETYPES)(
        '%s: cancelling mid-run resolves it and clears the stage, rows and ghosts',
        async (archetype) => {
            const { layer, play, cancelLayer } = await setup();

            const { stage, isDone } = await play(archetype, 3);

            for (let i = 0; i < 40; i++) await rig.frame();

            cancelLayer(layer);

            // A browser cancels the CSS animation of a removed node.
            for (const a of [...rig.live])
                if (a.target && !a.target.isConnected) a.cancel();

            await vi.advanceTimersByTimeAsync(0);

            expect(isDone()).toBe(true);
            expect(stage.stopped).toBe(true);
            expect(
                stage.draws.size +
                    stage.tweens.size +
                    stage.animations.size +
                    stage.timers.size +
                    stage.particles.count
            ).toBe(0);
            expect(rig.live.size).toBe(0);
            expect(
                layer.querySelectorAll('.fx-ghost, .fxs-sheet, canvas')
            ).toHaveLength(0);
        }
    );
});
