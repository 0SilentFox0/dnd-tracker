import { type AtlasLayers, AUX_SCALE } from './atlas-layers';

import { contrastTextColor } from '@/lib/theme/contrast-text-color';
import { needsOutline } from '@/lib/utils/dice-style';
import type { DieSides } from '@/types/battle-actions';
import type { DiceStyle } from '@/types/dice-style';

const FONT_PX: Record<DieSides, number> = {
    4: 76,
    6: 124,
    8: 84,
    10: 88,
    12: 112,
    20: 88,
};

function shade(hex: string, amount: number): string {
    const value = /^#[\da-f]{6}$/i.test(hex) ? hex : '#888888';

    const target = amount < 0 ? 0 : 255;

    const t = Math.abs(amount);

    const channel = (i: number) =>
        Math.round(
            parseInt(value.slice(1 + i * 2, 3 + i * 2), 16) * (1 - t) +
                target * t
        );

    return `rgb(${channel(0)},${channel(1)},${channel(2)})`;
}

interface Label {
    text: string;
    /** 6 and 9 are told apart by a bar under them */
    underlined: boolean;
    cx: number;
    cy: number;
}

/** Draws the number of a face: outlined or engraved on the face, embossed in the bump map, lit in the glow map. */
export function createLabelPainter(
    { face, bump, glow }: AtlasLayers,
    {
        sides,
        tens,
        style,
        onImage,
    }: { sides: DieSides; tens: boolean; style: DiceStyle; onImage: boolean }
) {
    const engraved = style.material !== 'plastic';

    const size = tens ? FONT_PX[sides] * 0.74 : FONT_PX[sides];

    const outline = needsOutline(style, sides);

    const font = `${engraved ? '700' : '800'} ${size}px ${
        engraved ? 'Georgia, "Times New Roman", serif' : 'system-ui, sans-serif'
    }`;

    const strokeColor =
        contrastTextColor(style.ink) === '#ffffff' ? '#000000' : '#ffffff';

    const inkGradient = (cy: number) => {
        const gradient = face.createLinearGradient(
            0,
            cy - size / 2,
            0,
            cy + size / 2
        );

        gradient.addColorStop(0, shade(style.ink, 0.28));
        gradient.addColorStop(0.55, style.ink);
        gradient.addColorStop(1, shade(style.ink, -0.32));

        return gradient;
    };

    const auxLabel = (
        target: CanvasRenderingContext2D,
        { text, underlined, cx, cy }: Label,
        fill: string,
        blur: number
    ) => {
        const k = AUX_SCALE;

        target.font = font.replace(`${size}px`, `${size * k}px`);
        target.textAlign = 'center';
        target.textBaseline = 'middle';
        target.fillStyle = fill;
        target.shadowColor = fill;
        target.shadowBlur = blur;
        target.fillText(text, cx * k, cy * k);

        if (underlined)
            target.fillRect(
                (cx - size * 0.28) * k,
                (cy + size * 0.46) * k,
                size * 0.56 * k,
                3
            );

        target.shadowBlur = 0;
    };

    return (label: Label) => {
        const { text, underlined, cx, cy } = label;

        face.font = font;
        face.textAlign = 'center';
        face.textBaseline = 'middle';
        face.lineJoin = 'round';

        if (outline) {
            face.strokeStyle = strokeColor;
            face.lineWidth = size * (onImage ? 0.12 : 0.08);
            face.strokeText(text, cx, cy);
        }

        if (engraved) {
            face.fillStyle = 'rgba(255,240,210,0.22)';
            face.fillText(text, cx + 1.8, cy + 2.2);
            face.fillStyle = 'rgba(0,0,0,0.7)';
            face.fillText(text, cx - 1.6, cy - 2);
            face.fillStyle = inkGradient(cy);
        } else {
            face.fillStyle = style.ink;
        }

        face.fillText(text, cx, cy);

        if (underlined)
            face.fillRect(cx - size * 0.28, cy + size * 0.46, size * 0.56, 6);

        if (bump && engraved) auxLabel(bump, label, '#000000', 3);

        if (glow) auxLabel(glow, label, style.ink, 6);
    };
}
