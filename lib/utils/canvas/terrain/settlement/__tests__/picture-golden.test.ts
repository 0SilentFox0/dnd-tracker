import { beforeAll, describe, expect, it } from 'vitest';

import { getMaterial } from '@/lib/constants/terrain';
import { cellCanvas } from '@/lib/utils/canvas/terrain/settlement/__tests__/cell-canvas';
import { settlementImages } from '@/lib/utils/canvas/terrain/settlement/__tests__/full-settlement';
import { createSettlementGround } from '@/lib/utils/canvas/terrain/settlement/ground-masks';
import { createLayerPainter } from '@/lib/utils/canvas/terrain/settlement/render/layer-painter';
import { styleKey } from '@/lib/utils/canvas/terrain/settlement/style';
import { settlementAnimMaskPixels } from '@/lib/utils/canvas/terrain/settlement/water/anim-mask';
import { waterField } from '@/lib/utils/canvas/terrain/settlement/water/tex';
import { goldenScene, hashOf } from '@/lib/utils/terrain/generate/settlement/__tests__/golden-scene';
import type { LocationGenParams } from '@/lib/utils/terrain/generate/settlement/params';
import { paintDab } from '@/lib/utils/terrain/mask/brush';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainScene } from '@/types/maps/terrain';

/** All that can be painted on the ground of a settlement: three mask files. */
const MATERIALS = ['cobble', 'river', 'garden', 'plaza', 'harbor-water', 'grass', 'dirt', 'stone', 'water', 'deep-water', 'road-dirt', 'field'];

const LOOKS = [
    { style: 'color', stampLook: 'painted' },
    { style: 'color', stampLook: 'schematic' },
    { style: 'ink', stampLook: 'schematic' },
] as const;

const CASES: [string, Partial<LocationGenParams>, { w: number; h: number }?][] = [
    ['a hamlet with a coast', { kind: 'hamlet', size: 'small', coast: true }],
    ['a village without a river', { kind: 'village', size: 'medium', river: false }],
    ['a town', { kind: 'town', size: 'medium' }],
    ['a city with a coast', { kind: 'city', size: 'large', coast: true }],
    ['a hamlet in the preview of the dialog', { kind: 'hamlet', size: 'small', coast: true }, { w: 720, h: 514 }],
    ['a village upright', { kind: 'village', size: 'medium', coast: true }, { w: 2926, h: 4096 }],
    ['a town on a strip', { kind: 'town', size: 'medium', coast: true, wall: false }, { w: 4096, h: 1365 }],
];

let images: Map<string, TexImageSource>;

beforeAll(async () => {
    const plain = await settlementImages();

    const painted = MATERIALS.flatMap((id) => Object.values(getMaterial(id).look).map(({ texture }) => texture));

    images = new Map([...plain, ...painted.map((file): [string, TexImageSource] => [file, { id: file, width: 64, height: 64 } as unknown as TexImageSource])]);
});

function maskedScene(params: Partial<LocationGenParams>, size?: { w: number; h: number }) {
    const { scene, masks } = goldenScene(42, params, size);

    const set = createMaskSet(masks.w, masks.h, Math.ceil(MATERIALS.length / 4));

    MATERIALS.forEach((_, i) =>
        paintDab(set, i, { x: masks.w * (0.12 + (i % 4) * 0.25), y: masks.h * (0.2 + Math.floor(i / 4) * 0.3), radius: masks.h / 9, softness: 0.5, strength: 1 }, 'paint')
    );

    return { scene: { ...scene, materials: MATERIALS } as TerrainScene, set };
}

const cellsOf = (canvas: HTMLCanvasElement) => (canvas as unknown as { cells: Uint32Array }).cells;

/** The picture of a settlement and all the files made of it stay as they are; recorded before the painter was made faster. */
describe.each(CASES)('%s', (_, params, size) => {
    it.each(size ? LOOKS.slice(0, 1) : LOOKS)('$style, $stampLook: the ground and all that stands on it', { timeout: 60_000 }, ({ style, stampLook }) => {
        const { scene, set } = maskedScene(params, size);

        const s = scene.settlement!;

        const px = [1200, Math.round((1200 * s.h) / s.w)] as const;

        const [base, top] = [cellCanvas(...px), cellCanvas(...px)];

        const ground = createSettlementGround(cellCanvas);

        ground.setSource({ scene: { ...scene, style }, set, tex: images as Map<string, CanvasImageSource>, style });

        const painter = createLayerPainter(cellCanvas);

        painter.setImages(images);
        painter.setStyle(styleKey(style), stampLook);
        painter.setGround(ground);
        painter.buildTextures();
        painter.paint(s, { base, top, scale: px[0] / s.w, origin: [0, 0] }, true);

        expect([hashOf(cellsOf(base)), hashOf(cellsOf(top))].join(' ')).toMatchSnapshot();
    });

    it('the water, its flow and the animation masks', () => {
        const { scene, set } = maskedScene(params, size);

        const s = scene.settlement!;

        const ground = createSettlementGround(cellCanvas);

        ground.setSource({ scene, set, tex: new Map(), style: 'color' });

        const files = [undefined, ground.water()!].map((painted) => {
            const field = waterField(s, painted);

            const masks = (['color', 'ink'] as const).map((style) => settlementAnimMaskPixels(s, style, field)?.rgba ?? 'none');

            return field ? hashOf(field.m, field.flow, ...masks) : 'none';
        });

        expect(files.join(' ')).toMatchSnapshot();
    });
});
