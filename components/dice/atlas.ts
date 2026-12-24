import { createLabelPainter } from './atlas-label';
import { type AtlasLayers, AUX_PX, CELL_PX } from './atlas-layers';
import { PROFILES } from './atlas-profiles';
import { paintAtlasSurface } from './atlas-surface';
import { paintCellWear } from './atlas-wear';

import { mulberry32 } from '@/lib/utils/common/rng';
import {
    faceColor,
    glowIntensity,
    hashString,
    materialParams,
    styleKey,
} from '@/lib/utils/dice-style';
import type { DieSides } from '@/types/battle-actions';
import type { DiceStyle } from '@/types/dice-style';

export interface AtlasCanvases {
    albedo: HTMLCanvasElement;
    bump: HTMLCanvasElement | null;
    rough: HTMLCanvasElement | null;
    emissive: HTMLCanvasElement | null;
}

export function createAtlasCanvases(style: DiceStyle): AtlasCanvases {
    const make = () => document.createElement('canvas');

    return {
        albedo: make(),
        bump: style.material === 'plastic' ? null : make(),
        rough: materialParams(style.material).roughnessMap ? make() : null,
        emissive:
            style.material !== 'plastic' && glowIntensity(style) > 0
                ? make()
                : null,
    };
}

export function atlasGrid(faceCount: number) {
    const cols = Math.ceil(Math.sqrt(faceCount));

    return { cols, rows: Math.ceil(faceCount / cols) };
}

export const faceLabel = (v: number, tens: boolean, units = false) =>
    tens ? (v === 10 ? '00' : `${v}0`) : units && v === 10 ? '0' : String(v);

export const atlasKey = (
    sides: DieSides,
    tens: boolean,
    units: boolean,
    style: DiceStyle
) => `${sides}${tens ? 't' : ''}${units ? 'u' : ''}|${styleKey(style)}`;

function context(canvas: HTMLCanvasElement, width: number, height: number) {
    canvas.width = width;
    canvas.height = height;

    const g = canvas.getContext('2d');

    if (!g) throw new Error('2d context unavailable');

    return g;
}

export function drawAtlas(
    canvases: AtlasCanvases,
    opts: {
        sides: DieSides;
        tens: boolean;
        units: boolean;
        style: DiceStyle;
        image: HTMLImageElement | null;
        cellPx?: number;
    }
) {
    const { sides, tens, units, style, image, cellPx = CELL_PX } = opts;

    const S = cellPx / CELL_PX;

    const { cols, rows } = atlasGrid(sides);

    const size = { width: cols * CELL_PX, height: rows * CELL_PX };

    const aux = { width: cols * AUX_PX, height: rows * AUX_PX };

    const dev = (n: number) => Math.round(n * S);

    const scaled = (
        canvas: HTMLCanvasElement,
        { width, height }: typeof size
    ) => {
        const c = context(canvas, dev(width), dev(height));

        c.scale(S, S);

        return c;
    };

    const face = scaled(canvases.albedo, size);

    const bump = canvases.bump && scaled(canvases.bump, aux);

    const rough = canvases.rough && scaled(canvases.rough, aux);

    const glow = canvases.emissive && scaled(canvases.emissive, aux);

    const layers: AtlasLayers = { face, bump, rough, glow };

    const profile = PROFILES[style.material];

    face.fillStyle = faceColor(style, sides);
    face.fillRect(0, 0, size.width, size.height);

    if (bump) {
        bump.fillStyle = '#808080';
        bump.fillRect(0, 0, aux.width, aux.height);
    }

    if (profile && canvases.bump && bump)
        paintAtlasSurface({ face, bump, rough }, canvases.bump, {
            profile,
            seed: hashString(`${sides}|${style.material}|h`),
            color: faceColor(style, sides),
            size: {
                face: size,
                aux,
                pixels: { width: dev(aux.width), height: dev(aux.height) },
            },
        });

    if (glow) {
        glow.fillStyle = '#000000';
        glow.fillRect(0, 0, aux.width, aux.height);
    }

    const rand = mulberry32(hashString(`${sides}|${style.material}`));

    const paintLabel = createLabelPainter(layers, {
        sides,
        tens,
        style,
        onImage: !!image,
    });

    for (let v = 1; v <= sides; v++) {
        const x0 = ((v - 1) % cols) * CELL_PX;

        const y0 = Math.floor((v - 1) / cols) * CELL_PX;

        if (profile) paintCellWear(layers, { x0, y0 }, profile, rand);

        if (image) {
            face.globalAlpha = style.imageOpacity;
            face.drawImage(image, x0, y0, CELL_PX, CELL_PX);
            face.globalAlpha = 1;
        }

        paintLabel({
            text: faceLabel(v, tens, units),
            underlined: v === 6 || v === 9,
            cx: x0 + CELL_PX / 2,
            cy: y0 + CELL_PX / 2,
        });
    }
}
