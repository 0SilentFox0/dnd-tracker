import {
    contrastRatio,
    normalizeHexColor,
} from '@/lib/theme/contrast-text-color';
import { clamp } from '@/lib/utils/common/clamp';

/** The ink written on a silk ribbon */
export const SILK_INK = '#fff2cf';

/** The strongest white sheen book.css lays over the silk */
export const SILK_SHEEN = 0.1;

const LEATHER = '#2f1c0f';

/** A bit above 4.5:1, for the threads and the grain of the weave */
const CONTRAST = 4.8;

type Rgb = [number, number, number];

const rgbOf = (hex: string): Rgb => [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
];

const hexOf = (rgb: Rgb) =>
    `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;

export const mixHex = (a: string, b: string, share: number) => {
    const to = rgbOf(b);

    return hexOf(
        rgbOf(a).map((c, i) => c + ((to[i] ?? 0) - c) * share) as Rgb
    );
};

function hslOf([r, g, b]: Rgb) {
    const [max, min] = [Math.max(r, g, b) / 255, Math.min(r, g, b) / 255];

    const l = (max + min) / 2;

    const d = max - min;

    if (!d) return { h: 0, s: 0, l };

    const s = d / (1 - Math.abs(2 * l - 1));

    const [rn, gn, bn] = [r / 255, g / 255, b / 255];

    const sector =
        max === rn
            ? ((gn - bn) / d + 6) % 6
            : max === gn
              ? (bn - rn) / d + 2
              : (rn - gn) / d + 4;

    return { h: sector * 60, s, l };
}

function hexOfHsl(h: number, s: number, l: number) {
    const channel = (n: number) => {
        const k = (n + h / 30) % 12;

        return (
            255 *
            (l - s * Math.min(l, 1 - l) * clamp(Math.min(k - 3, 9 - k), -1, 1))
        );
    };

    return hexOf([channel(0), channel(8), channel(4)]);
}

/**
 * Any colour as dyed silk: the hue stays, saturation and lightness are held in a range that
 * lives with the leather, and it is darkened until the ink reads even under the sheen.
 */
export function silkTone(color: string) {
    const { h, s, l } = hslOf(rgbOf(normalizeHexColor(color)));

    const saturation = s < 0.08 ? s : clamp(s, 0.4, 0.68);

    const dye = (lightness: number): string => {
        const toned = mixHex(
            hexOfHsl(h, saturation, lightness),
            LEATHER,
            0.12
        );

        const sheen = mixHex(toned, '#ffffff', SILK_SHEEN);

        return contrastRatio(sheen, SILK_INK) >= CONTRAST
            ? toned
            : dye(lightness - 0.01);
    };

    const rest = clamp(l * 0.6, 0.24, 0.34);

    return { rest: dye(rest), lit: dye(rest + 0.1) };
}
