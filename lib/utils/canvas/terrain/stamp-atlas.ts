import { ATLAS_CARPET } from '@/lib/constants/terrain/atlas';
import { clamp } from '@/lib/utils/common/clamp';

const ATLAS_WIDTH = 2048;

const ATLAS_MAX_HEIGHT = 4096;

/** Free rows of a sheet that had to grow, so the next new pictures go into it without another full upload. */
const SPARE_ROWS = 1024;

// Longest side of pictures, tried in turn until everything fits; a picture left out would not be drawn at all.
const CAPS = [Infinity, 192, ATLAS_CARPET.miniPx, 96] as const;

/** Handing over the pictures is the slow part of a sheet. */
const PART_PICTURES = 16;

export interface AtlasEntry {
    u0: number;
    v0: number;
    u1: number;
    v1: number;
    /** Natural size of the image. */
    nw: number;
    nh: number;
}

interface Patch {
    canvas: HTMLCanvasElement;
    x: number;
    y: number;
}

export interface AtlasSheet {
    w: number;
    h: number;
    pictures: readonly Placed[];
}

/** What the texture has to take over: a whole new sheet or only the pictures added to it. */
export interface AtlasChange {
    whole?: AtlasSheet;
    added: Patch[];
}

export interface StampAtlas {
    readonly size: { w: number; h: number };
    /** By image name; an image that is not loaded or does not fit has none. */
    readonly entries: ReadonlyMap<string, AtlasEntry>;
    /** Another number means other entries. */
    readonly version: number;
    /** Makes room for the images; those used only by automatic stamps are shrunk to `miniPx`. */
    fit(images: Map<string, TexImageSource>, hand: ReadonlySet<string>, auto: ReadonlySet<string>): AtlasChange;
    /** The next `fit` packs a sheet of its own, whatever was there before. */
    reset(): void;
}

interface Picture {
    name: string;
    src: TexImageSource;
    w: number;
    h: number;
    natural: { w: number; h: number };
    /** Shrunk because only automatic stamps use it. */
    mini: boolean;
}

interface Placed extends Picture {
    x: number;
    y: number;
}

function sourceSize(src: TexImageSource): { w: number; h: number } {
    const s = src as { naturalWidth?: number; naturalHeight?: number; width: number; height: number };

    return { w: s.naturalWidth || s.width, h: s.naturalHeight || s.height };
}

