// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createShowcase, type Showcase } from '../showcase';

import {
    type Camera,
    describeObject,
    round,
    rounded,
    type Scene,
    type SceneObject,
    type Texture,
} from '@/components/dice/__tests__/scene-view';
import type { DieHandle } from '@/components/dice/engine';
import { CLASSIC_DICE_STYLE, DICE_PRESETS } from '@/lib/constants/media/dice-style';
import { mulberry32 } from '@/lib/utils/common/rng';

type Pose = Parameters<DieHandle['setPose']>[0];

const rig = vi.hoisted(() => ({
    events: [] as string[],
    specs: [] as unknown[],
    poses: [] as unknown[],
    frame: null as null | { scene: unknown; camera: unknown },
    texturesChanged: () => {},
    random: (): number => 0,
}));

vi.mock('three', async (importOriginal) => {
    const actual = await importOriginal<typeof import('three')>();

    class WebGLRenderer {
        domElement = document.createElement('canvas');
        shadowMap = { enabled: false, type: null };
        toneMapping = null;
        toneMappingExposure = 0;
        outputColorSpace = '';
        setPixelRatio = (n: number) => rig.events.push(`pixelRatio ${n}`);
        setClearColor = (color: number, alpha: number) =>
            rig.events.push(`clear ${color} ${alpha}`);
        setSize = (...size: unknown[]) => rig.events.push(`size ${size}`);
        render = (scene: unknown, camera: unknown) => {
            rig.events.push('render');
            rig.frame = { scene, camera };
        };
        forceContextLoss = () => rig.events.push('contextLoss');
        dispose = () => rig.events.push('dispose renderer');
    }

    class PMREMGenerator {
        fromScene = () => {
            const texture = new actual.Texture();

            texture.name = 'env';
            texture.addEventListener('dispose', () =>
                rig.events.push('dispose env')
            );

            return { texture };
        };
        dispose = () => rig.events.push('dispose pmrem');
    }

    return { ...actual, WebGLRenderer, PMREMGenerator };
});

vi.mock('@/components/dice/showcase/textures', async () => {
    const three = await vi.importActual<typeof import('three')>('three');

    const named = (name: string) => {
        const texture = new three.Texture();

        texture.name = name;
        texture.addEventListener('dispose', () =>
            rig.events.push(`dispose ${name}`)
        );

        return texture;
    };

    return {
        stoneTextures: () => ({
            map: named('stone'),
            bumpMap: named('stone-bump'),
        }),
        flagstoneTexture: () => named('flagstone'),
        radialTexture: (stops: unknown) =>
            named(`radial ${JSON.stringify(stops)}`),
    };
});

vi.mock('@/components/dice/die-factory', () => ({
    createDieFactory: (
        _scene: unknown,
        _env: unknown,
        anisotropy: number,
        cellFor: (sides: number) => number,
        maxIdle: number,
        onChanged: () => void
    ) => {
        rig.events.push(
            `factory ${anisotropy} ${cellFor(20)} ${cellFor(6)} ${maxIdle}`
        );
        rig.texturesChanged = onChanged;

        return {
            createDie: (spec: { style: { preset: string } }) => {
                const index = rig.specs.push(spec) - 1;

                return {
                    setPose: (pose: unknown) => {
                        rig.poses[index] = pose;
                    },
                    dispose: () => rig.events.push(`dispose die ${index}`),
                };
            },
            preload: (urls: string[]) => rig.events.push(`preload ${urls}`),
            dispose: () => rig.events.push('dispose factory'),
        };
    },
}));

vi.mock('@/lib/utils/common/dice', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/utils/common/dice')>()),
    cryptoRandom: () => rig.random(),
}));

const takeEvents = () => rig.events.splice(0);

const poses = (from = 0) =>
    (rig.poses.slice(from) as Pose[]).map(
        ({ x, y, z, q, visible }) =>
            `${visible ? '' : 'hidden '}${[x, y, z, ...q].map(round).join(' ')}`
    );

const camera = () => {
    const { position, quaternion, aspect, fov } = rig.frame!
        .camera as Camera;

    return rounded({
        position: position.toArray(),
        quaternion: quaternion.toArray(),
        aspect,
        fov,
    });
};

const sceneOf = () => rig.frame!.scene as Scene;

const objects = () => sceneOf().children as SceneObject[];

const embers = () => {
    const points = objects().find((o) => o.type === 'Points');

    const position = points?.geometry?.getAttribute('position');

    return position && 'array' in position
        ? [...position.array].map(round)
        : [];
};

const moving = () => ({
    lights: objects().flatMap((o) =>
        o.type === 'PointLight' && 'intensity' in o
            ? [round(Number(o.intensity))]
            : []
    ),
    spin: objects().flatMap((o) =>
        o.type === 'Mesh' && o.material
            ? [[round(o.rotation.z), round(o.material.opacity)]]
            : []
    ),
    embers: embers().slice(0, 9),
});

let clock = 0;

let queue: { id: number; run: FrameRequestCallback }[] = [];

let resized = () => {};

let host: HTMLElement;

let showcase: Showcase | null = null;

const setSize = (width: number, height: number) => {
    Object.defineProperty(host, 'clientWidth', {
        configurable: true,
        value: width,
    });
    Object.defineProperty(host, 'clientHeight', {
        configurable: true,
        value: height,
    });
};

const tick = (at: number) => {
    clock = at;

    const due = queue;

    queue = [];
    due.forEach(({ run }) => run(at));
};

