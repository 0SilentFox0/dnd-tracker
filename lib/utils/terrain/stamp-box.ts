type Pt = { x: number; y: number };

/** The point `d` further down the picture of a stamp turned by `r`: half its height leads from the middle to the foot. */
export const downStamp = (from: Pt, r: number, d: number): Pt => ({ x: from.x - Math.sin(r) * d, y: from.y + Math.cos(r) * d });
