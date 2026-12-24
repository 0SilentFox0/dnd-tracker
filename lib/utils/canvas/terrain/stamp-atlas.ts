import { ATLAS_CARPET } from '@/lib/constants/terrain/atlas';
import { clamp } from '@/lib/utils/common/clamp';

const ATLAS_WIDTH = 2048;

const ATLAS_MAX_HEIGHT = 4096;

/** Free rows of a sheet that had to grow, so the next new pictures go into it without another full upload. */
const SPARE_ROWS = 1024;

export interface AtlasEntry {
    u0: number;
    v0: number;
    u1: number;
    v1: number;
    /** Natural size of the image. */
    nw: number;
    nh: number;
}

/** What the texture has to take over: a whole new sheet or only the pictures added to it. */
export interface AtlasChange {
    whole?: HTMLCanvasElement;
    added: { canvas: HTMLCanvasElement; x: number; y: number }[];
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
}

interface Placed extends Picture {
    x: number;
    y: number;
}

function sourceSize(src: TexImageSource): { w: number; h: number } {
    const s = src as { naturalWidth?: number; naturalHeight?: number; width: number; height: number };

    return { w: s.naturalWidth || s.width, h: s.naturalHeight || s.height };
}

function pictureOf(name: string, src: TexImageSource, small: boolean): Picture {
    const natural = sourceSize(src);

    const edge = Math.max(natural.w, natural.h);

    const k = small && edge > ATLAS_CARPET.miniPx ? ATLAS_CARPET.miniPx / edge : 1;

    return { name, src, natural, w: Math.max(1, Math.round(natural.w * k)), h: Math.max(1, Math.round(natural.h * k)) };
}

function draw(w: number, h: number, pictures: readonly Placed[]): HTMLCanvasElement {
    const canvas = document.createElement('canvas');

    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext('2d');

    if (ctx) {
        ctx.imageSmoothingQuality = 'high';

        for (const p of pictures) ctx.drawImage(p.src as CanvasImageSource, p.x, p.y, p.w, p.h);
    }

    return canvas;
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

        if (p.w < p.natural.w || p.h < p.natural.h) small.add(p.name);
        else small.delete(p.name);
    }

    function pack(pictures: readonly Picture[], spare: number): AtlasChange {
        shelf = createShelf();
        entries = new Map();
        small = new Set();
        refused = new Set();

        version++;

        const placed = pictures.flatMap((p) => {
            const at = shelf.place(p, ATLAS_MAX_HEIGHT);

            if (!at) refused.add(p.name);

            return at ?? [];
        });

        if (placed.length === 0) return { added: [] };

        placed.forEach(register);
        height = clamp(shelf.used + spare, 1, ATLAS_MAX_HEIGHT);

        return { whole: draw(ATLAS_WIDTH, height, placed), added: [] };
    }

    function extend(pictures: readonly Picture[]): AtlasChange | null {
        const placed: Placed[] = [];

        for (const p of pictures) {
            const at = shelf.place(p, height);

            if (!at) return null;

            placed.push(at);
        }

        placed.forEach(register);

        return { added: placed.map((p) => ({ canvas: draw(p.w, p.h, [{ ...p, x: 0, y: 0 }]), x: p.x, y: p.y })) };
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
