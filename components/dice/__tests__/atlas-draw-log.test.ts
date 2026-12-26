// @vitest-environment happy-dom
import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';

import {
    type AtlasCanvases,
    createAtlasCanvases,
    drawAtlas,
} from '@/components/dice/atlas/atlas';
import {
    CLASSIC_DICE_STYLE,
    DICE_PRESETS,
} from '@/lib/constants/media/dice-style';
import type { DieSides } from '@/types/battle/actions';
import type { DicePresetId, DiceStyle } from '@/types/media/dice-style';

const sha = (data: string | Uint8ClampedArray) =>
    createHash('sha1').update(data).digest('hex').slice(0, 12);

const round = (n: number) => Number(n.toFixed(6));

/** Every call and every property written to any layer, in one list */
function recorder(canvases: AtlasCanvases) {
    const log: string[] = [];

    const names = new Map<unknown, string>();

    let gradients = 0;

    const brief = (value: unknown): string => {
        if (typeof value === 'number') return String(round(value));

        const name = names.get(value);

        if (name) return name;

        if (value && typeof value === 'object' && 'data' in value)
            return `pixels:${sha(value.data as Uint8ClampedArray)}`;

        return String(value);
    };

    const contextOf = (layer: string) =>
        new Proxy(
            {},
            {
                get(_, prop: string) {
                    if (prop === 'createImageData')
                        return (w: number, h: number) => ({
                            data: new Uint8ClampedArray(w * h * 4),
                        });

                    return (...args: unknown[]) => {
                        log.push(`${layer}.${prop}(${args.map(brief).join()})`);

                        if (!prop.endsWith('Gradient')) return undefined;

                        const id = `gradient${(gradients += 1)}`;

                        const gradient = {
                            addColorStop: (at: number, color: string) =>
                                log.push(`${id}.stop(${at},${color})`),
                        };

                        names.set(gradient, id);

                        return gradient;
                    };
                },
                set(_, prop: string, value: unknown) {
                    log.push(`${layer}.${prop}=${brief(value)}`);

                    return true;
                },
            }
        ) as CanvasRenderingContext2D;

    for (const [layer, canvas] of Object.entries(canvases)) {
        if (!canvas) continue;

        names.set(canvas, `<${layer}>`);
        vi.spyOn(canvas as HTMLCanvasElement, 'getContext').mockReturnValue(
            contextOf(layer) as never
        );
    }

    return { log, names };
}

const styleOf = (preset: DicePresetId): DiceStyle => ({
    ...CLASSIC_DICE_STYLE,
    ...DICE_PRESETS[preset],
});

function drawLog(
    style: DiceStyle,
    die: { sides: DieSides; tens?: boolean; units?: boolean; image?: boolean }
) {
    const canvases = createAtlasCanvases(style);

    const { log, names } = recorder(canvases);

    const image = document.createElement('img');

    names.set(image, '<image>');
    drawAtlas(canvases, {
        sides: die.sides,
        tens: !!die.tens,
        units: !!die.units,
        style,
        image: die.image ? image : null,
        cellPx: 64,
    });

    return log;
}

describe('drawAtlas call log', () => {
    it.each([
        ['classic', { sides: 20 }],
        ['classic', { sides: 6, image: true }],
        ['dragon-gold', { sides: 12 }],
        ['ice-crystal', { sides: 8 }],
        ['obsidian', { sides: 20 }],
        ['obsidian', { sides: 10, tens: true, image: true }],
        ['bone', { sides: 10, units: true }],
        ['druid-oak', { sides: 6 }],
        ['arcane-nebula', { sides: 4 }],
        ['jade', { sides: 6 }],
    ] as const)('%s %o', (preset, die) => {
        const log = drawLog(styleOf(preset), die);

        const layers: Record<string, number> = {};

        for (const line of log) {
            const layer = line.split('.')[0].replace(/\d+$/, '');

            layers[layer] = (layers[layer] ?? 0) + 1;
        }

        expect({ layers, order: sha(log.join('\n')) }).toMatchSnapshot();
    });

    it('spells out one plain face', () => {
        expect(
            drawLog(styleOf('classic'), { sides: 6, image: true }).slice(0, 20)
        ).toMatchSnapshot();
    });
});
