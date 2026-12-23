// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    centreOf,
    type FxRig,
    installFxRig,
    mountLayer,
    mountRow,
} from './fx-rig';
import { seedRandom, traceFx } from './fx-trace';

import type { FxTarget } from '@/components/fx/runtime/geometry';
import {
    FX_ARCHETYPES,
    type FxArchetype,
    type FxFrameKind,
    type FxSpec,
} from '@/lib/utils/battle/fx';

// Everything an effect draws, pinned per 160 ms: a refactor of an effect must leave this file alone, a visual change updates only its own entry.

const WINDOW = 10;

const MAX_FRAMES = 1000;

type Play = (layer: HTMLElement) => Promise<void>;

let rig: FxRig;

let trace: ReturnType<typeof traceFx>;

beforeEach(() => {
    // sprite caches live in modules: a fresh graph makes each entry independent of the others
    vi.resetModules();
    trace = traceFx();
    rig = installFxRig((...call) => trace.animated(...call));
    seedRandom(7);
});

afterEach(() => rig.uninstall());

/** `load` finishes its real imports before the virtual clock starts. */
async function record(load: () => Promise<Play>) {
    const play = await load();

    let done = false;

    void play(mountLayer()).then(() => {
        done = true;
    });

    let n = 0;

    for (; n < MAX_FRAMES && (!done || rig.pendingFrames()); n++) {
        await rig.frame();
        trace.dom();

        if (n % WINDOW === WINDOW - 1) trace.cut();
    }

    trace.cut();
    expect(done).toBe(true);

    return { calls: trace.golden.calls, steps: trace.golden.steps.join(' ') };
}

type Scene = () => {
    actorEl: HTMLElement | null;
    targets: FxTarget[];
    spec: Omit<FxSpec, 'key' | 'actorId' | 'archetype' | 'targetIds'>;
    aimed?: boolean;
};

const rowTarget = (...box: Parameters<typeof mountRow>): FxTarget => {
    const el = mountRow(...box);

    return { at: centreOf(el), el };
};

const SCENES: Record<string, Scene> = {
    'critical hit on two rows and a portrait': () => ({
        actorEl: mountRow(40, 40),
        targets: [
            rowTarget(600, 300),
            rowTarget(620, 6),
            rowTarget(30, 500, 48, 48),
        ],
        spec: {
            element: 'fire',
            actorSide: 'ally',
            hit: true,
            critical: true,
        },
    }),
    'aimed miss on a row and an empty cell, caster off screen': () => ({
        actorEl: null,
        targets: [
            rowTarget(500, 400),
            { at: { x: 200, y: 250 }, el: null },
        ],
        spec: {
            element: 'cold',
            actorSide: 'enemy',
            hit: false,
            critical: false,
        },
        aimed: true,
    }),
};

async function loadScene(archetype: FxArchetype, scene: Scene): Promise<Play> {
    const { loadAnimation } = await import('@/components/fx/animations');

    const { PALETTE } = await import('@/components/fx/runtime/palette');

    const { stageFor } = await import('@/components/fx/runtime/stage');

    const { DEFAULT_BADGE_LABELS } = await import(
        '@/components/fx/runtime/badge-labels'
    );

    const animation = await loadAnimation(archetype);

    return (layer) => {
        const { actorEl, targets, spec, aimed } = scene();

        return animation({
            spec: {
                ...spec,
                key: 'k',
                archetype,
                actorId: 'a',
                targetIds: targets.map((_, i) => `t${i}`),
            },
            stage: stageFor(layer),
            from: actorEl ? centreOf(actorEl) : { x: 500, y: -20 },
            to: targets.map((t) => t.at),
            targets,
            ...(aimed && { at: { x: 350, y: 330 } }),
            actorEl,
            palette: PALETTE[spec.element],
            labels: DEFAULT_BADGE_LABELS,
        });
    };
}

describe.each(Object.entries(SCENES))('%s', (_, scene) => {
    it.each(FX_ARCHETYPES)('%s', async (archetype) => {
        expect(
            await record(() => loadScene(archetype, scene))
        ).toMatchSnapshot();
    });
});

const FRAME_KINDS: Record<FxFrameKind, true> = {
    fire: true,
    cold: true,
    lightning: true,
    poison: true,
    necrotic: true,
    radiant: true,
    arcane: true,
    nature: true,
    earth: true,
    fury: true,
    wind: true,
    heal: true,
    'physical-melee': true,
    'physical-ranged': true,
};

describe.each([false, true])('impact frame, light card %s', (light) => {
    it.each(Object.keys(FRAME_KINDS) as FxFrameKind[])('%s', async (kind) => {
        const load = async (): Promise<Play> => {
            const { FRAMES } = await import('@/components/fx/frames');

            const { stageFor } = await import('@/components/fx/runtime/stage');

            return (layer) =>
                FRAMES[kind](
                    stageFor(layer),
                    { x: 16, y: 16, w: 220, h: 60 },
                    { light }
                );
        };

        expect(await record(load)).toMatchSnapshot();
    });
});
