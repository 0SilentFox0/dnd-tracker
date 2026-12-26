import { describe, expect, it } from 'vitest';

import { createSettlementTools, ERASE_TOOL_ID, PLACE_TOOL_ID } from '../settlementTools';

import type { TerrainEditorApi, TerrainPointerPhase } from '@/lib/hooks/terrain';
import { DEFAULT_SETTLEMENT_TOOL_STATE, type SettlementToolState } from '@/lib/hooks/terrain-location';
import { digestOf } from '@/lib/utils/canvas/__tests__/trace';
import { mulberry32 } from '@/lib/utils/common/rng';
import { generateSettlement } from '@/lib/utils/terrain/generate/settlement';
import { PALETTE } from '@/lib/utils/terrain/settlement/edit/palette';
import { emptyLocationScene } from '@/lib/utils/terrain/settlement/scene';
import type { TerrainScene } from '@/types/maps/terrain';

const { settlement: town } = generateSettlement({ seedKey: '4', kind: 'village', w: 1400, h: 1000, wall: true, river: true, coast: false });

function setup(patch: Partial<TerrainScene> = {}) {
    let scene: TerrainScene = { ...emptyLocationScene({ w: 2800, h: 2000 }, 1), settlement: town, ...patch };

    const log: unknown[] = [];

    const queue: (() => void)[] = [];

    const ref = { current: DEFAULT_SETTLEMENT_TOOL_STATE };

    const api = {
        get scene() {
            return scene;
        },
        tool: PLACE_TOOL_ID,
        updateScene(next: Partial<TerrainScene>, opts: { undoable?: boolean; before?: Partial<TerrainScene> }) {
            scene = { ...scene, ...next };
            log.push(['scene', digestOf(next), opts?.undoable, opts?.before && digestOf(opts.before)]);
        },
    };

    const tools = createSettlementTools(
        {
            ref,
            set: (p) => {
                ref.current = { ...ref.current, ...p };
                log.push(['set', p]);
            },
            setGhost: (g) => log.push(['ghost', g && digestOf(g), g?.reason]),
            setStatus: (r) => log.push(['status', r]),
        },
        (fn) => queue.push(fn)
    );

    return {
        tools,
        api: api as unknown as TerrainEditorApi,
        use: (tool: string) => (api.tool = tool),
        state: (p: Partial<SettlementToolState>) => (ref.current = { ...ref.current, ...p }),
        ref,
        log,
        frame: () => queue.splice(0).forEach((fn) => fn()),
        scene: () => scene,
    };
}

const PHASES: TerrainPointerPhase[] = ['down', 'move', 'up'];

