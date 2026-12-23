export interface MaskSet {
    w: number;
    h: number;
    data: Uint8ClampedArray[];
}

export function createMaskSet(w: number, h: number, count: number): MaskSet {
    return {
        w,
        h,
        data: Array.from({ length: count }, () => new Uint8ClampedArray(w * h * 4)),
    };
}

/** Adds empty masks until there are `count`. */
export function growMaskSet(set: MaskSet, count: number): void {
    while (set.data.length < count) set.data.push(new Uint8ClampedArray(set.w * set.h * 4));
}

export function readCoverage(
    set: MaskSet,
    materialIndex: number,
    x: number,
    y: number,
): number {
    const mask = set.data[materialIndex >> 2];

    if (!mask || x < 0 || y < 0 || x >= set.w || y >= set.h) {
        return 0;
    }

    return mask[(y * set.w + x) * 4 + (materialIndex & 3)];
}