/** Size of a picture whose longest side is at most `cap`. */
function fitTo({ w, h }: { w: number; h: number }, cap: number): { w: number; h: number } {
    const k = Math.min(1, cap / Math.max(w, h));

    return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

function pictureOf(name: string, src: TexImageSource, small: boolean): Picture {
    const natural = sourceSize(src);

    const mini = small && Math.max(natural.w, natural.h) > ATLAS_CARPET.miniPx;

    return { name, src, natural, mini, ...fitTo(natural, mini ? ATLAS_CARPET.miniPx : Infinity) };
}

function createSheet(w: number, h: number) {
    const canvas = document.createElement('canvas');

    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext('2d');

    if (ctx) ctx.imageSmoothingQuality = 'high';

    return {
        canvas,
        put(pictures: readonly Placed[]) {
            for (const p of pictures) ctx?.drawImage(p.src as CanvasImageSource, p.x, p.y, p.w, p.h);
        },
    };
}

export function drawSheet({ w, h, pictures }: AtlasSheet): HTMLCanvasElement {
    const { canvas, put } = createSheet(w, h);

    put(pictures);

    return canvas;
}

/** The same sheet a few rows at a time: `y0` to `y1` of the canvas are finished. */
export function* drawSheetInParts({ w, h, pictures }: AtlasSheet): Generator<{ canvas: HTMLCanvasElement; y0: number; y1: number }, void> {
    const { canvas, put } = createSheet(w, h);

    for (let from = 0; from < pictures.length; ) {
        let to = Math.min(from + PART_PICTURES, pictures.length);

        while (to < pictures.length && pictures[to].y === pictures[to - 1].y) to++;

        const part = pictures.slice(from, to);

        put(part);

        yield { canvas, y0: part[0].y, y1: Math.max(...part.map((p) => p.y + p.h)) };

        from = to;
    }
}

/** Rows of pictures from the top down; `place` returns null when a picture does not fit above `limit`. */
function createShelf() {
    const pad = ATLAS_CARPET.atlasPad;

    let x = 0;

    let y = 0;

    let row = 0;

    return {
        get used() {
            return y + row;
        },
        place(p: Picture, limit: number): Placed | null {
            if (x + p.w + pad > ATLAS_WIDTH) {
                x = 0;
                y += row + pad;
                row = 0;
            }

            if (y + p.h > limit) return null;

            const placed = { ...p, x, y };

            x += p.w + pad;
            row = Math.max(row, p.h);

            return placed;
        },
    };
}

/** The pictures of the stamps in one texture. It only grows while stamps come and go, so most changes upload nothing. */
export function createStampAtlas(): StampAtlas {
    let shelf = createShelf();

    let height = 0;

    let version = 0;

    let entries = new Map<string, AtlasEntry>();

    /** Names packed small: a hand stamp needs them anew at full size. */
    let small = new Set<string>();

    /** Names a full sheet has no room for. */
    let refused = new Set<string>();

    function register(p: Placed): void {
        version++;
        entries.set(p.name, { u0: p.x, v0: p.y, u1: p.x + p.w, v1: p.y + p.h, nw: p.natural.w, nh: p.natural.h });

        if (p.mini) small.add(p.name);
        else small.delete(p.name);
    }

    function shelve(pictures: readonly Picture[], cap: number): Placed[] {
        shelf = createShelf();
        refused = new Set();

        return pictures.flatMap((p) => {
            const at = shelf.place({ ...p, ...fitTo(p, cap) }, ATLAS_MAX_HEIGHT);

            if (!at) refused.add(p.name);

            return at ?? [];
        });
    }

    function pack(pictures: readonly Picture[], spare: number): AtlasChange {
        entries = new Map();
        small = new Set();

        version++;

        let placed = shelve(pictures, CAPS[0]);

        for (const cap of CAPS.slice(1)) {
            if (refused.size === 0) break;

            placed = shelve(pictures, cap);
        }

        if (placed.length === 0) return { added: [] };

        placed.forEach(register);
        height = clamp(shelf.used + spare, 1, ATLAS_MAX_HEIGHT);

        return { whole: { w: ATLAS_WIDTH, h: height, pictures: placed }, added: [] };
    }

    function extend(pictures: readonly Picture[]): AtlasChange | null {
        const placed: Placed[] = [];

        for (const p of pictures) {
            const at = shelf.place(p, height);

            if (!at) return null;

            placed.push(at);
        }

        placed.forEach(register);

        return { added: placed.map((p) => ({ canvas: drawSheet({ w: p.w, h: p.h, pictures: [{ ...p, x: 0, y: 0 }] }), x: p.x, y: p.y })) };
    }

    return {
        get size() {
            return { w: ATLAS_WIDTH, h: height };
        },
        get entries() {
            return entries;
        },
        get version() {
            return version;
        },
        fit(images, hand, auto) {
            const wanted = [...new Set([...hand, ...auto])].flatMap((name) => {
                const src = images.get(name);

                return src ? pictureOf(name, src, !hand.has(name)) : [];
            });

            if (height === 0) return pack(wanted, 0);

            const lacking = wanted.filter(
                ({ name }) => !refused.has(name) && (!entries.has(name) || (hand.has(name) && small.has(name)))
            );

            if (lacking.length === 0) return { added: [] };

            return extend(lacking) ?? pack(wanted, SPARE_ROWS);
        },
        reset() {
            height = 0;
        },
    };
}
