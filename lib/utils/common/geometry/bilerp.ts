/** Blends the corners of a cell, top pair then bottom pair: `tx` runs left to right, `ty` top to bottom. */
export const bilerp = (
    topLeft: number,
    topRight: number,
    bottomLeft: number,
    bottomRight: number,
    tx: number,
    ty: number
): number =>
    (topLeft * (1 - tx) + topRight * tx) * (1 - ty) +
    (bottomLeft * (1 - tx) + bottomRight * tx) * ty;
