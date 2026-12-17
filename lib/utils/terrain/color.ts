/** `#rrggbb` to 0-255 channels. */
export function hexToRgb(hex: string): [number, number, number] {
    const n = parseInt(hex.replace('#', ''), 16);

    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
