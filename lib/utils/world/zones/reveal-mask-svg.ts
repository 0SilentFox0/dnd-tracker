import type { RevealShape } from '@/types/campaign/world';

const FEATHER = 0.35;

const round = (n: number) => Math.round(n * 10) / 10;

/** CSS mask (SVG data URL) that is opaque over revealed land; sized to the map so `mask-size: cover` matches `object-cover`. */
export function revealMaskUrl({
    width,
    height,
    radius,
    shapes,
}: {
    width: number;
    height: number;
    radius: number;
    shapes: readonly RevealShape[];
}): string | null {
    if (shapes.length === 0 || width <= 0 || height <= 0) return null;

    const r = round(radius * width);

    const marks = shapes
        .map((s) =>
            s.t === 'p'
                ? `<circle cx="${round(s.x * width)}" cy="${round(s.y * height)}" r="${r}"/>`
                : `<line x1="${round(s.x1 * width)}" y1="${round(s.y1 * height)}" x2="${round(s.x2 * width)}" y2="${round(s.y2 * height)}" stroke="#fff" stroke-width="${2 * r}" stroke-linecap="round"/>`
        )
        .join('');

    const svg =
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">` +
        `<filter id="f" filterUnits="userSpaceOnUse" x="0" y="0" width="${width}" height="${height}"><feGaussianBlur stdDeviation="${round(r * FEATHER)}"/></filter>` +
        `<g filter="url(#f)" fill="#fff">${marks}</g>` +
        `</svg>`;

    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
