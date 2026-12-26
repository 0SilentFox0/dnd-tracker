// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { renderPresetD20 } from '../preset-render';
import { createThreeDice } from '../scene';

import { CLASSIC_DICE_STYLE } from '@/lib/constants/media/dice-style';

const rig = vi.hoisted(() => ({ renderers: [] as Record<string, unknown>[], events: [] as string[] }));

vi.mock('three', async (importOriginal) => {
    const actual = await importOriginal<typeof import('three')>();

    class WebGLRenderer {
        domElement = Object.assign(document.createElement('canvas'), { toDataURL: () => 'data:die' });
        shadowMap = { enabled: false, type: null as unknown };
        capabilities = { getMaxAnisotropy: () => 16 };
        options: unknown;
        pixelRatio = 0;

        constructor(options: unknown) {
            this.options = options;
            rig.renderers.push(this as unknown as Record<string, unknown>);
        }

        setPixelRatio = (n: number) => (this.pixelRatio = n);
        setClearColor = (color: number, alpha: number) => rig.events.push(`clear ${color} ${alpha}`);
        setSize = (...size: unknown[]) => rig.events.push(`size ${size}`);
        render = () => rig.events.push('render');
        forceContextLoss = () => rig.events.push('contextLoss');
        dispose = () => rig.events.push('dispose renderer');
    }

    class PMREMGenerator {
        fromScene = (_room: unknown, sigma: number) => {
            const texture = new actual.Texture();

            texture.addEventListener('dispose', () => rig.events.push('dispose env'));
            rig.events.push(`env ${sigma}`);

            return { texture };
        };
        dispose = () => rig.events.push('dispose pmrem');
    }

    return { ...actual, WebGLRenderer, PMREMGenerator };
});

vi.mock('../die-factory', () => ({
    createDieFactory: (_scene: unknown, _env: unknown, anisotropy: number) => {
        rig.events.push(`factory ${anisotropy}`);

        return {
            createDie: () => ({ setPose: () => undefined, dispose: () => rig.events.push('dispose die') }),
            preload: () => undefined,
            dispose: () => rig.events.push('dispose factory'),
        };
    },
}));

vi.mock('../engine', () => ({
    createDiceEngine: (host: HTMLElement, backend: (h: HTMLElement) => unknown) => backend(host),
}));

/** Everything that was set on the renderer. */
const settings = () =>
    rig.renderers.map(({ options, pixelRatio, toneMapping, toneMappingExposure, outputColorSpace, shadowMap, transmissionResolutionScale, domElement }) => ({
        options,
        pixelRatio,
        toneMapping,
        toneMappingExposure,
        outputColorSpace,
        shadowMap,
        transmissionResolutionScale,
        css: (domElement as HTMLCanvasElement).style.cssText,
    }));

beforeEach(() => {
    rig.renderers.length = 0;
    rig.events.length = 0;
    vi.stubGlobal('devicePixelRatio', 3);
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe('dice WebGL renderers', () => {
    it('the rolling stage: settings and what it frees', () => {
        const host = document.createElement('div');

        const backend = createThreeDice(host) as unknown as { dispose(): void };

        expect(host.childElementCount).toBe(1);
        expect(settings()).toMatchSnapshot();

        backend.dispose();

        expect(host.childElementCount).toBe(0);
        expect(rig.events).toMatchSnapshot();
    });

    it('the preset pictures: settings, one session, freed when idle', async () => {
        vi.useFakeTimers();

        const url = renderPresetD20(CLASSIC_DICE_STYLE);

        await vi.advanceTimersByTimeAsync(1);
        await expect(url).resolves.toBe('data:die');
        await vi.advanceTimersByTimeAsync(2000);

        expect(rig.renderers).toHaveLength(1);
        expect({ ...settings()[0], css: undefined }).toMatchSnapshot();
        expect(rig.events).toMatchSnapshot();
    });
});
