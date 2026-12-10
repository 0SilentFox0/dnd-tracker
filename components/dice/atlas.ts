import { contrastTextColor } from '@/lib/theme/contrast-text-color';
import { faceColor, needsOutline, styleKey } from '@/lib/utils/dice-style';
import { materialParams } from '@/lib/utils/dice-style';
import type { DieSides } from '@/types/battle-actions';
import type { DiceStyle } from '@/types/dice-style';

export const CELL_PX = 128;

const FONT_PX: Record<DieSides, number> = {
    4: 38,
    6: 62,
    8: 42,
    10: 44,
    12: 56,
    20: 44,
};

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

function drawGrain(g: CanvasRenderingContext2D, width: number, height: number) {
    let seed = 1337;

    const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;

        return seed / 4294967296;
    };

    for (let i = 0; i < 700; i++) {
        g.fillStyle = rand() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)';
        g.fillRect(rand() * width, rand() * height, 1 + rand() * 2, 1 + rand() * 2);
    }
}

export function drawAtlas(
    canvas: HTMLCanvasElement,
    opts: {
        sides: DieSides;
        tens: boolean;
        units: boolean;
        style: DiceStyle;
        image: HTMLImageElement | null;
    }
) {
    const { sides, tens, units, style, image } = opts;

    const { cols, rows } = atlasGrid(sides);

    canvas.width = cols * CELL_PX;
    canvas.height = rows * CELL_PX;

    const g = canvas.getContext('2d');

    if (!g) throw new Error('2d context unavailable');

    const size = FONT_PX[sides];

    const outline = needsOutline(style, sides);

    g.fillStyle = faceColor(style, sides);
    g.fillRect(0, 0, canvas.width, canvas.height);

    if (materialParams(style.material).grain)
        drawGrain(g, canvas.width, canvas.height);

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 ${size}px system-ui, sans-serif`;
    g.lineJoin = 'round';

    for (let v = 1; v <= sides; v++) {
        const x0 = ((v - 1) % cols) * CELL_PX;

        const y0 = Math.floor((v - 1) / cols) * CELL_PX;

        const cx = x0 + CELL_PX / 2;

        const cy = y0 + CELL_PX / 2;

        if (image) {
            g.globalAlpha = style.imageOpacity;
            g.drawImage(image, x0, y0, CELL_PX, CELL_PX);
            g.globalAlpha = 1;
        }

        const label = faceLabel(v, tens, units);

        if (outline) {
            g.strokeStyle =
                contrastTextColor(style.ink) === '#ffffff'
                    ? '#000000'
                    : '#ffffff';
            g.lineWidth = size * 0.08;
            g.strokeText(label, cx, cy);
        }

        g.fillStyle = style.ink;
        g.fillText(label, cx, cy);

        if (v === 6 || v === 9)
            g.fillRect(cx - size * 0.28, cy + size * 0.46, size * 0.56, 3);
    }
}
