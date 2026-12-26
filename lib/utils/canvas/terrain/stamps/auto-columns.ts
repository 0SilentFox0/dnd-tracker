export interface AutoStampEntry {
    name: string;
    x: number;
    y: number;
    w: number;
    h: number;
    /** Catalog scale (like `TerrainStamp.s`): the size follows the image, `w`/`h` are ignored. */
    k?: number;
    /** Mirrored flag of a carpet stamp. */
    f?: 0 | 1;
    /** Ground colour and grading strength (0 = none) of a painted stamp. */
    tint?: [number, number, number];
    grade?: number;
}

/** The automatic stamps of one scatter from the back of the map to its front, in columns a worker hands over without a copy. */
export interface AutoColumns {
    count: number;
    /** Row -> place in the scatter. */
    order: Uint32Array;
    names: string[];
    /** Row -> `names`. */
    name: Uint16Array;
    x: Float64Array;
    y: Float64Array;
    /** Catalog scale; NaN = `size` says how large the stamp is. */
    k: Float64Array;
    /** Width and height. */
    size: Float32Array;
    /** Mirrored flag; `NO_FLAG` for what is not carpet. */
    f: Uint8Array;
    /** Colour and strength; strength 0 = none. */
    tint: Float32Array;
}

export const NO_FLAG = 2;

export function packAutoStamps(auto: readonly AutoStampEntry[]): AutoColumns {
    const count = auto.length;

    const order = Uint32Array.from(auto, (_, i) => i).sort((a, b) => auto[a].y - auto[b].y || a - b);

    const known = new Map<string, number>();

    const out: AutoColumns = {
        count,
        order,
        names: [],
        name: new Uint16Array(count),
        x: new Float64Array(count),
        y: new Float64Array(count),
        k: new Float64Array(count),
        size: new Float32Array(count * 2),
        f: new Uint8Array(count),
        tint: new Float32Array(count * 4),
    };

    for (let row = 0; row < count; row++) {
        const a = auto[order[row]];

        let name = known.get(a.name);

        if (name === undefined) {
            name = out.names.push(a.name) - 1;
            known.set(a.name, name);
        }

        out.name[row] = name;
        out.x[row] = a.x;
        out.y[row] = a.y;
        out.k[row] = a.k ?? NaN;
        out.size[row * 2] = a.w;
        out.size[row * 2 + 1] = a.h;
        out.f[row] = a.f ?? NO_FLAG;

        if (a.tint) {
            out.tint.set(a.tint, row * 4);
            out.tint[row * 4 + 3] = a.grade ?? 1;
        }
    }

    return out;
}

export const NO_AUTO_STAMPS: AutoColumns = packAutoStamps([]);

export const buffersOf = ({ order, name, x, y, k, size, f, tint }: AutoColumns): Transferable[] =>
    [order, name, x, y, k, size, f, tint].map((column) => column.buffer);