const start = (opts?: Parameters<typeof createShowcase>[1]) => {
    showcase = createShowcase(host, opts);

    return showcase;
};

beforeEach(() => {
    let ids = 0;

    clock = 0;
    queue = [];
    rig.events.length = 0;
    rig.specs.length = 0;
    rig.poses.length = 0;
    rig.frame = null;
    rig.random = mulberry32(11);
    host = document.createElement('div');
    setSize(1200, 400);
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    vi.stubGlobal('devicePixelRatio', 3);
    vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => {
        ids += 1;
        queue.push({ id: ids, run });

        return ids;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => {
        rig.events.push('cancel');
        queue = queue.filter((f) => f.id !== id);
    });
    vi.stubGlobal(
        'ResizeObserver',
        class {
            constructor(onResize: () => void) {
                resized = onResize;
            }
            observe = () => rig.events.push('observe');
            disconnect = () => rig.events.push('disconnect');
        }
    );
});

afterEach(() => {
    showcase?.dispose();
    showcase = null;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('dice showcase', () => {
    it('sets the stage and the seven dice', () => {
        start();
        tick(1000);

        expect(takeEvents()).toMatchSnapshot('events');
        expect(rig.specs).toMatchSnapshot('dice');
        expect(objects().map(describeObject)).toMatchSnapshot('scene');
        expect(
            rounded({
                environment: (sceneOf().environment as Texture).name,
                intensity: sceneOf().environmentIntensity,
            })
        ).toMatchSnapshot('environment');
        expect(camera()).toMatchSnapshot('camera');
    });

    it('floats, spins the ring and lifts the embers', () => {
        start();

        const frames = [0, 700, 1400, 60000].map((at) => {
            tick(at);

            return { poses: poses(), ...moving() };
        });

        expect(frames).toMatchSnapshot();
        expect(queue).toHaveLength(1);
    });

    it('rolls each die to a new face, one after another', () => {
        start();
        tick(100);
        clock = 2000;
        showcase!.roll();

        const frames = [2000, 2300, 2700, 3200, 3400, 5000].map((at) => {
            tick(at);

            return poses();
        });

        expect(frames).toMatchSnapshot();
        expect(rig.specs).toHaveLength(7);
    });

    it('hides the outer dice in a narrow host', () => {
        start();
        tick(500);
        takeEvents();
        setSize(400, 400);
        clock = 600;
        resized();

        expect(takeEvents()).toMatchSnapshot('events');
        expect(poses().filter((p) => p.startsWith('hidden'))).toHaveLength(2);
        expect(camera()).toMatchSnapshot('camera');
        expect(queue).toHaveLength(1);
    });

    it('builds the dice anew in another style', () => {
        const jade = {
            ...CLASSIC_DICE_STYLE,
            ...DICE_PRESETS.jade,
            preset: 'jade' as const,
        };

        start();
        tick(500);
        takeEvents();
        showcase!.setStyle(jade);

        expect(takeEvents()).toMatchSnapshot();
        expect(rig.specs).toHaveLength(14);
        expect(rig.specs[7]).toMatchObject({ style: jade });
        expect(poses(7)).toHaveLength(7);
    });

    it('stops while it is not active', () => {
        start();
        tick(500);
        showcase!.setActive(false);
        expect(queue).toHaveLength(0);

        takeEvents();
        showcase!.roll();
        expect(queue).toHaveLength(0);
        expect(takeEvents()).toEqual([]);

        showcase!.setActive(true);
        showcase!.setActive(true);
        expect(queue).toHaveLength(1);
    });

    it('draws a late texture, but not after it is gone', () => {
        start();
        takeEvents();
        rig.texturesChanged();
        expect(takeEvents()).toEqual(['render']);

        showcase!.preload(['a', 'b']);
        expect(takeEvents()).toEqual(['preload a,b']);

        showcase!.dispose();
        showcase = null;
        takeEvents();
        rig.texturesChanged();
        expect(takeEvents()).toEqual([]);
    });

    it('stands still with reduced motion and rolls at once', () => {
        start({ reducedMotion: true });
        tick(1000);
        expect(queue).toHaveLength(0);

        const still = { poses: poses(), ...moving() };

        expect(still).toMatchSnapshot('still');
        clock = 2000;
        takeEvents();
        showcase!.roll();
        expect(takeEvents()).toEqual(['render']);
        expect(queue).toHaveLength(0);
        expect(poses()).toMatchSnapshot('rolled');
        expect(moving()).toEqual({
            lights: still.lights,
            spin: still.spin,
            embers: still.embers,
        });
    });

    it('frees every part of the stage before the renderer', () => {
        start();
        tick(500);
        for (const { geometry, material } of objects()) {
            geometry?.addEventListener('dispose', () =>
                rig.events.push(`dispose ${geometry.type}`)
            );
            material?.addEventListener('dispose', () =>
                rig.events.push(`dispose ${material.type}`)
            );
        }
        takeEvents();
        expect(host.childElementCount).toBe(1);

        showcase!.dispose();
        showcase = null;

        const freed = takeEvents();

        const stageFrom = freed.indexOf('dispose factory') + 1;

        const stageTo = freed.indexOf('contextLoss');

        expect({
            before: freed.slice(0, stageFrom),
            stage: freed.slice(stageFrom, stageTo).sort(),
            after: freed.slice(stageTo),
        }).toMatchSnapshot();
        expect(host.childElementCount).toBe(0);
        expect(queue).toHaveLength(0);
    });
});