describe('settlement tools: golden scripts', () => {
    for (const brush of PALETTE.flatMap((group) => group.items)) {
        it(`brush ${brush}`, () => {
            const steps: unknown[] = [];

            for (const mode of ['click', 'group'] as const) {
                for (const [i, road] of (['path', 'dirt', 'street'] as const).entries()) {
                    const t = setup();

                    t.state({ brush, mode, road, vseed: 3 + i, dens: 0.3 + i * 0.3 });

                    const at = (x: number, y: number, alt = false) => ({ x: x * 2, y: y * 2, ...(alt && { alt }) });

                    const cut = () => steps.push([t.log.length, digestOf(t.log.splice(0)), digestOf(t.scene().settlement)]);

                    t.tools.place.onHover?.(at(200, 200), t.api);
                    t.tools.place.onHover?.(at(300 + i * 90, 260), t.api);
                    t.frame();
                    t.tools.place.onHover?.(at(-20, 10), t.api);
                    t.frame();
                    cut();

                    for (const [x, y, alt] of [[300, 300, false], [310, 300, true], [700, 500, true]] as const) {
                        t.tools.place.onPointer('down', at(x, y, alt), t.api);
                        t.tools.place.onPointer('up', at(x + 1, y, alt), t.api);
                    }

                    cut();
                    t.tools.place.onPointer('down', at(420, 640), t.api);

                    for (let k = 1; k < 14; k++) t.tools.place.onPointer('move', at(420 + k * 9, 640 + ((k * 7) % 11)), t.api);

                    cut();
                    t.tools.place.onPointer('up', at(540, 650), t.api);
                    t.tools.place.onHover?.(null, t.api);
                    steps.push(t.tools.place.cursor?.(t.api), t.tools.erase.cursor?.(t.api));
                    cut();
                }
            }

            expect(steps).toMatchSnapshot();
        });
    }

    for (const look of ['painted', 'schematic'] as const) {
        it(`eraser, ${look}`, () => {
            const t = setup({ stampLook: look });

            t.use(ERASE_TOOL_ID);

            const steps: unknown[] = [];

            const house = town.houses[4];

            for (const flags of [{}, { eraseRoads: true, eraseFields: true, rad: 140 }, { eraseTrees: false }]) {
                t.state(flags);

                for (const [x, y] of [[house.x, house.y], [500, 500], [5, 5]]) {
                    t.tools.erase.onPointer('move', { x: x * 2, y: y * 2 }, t.api);

                    for (const [k, phase] of PHASES.entries()) t.tools.erase.onPointer(phase, { x: x * 2 + k * 30, y: y * 2 }, t.api);

                    steps.push([t.log.length, digestOf(t.log.splice(0)), digestOf(t.scene().settlement)]);
                }
            }

            expect(steps).toMatchSnapshot();
        });
    }

    it('keys during a drag', () => {
        const t = setup();

        const key = (k: string, extra: Partial<KeyboardEvent> = {}) =>
            t.tools.onKey({ key: k, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, ...extra } as KeyboardEvent, t.api);

        const steps: unknown[] = [];

        const cut = (name: string, value: unknown = null) => steps.push([name, value, t.log.splice(0)]);

        t.tools.place.onHover?.({ x: 700, y: 700 }, t.api);
        t.frame();
        cut('hover');

        for (const k of ['r', 'R', 'v', 'q', 'q', 'x', 'Escape']) cut(k, [key(k, { shiftKey: k === 'R' }), key(k, { ctrlKey: true })]);

        t.state({ brush: 'wall' });
        t.tools.place.onPointer('down', { x: 400, y: 400 }, t.api);
        t.tools.place.onPointer('move', { x: 600, y: 420 }, t.api);
        cut('wall started');
        cut('Escape in a line', key('Escape'));
        t.tools.place.onPointer('move', { x: 700, y: 420 }, t.api);
        t.tools.place.onPointer('up', { x: 700, y: 420 }, t.api);
        cut('cancelled');

        expect(steps).toMatchSnapshot();
    });

    it('random pointers over both tools', () => {
        const t = setup();

        const rnd = mulberry32(8);

        const brushes = PALETTE.flatMap((group) => group.items);

        const steps: string[] = [];

        for (let i = 0; i < 300; i++) {
            const roll = rnd();

            const p = { x: rnd() * 2800, y: rnd() * 2000, alt: rnd() < 0.3 };

            if (roll < 0.15) t.state({ brush: brushes[Math.floor(rnd() * brushes.length)], mode: rnd() < 0.5 ? 'click' : 'group' });
            else if (roll < 0.2) t.tools.onKey({ key: 'Escape' } as KeyboardEvent, t.api);
            else if (roll < 0.3) t.tools.place.onHover?.(p, t.api);
            else if (roll < 0.35) t.frame();
            else t.tools[roll < 0.85 ? 'place' : 'erase'].onPointer(PHASES[Math.floor(rnd() * 3)], p, t.api);

            if (i % 10 === 9) steps.push(digestOf([t.log.splice(0), t.scene().settlement, t.ref.current]));
        }

        expect(steps).toMatchSnapshot();
    });

    it('a scene without a settlement', () => {
        const t = setup({ settlement: undefined });

        for (const phase of PHASES) {
            t.tools.place.onPointer(phase, { x: 1, y: 1 }, t.api);
            t.tools.erase.onPointer(phase, { x: 1, y: 1 }, t.api);
        }

        t.tools.place.onHover?.({ x: 1, y: 1 }, t.api);
        t.frame();

        expect([t.log, t.tools.erase.cursor?.(t.api)]).toMatchSnapshot();
    });
});
